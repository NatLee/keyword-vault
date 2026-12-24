Decisions and the reasons for them, newest first. Read before revisiting a design, naming, UI or tooling choice. Sources: `CHANGELOG.md`, `docs/superpowers/specs/`, `docs/*.md` and the owner's requests in the 2026-12 rounds. *Inferred* marks reasons that were not written down.

# Decisions

## 2026-12-25: interface around the task

The owner asked for the review findings to be implemented and the screens improved (「然後把畫面也優化」).

- **Task first.** The brand half of the workbench hero is gone; its line became the subtitle, and the cabinet drawers stay as navigation. The keyword page leads with what people copy, 語法解剖 with draft, result and saving. *Inferred:* the identity lives in the drawers, volumes, cards, palette and serif titles, not in slogans above the fold.
- **One meaning for `#`.** `#35` is always a keyword number, the form you type in 組合方式. Tags dropped their `#`; each tag is one 主題分冊.
- **The server owns reference semantics.** The client-side `logicIds` / `expandLogic` were removed in favour of `POST /api/tools/logic`.
- **Stored combination text is kept** when access is withdrawn (see the 2026-12 security entry in the changelog); the interface explains it instead of hiding it.
- **Unconfigured providers are not shown on the sign-in page.** Members cannot act on them; 連線與存取 still explains them.

## 2026-12-09: group sharing as a feature, and one password rule

- **Legacy 是 means 群組.** The old tool's 「是」 showed a keyword to group mates, not to everyone. Asked about the earlier public mapping, the owner answered 「可以設計群組功能嗎？這樣就沒問題了」, so group sharing was made understandable instead of widening the mapping:
  - the editor lists your groups and head count when you pick 群組, and warns when you are in none;
  - the keyword page has a 誰看得到 card;
  - the library filters by sharing scope;
  - the CSV import previews counts and warns before writing.
  It builds on the existing admin-managed `user_groups`/`group_members`, with no schema change. The keyword JSON and the REST/MCP outputs stay as they were; the audience is derived in the browser from `/api/groups`.
- **No delegated group admins.** The legacy membership table had a group-admin flag. Its REST checks never took effect (a missing `return`), and memberships were edited in the Django admin. Adding it would need a schema change and a new permission model, so groups stay administrator-managed. Revisit only if the owner asks.
- **Passwords are 8 to 200 characters everywhere**, self-registration included (it used to be 12 to 256). The owner decided this on 2026-12-09. The vendored access-kit change was applied as the shared patch so that every public copy stays byte-identical. The front end reads the rule and hint from `src/web/src/lib/passwordRules.ts`.

## 2026-12-09: documentation images re-captured

The owner saw README screenshots on GitHub that did not match the new version.

- **Cover redrawn, not kept.** The old cover depicted the pre-refresh look: English monospace captions and a dark cabinet. The new `docs/images/src/cover.html` uses the current light tokens, the 工作台 drawer panel and a 語法庫 index card with Chinese labels. It keeps the English tagline "Good queries. Worth keeping." because both READMEs use it as the image's alt text.
- **No patched states.** The setup-token first-login images now come from a real server state (a throwaway token plus, since 2026-12-25, the forwarding header nginx adds), and the motion clip is a real Playwright recording (scratch ffmpeg shim). Browser-side response patches and frame re-encodes are no longer used.
- **Vendored compiler docs mirror upstream.** `crates/es-keyword-query/docs/` is kept byte-identical to the archived es-keyword-query repository's docs; it is synced from there, not re-captured here.

## 2026-12-08: tooling and documentation

- **Incremental Rust builds off** (`.cargo/config.toml`, plus `CARGO_INCREMENTAL=0` in `scripts/check-compiler-msrv.sh`, which builds a copy outside the repo). The owner's rule: incremental caches in `target/` filled the development machine's disk. Run `cargo clean` after a work session.
- **Bilingual README** at the owner's request. `README.md` is English and `README.zh_tw.md` is Traditional Chinese; they keep the same sections, images and commands, with a language switch on line 1. The English is written as native prose, not a literal translation. UI labels stay in Chinese with an English gloss on first use, because the interface and screenshots are Chinese.
- **Claude Code context** lives in `.claude/CLAUDE.md` and `.claude/context/`. These are committed; personal files (`.claude/settings.local.json`, worktrees, `CLAUDE.local.md`) are ignored.

## 2026-12-07: UI refresh and README recapture

The owner asked for three things: check the rewrite for problems, make the interface look better, and illustrate the README with fresh screenshots.

