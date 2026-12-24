# Keyword Vault: notes for Claude Code

Read this first in every session. It records what the code does not tell you quickly; the linked records hold the detail.

## What this is

Keyword Vault (關鍵字典藏室) is a self-hosted library for boolean search expressions such as `(珍珠奶茶|(珍珠 鮮奶 ~))&手搖!廣告`, used by media-monitoring and social-listening teams. People write and check expressions, share them (private / group / public), combine them by reference (`(#1|#2)!#3`), inspect their structure, and see the exact Elasticsearch/OpenSearch `query_string` they compile to. External tools read the same library over REST and MCP. It is a rewrite of an internal keyword-management tool and is being prepared for open source (MIT).

## Layout

| Path | Contents |
|---|---|
| `src/api/` | Rust axum API on SQLite: package and binary `keyword-vault`. Routes in `src/routes/`, SQL migrations in `migrations/`, CLI in `src/main.rs` |
| `src/web/` | Vite 7 + React 19 + Tailwind v4 SPA (pnpm). Design tokens in `src/index.css`, page styles in `src/styles/`, access pages in `src/access.css` and `src/registration/` |
| `crates/es-keyword-query/` | The expression parser/compiler. Standalone library and CLI; version 0.1.0, Rust 1.74 MSRV, public API frozen |
| `crates/access-kit/` | Account linking, personal keys, OAuth, REST/MCP access, usage ledger. Feature `test-support` adds a loopback mock provider |
| `data/segmentation/` | Embedded jieba dictionaries (third-party licence in that folder) |
| `deploy/` | nginx configuration for the Compose `nginx` service |
| `docs/` | Bilingual pages behind the README (`tour.md`, `syntax.md`, `configuration.md`, `accounts.md`, `development.md`, each with a `.zh_tw.md` twin), feature and verification docs, capture/verify scripts (`capture-*.py`, `verify-*.py`), `audit-styles.py`, `smoke-test.sh`. `docs/images/` holds every screenshot, `docs/images/gallery/` the 1200x750 crops the README shows |
| `scripts/` | Compiler contract checks: `check-compiler.py`, `check-compiler-msrv.sh` (CI only, needs Rust 1.74) |

## Commands

```bash
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
python3 scripts/check-compiler.py
cargo run -p es-keyword-query --example build_atlas -- --check
(cd src/web && pnpm install --frozen-lockfile && pnpm exec tsc -b && pnpm test && pnpm build)
python3 docs/audit-styles.py
cargo clean   # when you finish a work session: disk space is tight
```

Run locally with a throwaway data directory, never a real database:

```bash
KV_DATA_DIR=/tmp/kv-dev KV_BIND=127.0.0.1:8686 cargo run -p keyword-vault   # API + built SPA from src/web/dist
KV_DATA_DIR=/tmp/kv-dev cargo run -p keyword-vault -- demo                   # fictional data, EMPTY database only; prints passwords, admin is `demo`
(cd src/web && pnpm dev)                                                     # :5173, proxies /api, /oauth, /.well-known, /mcp; KV_API_URL if the API is elsewhere
```

Other CLI subcommands: `bootstrap <user>` (first admin, password on stdin), `reset-password <user>`, `import-compiler ...` (see `docs/compiler-migration.md`).

Smoke test against a fresh, empty instance: `bash docs/smoke-test.sh http://127.0.0.1:<port>`. If the server was started with `ACCESS_SETUP_TOKEN`, export the same value for the script; the token must be 32 to 512 characters or the server refuses to start.

Screenshots: the scripts in `docs/` regenerate every full-size image. Env vars (names only): `KV_QA_URL`, `KV_QA_USER`, `KV_QA_PASSWORD`, `PLAYWRIGHT_CHROMIUM_PATH`, `PLAYWRIGHT_CHANNEL`, `ACCESS_CAPTURE_*`. Order and quirks are in [context/verification.md](context/verification.md).

## Rules

