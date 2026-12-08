How this repository is verified: the gates, the last recorded results, the smoke test, the screenshot workflow and its quirks, and what has not been verified. Read before running any of them.

# Verification

## Gates and last results

Last full run: 2026-12-07, on the development machine after the UI refresh. The 2026-12-08 changes (README split, `.claude/`, `.cargo/config.toml`, an env var in `scripts/check-compiler-msrv.sh`) were documentation and configuration only.

| Command | Result on 2026-12-07 |
|---|---|
| `cargo fmt --all --check` | clean |
| `cargo clippy --workspace --all-targets --locked -- -D warnings` | clean |
| `cargo test --workspace --locked` | 104 passed, 0 failed |
| `python3 scripts/check-compiler.py` | 5 CLI contract cases passed |
| `cargo run -p es-keyword-query --example build_atlas -- --check` | passed |
| `cd src/web && pnpm install --frozen-lockfile` | passed |
| `pnpm exec tsc -b` | clean |
| `pnpm test` (vitest) | 14 files, 49 tests passed |
| `pnpm build` | passed |
| `python3 docs/audit-styles.py` | PASS (38 files): spacing, weight, glass and glow source scan |
| `bash docs/smoke-test.sh http://127.0.0.1:<port>` | `smoke test ok` on a fresh, empty instance |

CI (`.github/workflows/ci.yml`) runs the Rust gates, the compiler MSRV job (`scripts/check-compiler-msrv.sh` on Rust 1.74), the web tests and build, and a Docker build. GitHub Actions on this account is blocked by a billing limit, so a red run is not evidence of a code failure. Run the table above locally.

Incremental compilation is off. To check it cheaply: `cargo check -p es-keyword-query -v` shows no `-C incremental=` flag on the crate's rustc line; it appears only when you force `CARGO_INCREMENTAL=1`. Finish with `cargo clean`.

## Smoke test

`docs/smoke-test.sh` creates an administrator, signs in, writes keywords, builds a combination and exports. It needs an empty database. If the server runs with `ACCESS_SETUP_TOKEN`, export the same value for the script. The token must be 32 to 512 characters, or the server exits at startup with an error.

## Screenshots (every image in `docs/images/`)

Run only against an isolated instance with a throwaway `KV_DATA_DIR`: the scripts create test records and delete them again. Build first (`cargo build --workspace --locked`, `pnpm build`), then seed demo data with `keyword-vault demo` (set `KV_DEMO_PASSWORD` for a known password).

| Script | Needs | Writes |
|---|---|---|
| `docs/capture-ui.py` | running demo instance; `KV_QA_URL`, `KV_QA_USER`, `KV_QA_PASSWORD` | `screenshot-*` (17); also checks sign-in, search, favorites, create, syntax errors, phone navigation, sign-out |
| `docs/capture-insights.py` | same | `screenshot-inspector-*`; asserts no horizontal overflow at 320, 390, 768, 1024, 1101 and 1440px |
| `docs/capture-workflow.py` | same | `workflow-01` to `03` and `cover.png` (rendered from `docs/images/src/cover.html`) |
| `docs/capture-motion.py` | same, plus Playwright's ffmpeg | `feature-motion.webm`, and audits computed spacing and weights |
| `docs/capture-first-login.py` | built binary; `--binary`, `--port`, `--output-dir`, `--channel` | `first-login-*`, `consolidation-first-login-*`, `access-login-unconfigured.png` (starts its own instance) |
| `docs/verify-registration.py` | built binary; `--binary`, `--port`, `--output-dir`, `--channel` | `registration-*` (8) (starts its own instance) |
| `docs/verify-consolidation.py` | built binary; `--binary`, `--port`, `--output-dir` | `consolidation-workbench-*` (starts its own instance) |
| `docs/capture-access.py`, `docs/verify-access-ledger.py` | host built with `--features access-kit/test-support`, the `mock_provider` example and `ACCESS_TEST_MOCK_PROVIDER_URL` on the host; script env `ACCESS_CAPTURE_URL`, `ACCESS_CAPTURE_PASSWORD_FILE`, `ACCESS_CAPTURE_PROBE`, `ACCESS_CAPTURE_CALLBACK_PORT`, `ACCESS_LEDGER_URL`, `ACCESS_LEDGER_PASSWORD_FILE` | `access-01` to `03`; steps in `docs/access-verification.md` |
| `docs/verify-consolidation-compose.py` | Docker | checks the nginx/Compose deployment |

Quirks:

- **Browser.** `capture-ui.py` launches Playwright's bundled Chromium. If that build is not installed, set `PLAYWRIGHT_CHROMIUM_PATH` to an installed Chromium or Chrome for Testing binary. The other scripts take `PLAYWRIGHT_CHANNEL=chrome` to use the installed Google Chrome, which also avoids a missing headless-shell build.
- **Video.** `capture-motion.py` records with Playwright's own ffmpeg. When that is missing, no video is written, but the style audit part still runs. On 2026-12-07 the clip was instead built from Playwright screenshots of the same interaction (selecting nodes in 語法解剖) and encoded with a system ffmpeg at 8 fps (VP9).
- **Ports.** Some scripts default to fixed ports (18686, 18670) that may already be taken. Pass `--port` or the URL variables.
- **After a label change**, re-run the scripts that click it. `capture-workflow.py` was broken by a renamed button until 2026-12-07.
- After recapturing, check that every image referenced from `README.md` and `README.zh_tw.md` exists. Both files reference the same 31 image paths in the same order, and no image under `docs/images/` should be left unreferenced.

## Not verified (as of 2026-12-08)

- Docker image build, `docker compose up` and `verify-consolidation-compose.py`: not re-run in the 2026-12 rounds.
- The Rust 1.74 MSRV job: CI only, not run locally.
- Real Google and GitHub OAuth: only the loopback mock provider has been exercised.
- Video recording through `capture-motion.py`. The current `feature-motion.webm` is a frame re-encode.
- `consolidation-first-login-*`: taken with a browser-side patch of `/api/auth/state` that simulates the setup-token-required state, not through nginx.
- Front-end lint: there is none.
