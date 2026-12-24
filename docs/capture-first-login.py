"""Capture the first-login and unconfigured sign-in screens on disposable local instances.

Requires a built frontend/API, Python Playwright and Google Chrome. Starts its own
servers on empty temporary databases and removes them afterwards; never connects to
an existing server. All screenshots are taken with empty credential fields.

    python docs/capture-first-login.py --port 18686

The four `consolidation-first-login-{desktop,mobile}-{light,dark}.png` images show
the remote-setup variant with the deployment code field. In Docker Compose the API
asks for that code because the request came through nginx. This script reproduces that
natively: a second instance gets the Compose setting `ACCESS_SETUP_TOKEN` (a random,
throwaway value) and the browser sends the `X-Forwarded-For` header nginx would add,
which the API never treats as a direct local connection. Nothing listens beyond
127.0.0.1, and the page and its `setup_token_required` state come from the real server.
The nginx/Compose path itself is verified by `docs/verify-consolidation-compose.py`.
"""
import argparse, contextlib, json, os, secrets, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument('--binary', type=Path, default=ROOT/'target/debug/keyword-vault')
parser.add_argument('--output-dir', type=Path, default=ROOT/'docs/images')
parser.add_argument('--port', type=int, default=0, help='Local port; default chooses an available port')
parser.add_argument('--token-port', type=int, default=0,
                    help='Port for the setup-token instance; default --port + 1, or an available port')
parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
out = args.output_dir.resolve()
if not (ROOT/'src/web/dist/index.html').is_file():
    parser.error('Build src/web first')


def free_port():
    with socket.socket() as address:
        address.bind(('127.0.0.1', 0))
        return address.getsockname()[1]


port = args.port or free_port()
token_port = args.token_port or (port + 1 if args.port else free_port())


@contextlib.contextmanager
def server(listen_port, extra=None):
    """Run the API on an empty temporary database; yield the browser-facing base URL."""
    base = f'http://127.0.0.1:{listen_port}'
    with tempfile.TemporaryDirectory(prefix='vault-first-login-') as temporary:
        env = {k: v for k, v in os.environ.items() if not k.startswith(('KV_', 'ACCESS_'))}
        env.update({'KV_BIND': f'127.0.0.1:{listen_port}', 'KV_DATA_DIR': temporary,
                    'KV_STATIC_DIR': str(ROOT/'src/web/dist'), 'KV_PUBLIC_URL': base,
                    'ACCESS_PUBLIC_URL': base, 'KV_COOKIE_SECURE': 'false', **(extra or {})})
        with open(Path(temporary)/'server.log', 'w') as log:
            process = subprocess.Popen([str(args.binary.resolve())], cwd=ROOT, env=env, stdout=log, stderr=log)
            try:
                for _ in range(300):
                    if process.poll() is not None:
                        raise RuntimeError(Path(log.name).read_text())
                    try:
                        urllib.request.urlopen(base+'/api/health', timeout=1).close()
                        break
                    except OSError:
                        time.sleep(.1)
                else:
                    raise RuntimeError('server did not start')
                yield base
            finally:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def settle(page):
    page.evaluate('document.fonts.ready')
    page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')


def themed(page, url, theme):
    page.goto(url, wait_until='networkidle')
    page.evaluate('(theme) => localStorage.setItem("kv.theme", theme)', theme)
    page.reload(wait_until='networkidle')
    settle(page)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (url, theme)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel=args.channel)
    errors = []

    def new_page(headers=None):
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce',
                                      extra_http_headers=headers)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        return page

    # 1. Direct loopback install: the plain first-login form, then the unconfigured sign-in page.
    with server(port) as base:
        page = new_page()
        for width in [1440, 390]:
            for theme in ['light', 'dark']:
                page.set_viewport_size({'width': width, 'height': 1000 if width == 1440 else 844})
                themed(page, base+'/first-login', theme)
                expect(page.get_by_role('button', name='建立管理員', exact=True)).to_be_visible()
                page.screenshot(path=str(out/f'first-login-{width}-{theme}.png'), full_page=True, animations='disabled')

        # Create the first administrator through the API from a separate client, so the
        # browser stays signed out and the sign-in page shows providers as unavailable.
        setup = browser.new_context().request.post(base+'/api/auth/setup', data={'username': 'qa.admin', 'password': 'Disposable capture 2026'})
        assert setup.ok, setup.text()
        page.set_viewport_size({'width': 1440, 'height': 1080})
        themed(page, base+'/login', 'light')
        expect(page.get_by_role('button', name='登入', exact=True)).to_be_visible()
        page.screenshot(path=str(out/'access-login-unconfigured.png'), animations='disabled')
        page.context.close()

    # 2. Remote-setup state, as behind nginx: setup token configured, forwarded request.
    forwarded = {'X-Forwarded-For': '203.0.113.9'}
    with server(token_port, {'ACCESS_SETUP_TOKEN': secrets.token_hex(24)}) as base:
        state = json.loads(urllib.request.urlopen(
            urllib.request.Request(base+'/api/auth/state', headers=forwarded), timeout=5).read())
        assert state['setup_token_required'] and state['setup_token_configured'], state
        page = new_page(forwarded)
        for width, layout in [(1440, 'desktop'), (390, 'mobile')]:
            for theme in ['light', 'dark']:
                page.set_viewport_size({'width': width, 'height': 1000 if width == 1440 else 844})
                themed(page, base+'/first-login', theme)
                expect(page.get_by_label('部署設定代碼', exact=True)).to_be_visible()
                page.screenshot(path=str(out/f'consolidation-first-login-{layout}-{theme}.png'), full_page=True, animations='disabled')
        page.context.close()

    assert not errors, errors
    print(json.dumps({'captures': 9, 'page_errors': errors, 'ports': [port, token_port],
                      'remote_setup_state': 'setup_token_required from the server'}))
    browser.close()