- **Keep the identity.** The archive-cabinet theme (drawers, topic volumes, numbered index cards), the brown/parchment palette, the product name and the zh-TW copy all stay. The aim was calmer and more refined, not a new look.
- **Tokens in one place.** Colours, type sizes and radii live in `src/web/src/index.css`, for light and dark. Page styles are split into `src/web/src/styles/` (shell, cabinet, inspector, auth). Tailwind's zinc, amber and other scales are remapped to the warm palette, so utility classes follow the theme.
- **Readability floor.** Body text is at least 13px. Muted text, hints and syntax punctuation were raised to WCAG AA in both themes. Decorative English captions were replaced by Chinese labels; the brand cover `docs/images/src/cover.html` keeps its English tagline on purpose.
- **One primary action per screen.** Destructive actions are quiet until confirmed.
- **Navigation.** Below 900px the seven navigation entries collapse into the menu. Between 768px and 860px they used to overflow the page.
- **No new dependencies and no ESLint.** The repo had no linter, and adding one was out of scope, so the gates stay `tsc -b`, vitest and `docs/audit-styles.py`. Whether to add ESLint is the owner's call.
- **README** started with a feature tour, one screenshot per main screen; on 2026-12-22 the owner asked for a short introduction instead, so the tour is now `docs/tour.md`. Every image in `docs/images/` was retaken from the real UI with demo data. The capture scripts gained fixed-port options (`--port`, `ACCESS_CAPTURE_CALLBACK_PORT`) so they can run on assigned ports beside other services. A new script, `docs/capture-first-login.py`, reproduces the first-login images.
- **Button label.** The save-as-new button is **另存來源語法**. The workflow capture script was still looking for an older label; the script and both READMEs were aligned.

## 2026-11-29: v1.0.0

- First tagged baseline. The application is versioned by git tag. The embedded compiler crate keeps its own `0.1.0` version and Rust 1.74 minimum.

## 2026-11-28: consolidation and deployment

- **Keyword Vault becomes the single maintained application.** The standalone compiler (`es-keyword-query`) moved into this Cargo workspace (`crates/es-keyword-query`). It keeps its package name, version, MSRV, public API and its only runtime dependency (`unicode-normalization`), and stays usable without a database, server or dictionary. The old compiler repository redirects here and is archived read-only. Accounts from the retired compiler service move with `keyword-vault import-compiler`: an offline dry run, then an explicit apply. Never copy the old database over the Vault database.
- **Chinese segmentation** is a jieba preview with an embedded Traditional Chinese dictionary and an optional deployment dictionary. It is explicitly not an Elasticsearch analyzer and never splits Chinese into AND/OR.
- **nginx in front.** One Compose file. nginx is the only public service; it serves the static SPA and proxies to the API on the internal network. A separate static-file container added no useful boundary. The port (8686), the named volume (`keyword-vault-data`) and the standalone image were preserved so existing installs upgrade in place.
- **No mandatory search engine.** The app compiles `query_string` output but never runs Elasticsearch itself.

## 2026-11-27: accounts, access and visual language (commits #1 to #7)

- **First login.** A dedicated `/first-login` page creates the first administrator, rather than a variant of the login form, so the setup lifecycle is visible. There is no default account or password. Remote setup requires `ACCESS_SETUP_TOKEN` (32 to 512 characters); a local `bootstrap` CLI also exists. A race between two first-admin requests was fixed with an atomic conditional insert.
- **Registration** (designed 2026-11-27, shipped 2026-11-28 with the nginx deployment). Requested by the owner after first login shipped. Closed by default (an implementation choice that was announced, not requested). Modes are closed, approval and open. Applicants become members. There is no e-mail-based account merging; provider identities are keyed by provider and subject.
- **Provider sign-in** (Google, GitHub) only signs in linked accounts. This deliberately reverses the legacy tool's auto-provisioning; see `legacy-origin.md`.
- **API and MCP through access-kit.** Scoped personal keys and OAuth (PKCE S256, exact audience, server-rendered consent). Every call re-checks visibility, and administrators get no bypass for private keywords. Usage is counted once per domain operation, and the audit never stores secrets or payloads.
- **Visual constraints** (shared spec for this family of rewrites): one accent colour family on warm neutrals; no purple-blue marketing gradients, glows or glass; font weights 400 and 600; spacing from fixed 4px-multiple tokens; thin borders and small radii instead of heavy shadows; one Lucide icon language. `docs/audit-styles.py` enforces the mechanical parts.
- **Parser is authoritative.** Structure, compiled output, filters, exports and saved drafts all come from the Rust parser. The front end never parses, and a stale preview response cannot overwrite a newer draft.
- **Typefaces.** Noto Sans TC and Noto Serif TC are bundled through npm packages; there is no external font CDN.

## 2026-11-25: initial rewrite

- **Stack.** Rust (axum, sqlx, SQLite) plus a React SPA in one repository; one binary can serve everything. *Inferred reason:* a small self-hosted tool with no separate database server.
- **Three-level visibility** (private / group / public) replaced the legacy single shared flag, applied identically to list, detail, search, export, REST and MCP.
- **Combinations by reference** (`#id`), with parenthesised expansion, stored expanded expressions, cascading updates, and explicit `cascade=true` for deleting dependants.
- **Cookie sessions** (HttpOnly, SameSite=Lax, only the token hash stored) instead of browser-held JWTs.
- **Same-origin checks** use the configured public origin. The Vite proxy must keep the Host header; see `architecture.md`.
