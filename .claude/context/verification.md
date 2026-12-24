How this repository is verified: the gates, the last recorded results, the smoke test, the screenshot workflow and its quirks, and what has not been verified. Read before running any of them.

# Verification

## Gates and last results

Last full run: 2026-12-25, on the development machine, on the merge of the interface round with the shortened README.

| Command | Result on 2026-12-25 |
|---|---|
| `cargo fmt --all --check` | clean |
| `cargo clippy --workspace --all-targets --locked -- -D warnings` | clean |
| `cargo test --workspace --locked` | 154 passed, 0 failed |
| `cargo test -p access-kit --all-features --locked` | 69 passed, 0 failed (includes the `test-support` provider tests) |
| `python3 -B crates/access-kit/scripts/snapshot.py --check` and `test_snapshot.py` | PASS; 5 tests |
| `python3 scripts/check-compiler.py` | 5 CLI contract cases passed |
| `cargo run -p es-keyword-query --example build_atlas -- --check` | passed |
| `cd src/web && pnpm install --frozen-lockfile` | passed on 2026-12-09, not re-run (no dependency changed) |
| `pnpm exec tsc -b` | clean |
| `pnpm test` (vitest) | 24 files, 110 tests passed |
| `pnpm build` | passed |
| `python3 docs/audit-styles.py` | PASS (40 files): spacing, weight, glass and glow source scan, the 13px type floor and 52 contrast pairs of the colour tokens |
| `bash docs/smoke-test.sh http://127.0.0.1:<port>` | `smoke test ok` on a fresh, empty instance |

CI (`.github/workflows/ci.yml`) runs the Rust gates, the compiler MSRV job (`scripts/check-compiler-msrv.sh` on Rust 1.74), the web tests and build, and a Docker build. GitHub Actions on this account is blocked by a billing limit, so a red run is not evidence of a code failure. Run the table above locally.

Incremental compilation is off. To check it cheaply: `cargo check -p es-keyword-query -v` shows no `-C incremental=` flag on the crate's rustc line; it appears only when you force `CARGO_INCREMENTAL=1`. Finish with `cargo clean`.

## Smoke test

`docs/smoke-test.sh` creates an administrator, signs in, writes keywords, builds a combination and exports. It needs an empty database. If the server runs with `ACCESS_SETUP_TOKEN`, export the same value for the script. The token must be 32 to 512 characters, or the server exits at startup with an error.

## Screenshots (every image in `docs/images/`)

Last full re-capture: 2026-12-25, after the interface round. Every script in the table except `verify-consolidation-compose.py` ran against the current build; `cover.png` came out byte-identical.

Run only against an isolated instance with a throwaway `KV_DATA_DIR`: the scripts create test records and delete them again. Build first (`cargo build --workspace --locked`, `pnpm build`), then seed demo data with `keyword-vault demo` (set `KV_DEMO_PASSWORD` for a known password).

| Script | Needs | Writes |
|---|---|---|
| `docs/capture-ui.py` | running demo instance; `KV_QA_URL`, `KV_QA_USER`, `KV_QA_PASSWORD` | `screenshot-*` (19, including `screenshot-groups-light` and `screenshot-import-preview-light`); also checks sign-in, search, favorites, create, syntax errors, group listing, that the import preview writes nothing, phone navigation, sign-out |
| `docs/capture-insights.py` | same | `screenshot-inspector-*`; asserts no horizontal overflow at 320, 390, 768, 1024, 1101 and 1440px |
| `docs/capture-workflow.py` | same | `workflow-01` to `03` and `cover.png` (rendered from `docs/images/src/cover.html`) |
| `docs/capture-motion.py` | same, plus Playwright's ffmpeg | `feature-motion.webm`, and audits computed spacing and weights |
| `docs/capture-first-login.py` | built binary; `--binary`, `--port`, `--token-port`, `--output-dir`, `--channel` | `first-login-*`, `consolidation-first-login-*`, `access-login-unconfigured.png`. Starts its own instances; the setup-token one uses `ACCESS_SETUP_TOKEN` and sends the `X-Forwarded-For` header nginx would add, so the API does not treat it as a direct local connection |
| `docs/verify-registration.py` | built binary; `--binary`, `--port`, `--output-dir`, `--channel` | `registration-*` (8) (starts its own instance) |
| `docs/verify-consolidation.py` | built binary; `--binary`, `--port`, `--output-dir` | `consolidation-workbench-*` (starts its own instance) |
| `docs/capture-access.py`, `docs/verify-access-ledger.py` | host built with `--features access-kit/test-support`, the `mock_provider` example and `ACCESS_TEST_MOCK_PROVIDER_URL` on the host; script env `ACCESS_CAPTURE_URL`, `ACCESS_CAPTURE_PASSWORD_FILE`, `ACCESS_CAPTURE_PROBE`, `ACCESS_CAPTURE_CALLBACK_PORT`, `ACCESS_LEDGER_URL`, `ACCESS_LEDGER_PASSWORD_FILE` | `access-01` to `03`; steps in `docs/access-verification.md` |
| `docs/verify-consolidation-compose.py` | Docker | checks the nginx/Compose deployment |

