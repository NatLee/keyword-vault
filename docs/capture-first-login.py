"""Capture the first-login and unconfigured sign-in screens on a disposable local instance.

Requires a built frontend/API, Python Playwright and Google Chrome. Starts its own
server on an empty temporary database and removes it afterwards; never connects to
an existing server. All screenshots are taken with empty credential fields.

    python docs/capture-first-login.py --port 18686

The four `consolidation-first-login-{desktop,mobile}-{light,dark}.png` images show
the remote-setup variant with the deployment code field. A loopback browser never
receives that state, so this script patches `setup_token_required` in the
`/api/auth/state` response inside the browser; the page itself is the real build.
The nginx/Compose behaviour behind that state is verified separately by
`docs/verify-consolidation-compose.py`.
"""
import argparse, json, os, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--binary', type=Path, default=ROOT/'target/debug/keyword-vault')
parser.add_argument('--output-dir', type=Path, default=ROOT/'docs/images')
parser.add_argument('--port', type=int, default=0, help='Local port; default chooses an available port')
parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
out = args.output_dir.resolve()
if not (ROOT/'src/web/dist/index.html').is_file():
    parser.error('Build src/web first')
port = args.port
if not port:
    with socket.socket() as address:
        address.bind(('127.0.0.1', 0))
        port = address.getsockname()[1]
base = f'http://127.0.0.1:{port}'


def settle(page):
    page.evaluate('document.fonts.ready')
    page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')


def themed(page, path, theme):
    page.goto(base+path, wait_until='networkidle')
    page.evaluate('(theme) => localStorage.setItem("kv.theme", theme)', theme)
    page.reload(wait_until='networkidle')
    settle(page)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (path, theme)


with tempfile.TemporaryDirectory(prefix='vault-first-login-') as temporary:
    env = {k: v for k, v in os.environ.items() if not k.startswith(('KV_', 'ACCESS_'))}
    env.update({'KV_BIND': f'127.0.0.1:{port}', 'KV_DATA_DIR': temporary,
                'KV_STATIC_DIR': str(ROOT/'src/web/dist'), 'KV_PUBLIC_URL': base,
                'ACCESS_PUBLIC_URL': base, 'KV_COOKIE_SECURE': 'false'})
    with open(Path(temporary)/'server.log', 'w') as log:
        server = subprocess.Popen([str(args.binary.resolve())], cwd=ROOT, env=env, stdout=log, stderr=log)
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError(Path(log.name).read_text())
                try:
                    urllib.request.urlopen(base+'/api/health', timeout=1).close()
                    break
                except OSError:
                    time.sleep(.1)
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True, channel=args.channel)
                context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                for width in [1440, 390]:
                    for theme in ['light', 'dark']:
                        page.set_viewport_size({'width': width, 'height': 1000 if width == 1440 else 844})
                        themed(page, '/first-login', theme)
                        expect(page.get_by_role('button', name='建立管理員', exact=True)).to_be_visible()
                        page.screenshot(path=str(out/f'first-login-{width}-{theme}.png'), full_page=True, animations='disabled')

                def remote_state(route):
                    response = route.fetch()
                    body = response.json()
                    body.update({'setup_token_required': True, 'setup_token_configured': True})
                    route.fulfill(response=response, body=json.dumps(body))
                page.route('**/api/auth/state', remote_state)
                for width, layout in [(1440, 'desktop'), (390, 'mobile')]:
                    for theme in ['light', 'dark']:
                        page.set_viewport_size({'width': width, 'height': 1000 if width == 1440 else 844})
                        themed(page, '/first-login', theme)
                        expect(page.get_by_label('部署設定代碼', exact=True)).to_be_visible()
                        page.screenshot(path=str(out/f'consolidation-first-login-{layout}-{theme}.png'), full_page=True, animations='disabled')
                page.unroute('**/api/auth/state')

                # Create the first administrator through the API from a separate client, so the
                # browser stays signed out and the sign-in page shows providers as unavailable.
                setup = browser.new_context().request.post(base+'/api/auth/setup', data={'username': 'qa.admin', 'password': 'Disposable capture 2026'})
                assert setup.ok, setup.text()
                page.set_viewport_size({'width': 1440, 'height': 1080})
                themed(page, '/login', 'light')
                expect(page.get_by_role('button', name='登入', exact=True)).to_be_visible()
                page.screenshot(path=str(out/'access-login-unconfigured.png'), animations='disabled')
                assert not errors, errors
                print(json.dumps({'captures': 9, 'page_errors': errors, 'base': base}))
                browser.close()
        finally:
            server.terminate()
            try:
                server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()
