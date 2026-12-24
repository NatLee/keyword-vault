English | [繁體中文](development.zh_tw.md) · [Back to the README](../README.md)

# Development

Requires Rust (stable), Node 24 and pnpm.

```bash
# Back end: http://127.0.0.1:8686
cargo run -p keyword-vault

# Front end: http://localhost:5173, /api is proxied to the back end (set KV_API_URL if its port differs)
cd src/web && pnpm install && pnpm dev
```

```bash
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
python3 scripts/check-compiler.py
cargo run -p es-keyword-query --example build_atlas -- --check
cd src/web && pnpm test && pnpm build
python3 docs/audit-styles.py                      # spacing, font weight, shadows, type size and contrast
bash docs/smoke-test.sh http://127.0.0.1:8686   # one full pass against an empty instance
```

Styles live in `src/web/src/index.css` (tokens for colour, type size and radius, plus shared components) and `src/web/src/styles/` (one file each for the shell, the cabinet, Anatomy, dialogs and sign-in); the access and registration pages have their own `access.css` and `registration/registration.css`. Spacing is always a multiple of 4px, font weights are 400 or 600 only, text is never smaller than 13px, and the colour tokens meet WCAG AA in both themes.

The API reference is in [docs/api.md](api.md).

## Verification and reproducing the screenshots

Every full-size image in the README and these pages can be retaken with the scripts in `docs/`. Run them only against an isolated demo or temporary database: they create test data and then delete it. They need Python Playwright. `capture-ui.py` uses Playwright's bundled Chromium (or the executable named in `PLAYWRIGHT_CHROMIUM_PATH`); the others can use your local Google Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

```bash
python -m pip install playwright
python -m playwright install chromium

# Against an instance with the demo data loaded (dev server or production build)
export KV_QA_URL=http://localhost:5173 KV_QA_PASSWORD='<demo password>'
python docs/capture-ui.py         # screenshot-*: workbench, library, editor, detail, compare, guide, settings, groups, import preview, phone
python docs/capture-insights.py   # screenshot-inspector-*: Anatomy on desktop (light/dark) and phone
python docs/capture-workflow.py   # workflow-01 to 03 and cover.png
python docs/capture-motion.py     # feature-motion.webm, plus a check of computed spacing and font weights

# Scripts that start their own temporary instance (run cargo build and pnpm build first)
python docs/capture-first-login.py   # first-login-*, consolidation-first-login-*, access-login-unconfigured
python docs/verify-registration.py   # registration-*: registration and approval flow, eight images
python docs/verify-consolidation.py  # consolidation-workbench-*: unified workbench
```

`capture-ui.py` also verifies sign-in, search, bookmarking, creating a keyword, the syntax error message, phone navigation and sign-out. The three Connections & access images (`access-01` to `03`) need a build with `test-support` and a local mock provider; the steps are in the [access verification log](access-verification.md).

- [Cabinet design and verification](query-cabinet.md): category navigation, font sources and screen checks.
- [Anatomy design and verification](visual-insights.md): the structure API and interaction flow.
- [Design and audit notes](design-and-audit.md): test results and limitations.