- Reply to the owner in Traditional Chinese. Code comments are mostly Chinese; follow the file you are in.
- UI text is Traditional Chinese. The names Keyword Vault / 關鍵字典藏室, the archive-cabinet theme (drawers, topic volumes, numbered index cards, ochre on parchment) and feature names such as 語法解剖 and 語法庫 are fixed.
- No secrets, real customer names or real data in code, tests, docs or screenshots. Demo data is synthetic and stays that way.
- Do not name the company, products or customers this tool came from. Describe the origin neutrally ("an internal keyword-management tool").
- The README is bilingual: `README.md` (English) and `README.zh_tw.md` (Traditional Chinese) have the same sections, images and commands. Change both together and keep the language switch on line 1. The README is a short introduction; details belong in the bilingual pages under `docs/`.
- User-visible changes get an entry under `## [Unreleased]` in `CHANGELOG.md` (Keep a Changelog, English).
- Do not weaken or delete tests to make them pass.
- Styling: use the tokens in `src/web/src/index.css`. Spacing in multiples of 4px, font weights 400 and 600 only, no shadows, blur or glow, text at least 13px. `python3 docs/audit-styles.py` must pass. Light and dark both meet WCAG AA, and nothing overflows horizontally at 390px. No new styling dependencies.
- Keep accessible names, labels and roles stable. Tests and capture scripts select by them (帳號, 密碼, 登入, 草稿語法, 另存來源語法, …). If you rename one, update the scripts, both READMEs and the pages under `docs/`.
- The parser decides semantics. The front end never re-parses expressions or combination logic, and never guesses AND/OR precedence; operators are emitted in the order written.
- `es-keyword-query` keeps version 0.1.0, Rust 1.74 and its public API. The application is versioned by git tag (`v1.0.0`).
- `crates/access-kit/` has one lineage, shared byte-for-byte by every application that uses it. Translate its stable codes here (`src/web/src/lib/access.ts`) instead of editing it. Change it only through a patch applied to every copy, then run `python3 -B crates/access-kit/scripts/snapshot.py --write` and `--check`.
- Passwords are 8 to 200 characters everywhere, self-registration included (owner decision, 2026-12-09). The front end takes the rule and hint from `src/web/src/lib/passwordRules.ts`. Usernames are 3 to 64 characters and display names 1 to 100, also everywhere (`src/web/src/lib/accountRules.ts`).
- Sharing: 群組 means "anyone who shares a group with the owner"; groups are administrator-managed. A legacy CSV 是 imports as 群組. See `context/decisions.md` (2026-12-09) before changing visibility or import mapping.
- Rust incremental compilation is off (`.cargo/config.toml`: `[build] incremental = false`) because incremental caches in `target/` filled the development machine's disk. Do not turn it back on, and run `cargo clean` when you finish.
- Environment prefixes: `KV_*` for the application, `ACCESS_*` for access-kit. The default port is 8686.
- GitHub Actions on this account is blocked by a billing limit, so a red CI run there is not evidence of a code failure. Verify locally with the commands above.
- Do not commit, push or tag unless the owner asks.

## Known gaps (as of 2026-12-09)

- The front end has no ESLint/Prettier; `tsc -b`, vitest and `audit-styles.py` are the gates.
- 2026-12-25: both Compose images were built and started under a throwaway project; `docs/smoke-test.sh`, the login limit with forged `X-Forwarded-For` values, gzip, cache headers and the missing-asset 404 passed through nginx. `docs/verify-consolidation-compose.py` was not re-run.
- Playwright's own ffmpeg is not installed on the development machine, so `docs/capture-motion.py` needs the scratch `PLAYWRIGHT_BROWSERS_PATH` shim described in [context/verification.md](context/verification.md) to record `feature-motion.webm`.
- The setup-token first-login images (`consolidation-first-login-*`) are reproduced natively, with the token set and the forwarding header nginx adds, not through nginx.
- `crates/es-keyword-query/docs/` mirrors the archived es-keyword-query repository's docs and images. Sync them from there; do not re-capture them here.
- The compiler MSRV check (`scripts/check-compiler-msrv.sh`) runs only in CI and was not run locally in recent rounds.
- Google and GitHub sign-in have only been exercised against the loopback mock provider, never a real provider.
- 2026-12-08: names of the private sibling projects and of the original internal tool were removed from the current tree: `docs/superpowers/specs/2026-11-27-themed-motion-design.md` and its copy under `crates/es-keyword-query/docs/` (now labelled 「私有儀表板 A／B／C」, private dashboards A/B/C), `docs/query-cabinet.md`, `docs/registration-verification.md`, `docs/verify-registration.py` (the admin page now comes from `--admin-path`, default `/settings`), unused fixture fields in `src/web/src/registration/ProfileName.test.tsx`, and the vendored `crates/access-kit` `INTERFACES.md` / `VERIFICATION.md` (`SNAPSHOT.json` regenerated; the four public copies are identical). Older git history still contains the names; it was deliberately not rewritten. Do not add such names back.
- There is no importer for the legacy tool's database; see [context/legacy-origin.md](context/legacy-origin.md).

## Context records

- [context/architecture.md](context/architecture.md): read before changing request flow, storage, permissions, access/OAuth or configuration.
- [context/legacy-origin.md](context/legacy-origin.md): read when a rule looks arbitrary, or before changing expression syntax, combinations, visibility, import or deletion.
- [context/decisions.md](context/decisions.md): read before revisiting a design, naming, UI or tooling choice.
- [context/verification.md](context/verification.md): read before running the test suites, the smoke test or the screenshot scripts.