Quirks:

- **Browser.** `capture-ui.py` launches Playwright's bundled Chromium. If that build is not installed, set `PLAYWRIGHT_CHROMIUM_PATH` to an installed Chromium, Chrome for Testing or Google Chrome binary. The other scripts take `PLAYWRIGHT_CHANNEL=chrome` to use the installed Google Chrome, which also avoids a missing headless-shell build.
- **Video.** `capture-motion.py` records with Playwright's own ffmpeg, which is not installed on the development machine; without it no video is written, though the style audit still runs. Workaround used on 2026-12-09: create a scratch directory and set `PLAYWRIGHT_BROWSERS_PATH` to it. In it, symlink `chromium-1217` to the existing `~/Library/Caches/ms-playwright/chromium-1217`, and create `ffmpeg-1013/ffmpeg-mac` as a symlink to a local ffmpeg (Playwright's error names the revision it wants). Never modify the real cache or download browsers. Afterwards, extract a few frames with ffmpeg and look at them.
- **Confirmation dialogs.** Revoking in `capture-access.py` clicks 確定撤銷 in the dialog. `verify-access-ledger.py` picks the owner from the 使用者 list, which it mocks (`/api/users`); its former unapplied-draft case is gone because the choice applies at once.
- **Theme switches.** Take screenshots with `animations='disabled'` (or wait for transitions) after clicking 淺色/深色. Until 2026-12-09, `capture-insights.py` did not, and its dark and phone images caught the structure nodes half-way through the colour change.
- **Ports.** Some scripts default to fixed ports (18686, 18670) that may already be taken. Pass `--port` or the URL variables.
- **After a label change**, re-run the scripts that click it. `capture-workflow.py` was broken by a renamed button until 2026-12-07.
- After recapturing, redo the README gallery crops in `docs/images/gallery/`, for example `magick screenshot-keywords-light.png -crop 1440x900+0+0 +repage -resize 1200x750 -quality 82 gallery/keywords-light.webp` (overview, keywords, detail and inspector, each light and dark). Last redone 2026-12-25.
- Then check that every image referenced from the two READMEs and the pages under `docs/` exists. Both languages reference the same image paths in the same order, and no image under `docs/images/` should be left unreferenced. Compare new and committed images (pixel diff) before keeping them: relative dates, the random card and request ids change between runs.
- **Vendored compiler docs.** `crates/es-keyword-query/docs/` is a copy of the archived es-keyword-query repository's docs, including its images. Its scripts drive that repository's own server, which is not in this workspace. Do not re-capture these images here; copy files with the same names from the upstream repository and keep the copy identical. Last synced 2026-12-09.

## Not verified (as of 2026-12-09)

- Docker image build, `docker compose up` and `verify-consolidation-compose.py`: not re-run in the 2026-12 rounds.
- The Rust 1.74 MSRV job: CI only, not run locally.
- Real Google and GitHub OAuth: only the loopback mock provider has been exercised.
- `consolidation-first-login-*`: reproduced natively (setup token plus the forwarding header nginx adds), not through nginx.
- Front-end lint: there is none.
