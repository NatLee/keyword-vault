How the rewrite works: processes, request flow, storage, permissions, access and configuration. Read before changing any of them. Checked against the code on 2026-12-08.

# Architecture

## Processes and request flow

- **Production (Docker Compose).** Two services. `nginx` is the only published service (`KV_PORT`, default 8686). It serves the built SPA and proxies `/api`, `/oauth`, `/.well-known` and `/mcp` to the `keyword-vault` service on the internal Compose network (`deploy/nginx.conf`). The API container runs as a non-root user with SQLite in the named volume `keyword-vault-data` (`/app/data`). The `Dockerfile` also has a `standalone` target where the Rust binary serves the SPA itself from `/app/web`.
- **Local.** `cargo run -p keyword-vault` serves the API and the SPA from `KV_STATIC_DIR` (default `src/web/dist`). `pnpm dev` (Vite, port 5173) proxies the same four path prefixes to `KV_API_URL` (default `http://127.0.0.1:8686`) and keeps the browser's Host header. The string proxy shorthand rewrote Host and broke the same-origin check, so the explicit proxy configuration must stay.
- **Router** (`src/api/src/routes/mod.rs`). `/api/*` routes need a cookie session. An `origin_guard` route layer rejects cross-origin writes. Security headers (`Referrer-Policy: same-origin` and others) and request tracing are added globally. Unknown `/api` paths return a JSON 404; everything else falls back to the SPA's `index.html`. The import route has its own body limit.
- **access-kit** (`crates/access-kit`) is merged into the same router. It provides `/api/v1/{operation}` (bearer token, OpenAPI at `/api/v1/openapi.json`), `/mcp` (Streamable HTTP, protocol 2026-07-28), the OAuth endpoints under `/oauth` and the discovery metadata under `/.well-known`. Domain operations run through an internal, uncounted router (`access_domain_router`) that reuses the normal handlers, so REST, MCP and the UI share one permission check.
- **Background work.** The only background task is access-kit's audit maintenance, which runs every 60 seconds (`crates/access-kit/src/lib.rs`). There is no other scheduler or sync job.

## Storage

SQLite through sqlx. Migrations in `src/api/migrations/` run at startup:

- `0001_init.sql`: `users` (username unique, case-insensitive; `role` is `admin` or `member`; `disabled`), `sessions` (stores only the SHA-256 of the token), `user_groups`, `group_members`, `keywords` (`theme`, `expression`, nullable `logic` for combinations, `visibility` of `private`/`group`/`public`, `owner_id`, timestamps), `keyword_refs` (edge from a combination to each keyword it references), `tags`, `keyword_tags`, `comments`, `favorites`, `history` (previous expression, editor, time).
- `0002_access.sql`, `0003_access_client_registration.sql`: access-kit tables (identities, credentials, clients, consents, codes, grants, tokens, provider flows, events, daily usage).
- `0004_registration.sql`: registration policy, applications and their event log.

A combination keyword stores its expanded expression in `expression`, so search and export never need to expand on read.

## Expressions

- `crates/es-keyword-query` parses and compiles. The app calls it for checking (`/api/tools/check`), structure (`/api/tools/inspect`), compiled output, filters and comparison (`/api/tools/diff`). The front end renders what the API returns and never parses.
- Semantics: `&` AND, `|` OR, `!` NOT, phrases `(a b ~)` / `(a b ~N)` compiled to `"a b"~N`, where the default N is `KV_DEFAULT_SLOP` (20). Escapes `\& \| \! \~ \( \)` give the literal character. Full-width operators are accepted. Operators are emitted in the order written, with no precedence. Nesting is limited to 128 levels. Precise and raw output modes exist.
- Error messages come in Chinese and English (`ErrorKind` in `crates/es-keyword-query/src/error.rs`).
- Limits (`src/api/src/syntax.rs`, `routes/keywords.rs`): expression up to 5,000 characters, expanded combination up to 50,000, theme up to 100, at most 10 tags of up to 30 characters each, page size 20 by default and 100 at most (offset overflow returns 400). CSV import takes at most 2,000 rows.
- Chinese segmentation (`src/api/src/analysis.rs`) is jieba with the embedded dictionaries, plus an optional `KV_SEGMENTATION_DICT`. It is a preview only and never changes search semantics.

## Permissions (invariants)

- **Visible** means the user owns the keyword, or it is `public`, or it is `group` and the owner shares at least one group with the user (`push_visible` in `routes/keywords.rs`). Administrators get no bypass: they do not see other people's private keywords in the UI, REST or MCP.
- **Edit** is for the owner only, administrators included. A plain keyword cannot become a combination or the reverse. A combination's expression cannot be edited directly; you change its `logic`.
- **Delete** is for the owner or an administrator. If combinations depend on the keyword, the API returns 409 unless `cascade=true`. A non-administrator cannot cascade into someone else's combinations. The delete is transitive; the detail response lists the whole set (`descendants`) and how many block the caller (`cascade_blocked`). Orphaned tags are removed.
- **Combinations**: `logic` such as `(#3|#5)!#8` (the `#` may be omitted, full-width is accepted). It must reference at least two distinct keywords, and every reference must be visible to the author. Each reference expands inside its own parentheses. Cycles and self-references are rejected on create and update. `expand_logic` is the single place that decides this: create, update and the editor's preview (`POST /api/tools/logic`, cookie session only) all call it, and the front end never parses `logic`.
- **Cascade**: changing a keyword's expression or visibility re-expands every dependent combination in the same transaction, except combinations whose owner can no longer see every keyword they reference: those keep their last text, so nothing written after access was withdrawn reaches them (`edits_stop_reaching_combinations_whose_owner_lost_access`). They catch up when the source is edited or shared again after access returns, or when the owner saves the combination again. `GET /api/keywords/{id}` reports the state as `frozen` (judged by the owner's access, not the viewer's); the editor then leaves `logic` out of the PATCH so the other fields stay editable. Each result is validated, and one failure rolls back the whole update. A `history` row is written for the keyword and for every dependant whose expression changed.
- **Groups** are managed by administrators only (`routes/users.rs`): create, rename, delete and set the whole member list, each in one transaction. `GET /api/groups` gives administrators every group and members only their own groups. Each member carries `active` (not disabled, account status active). The front end derives "who can see this" from that list (`src/web/src/lib/audience.ts`): owners and administrators see the owner's full set of groups, while other members see only the groups they share with the owner. The keyword JSON and the REST/MCP outputs are unchanged.
- **CSV import** (`routes/transfer.rs`): all or nothing. `?dry_run=true` runs the same field checks (`keywords::check_fields`) and returns counts per sharing scope, tags, the importer's groups and a `no_group` warning without writing. Legacy 是/否 map to group/private. Export always writes 私人/群組/公開, and tags may not contain semicolons, so a file round-trips.
- **Today and random cards** (`/api/stats` `today`, `/api/keywords/random`) draw only from visible, non-private keywords. "Today" is chosen deterministically from the date.

## Accounts and sessions

- Passwords use Argon2. The session cookie `kv_session` is HttpOnly and SameSite=Lax, lasts 30 days, and is `Secure` when the public URL is https or `KV_COOKIE_SECURE` forces it. Password checks (sign-in and the current password when changing it) go through access-kit's `LoginGuard`: 5 failures per client address and account and 30 per client address, each per five minutes, counted before hashing. There is deliberately no account-only limit, which would let anyone lock an account out. The client address comes from `Config::clients` (`ACCESS_TRUSTED_PROXIES`).
- No default account. The first administrator is created at `/first-login`: from a direct loopback connection (no forwarding header) without a token, otherwise with `ACCESS_SETUP_TOKEN`, or through `keyword-vault bootstrap`. A conditional insert guarantees only one concurrent setup succeeds.
- Passwords are 8 to 200 characters everywhere (setup, settings, admin-created or reset accounts and self-registration; access-kit enforces the same range for `/api/auth/register`). The front end reads the rule from `src/web/src/lib/passwordRules.ts`.
- Registration (`/register`) is closed by default. Administrators choose closed, approval or open. Pending and rejected accounts cannot use the UI, REST or MCP. Provider sign-up creates members and never merges accounts by e-mail address.
- Provider sign-in (Google, GitHub) only signs in accounts that are already linked. It never creates or merges accounts.

## External access (access-kit)

- Personal keys have scopes `keywords:read`, `expressions:read` and `queries:read` (compiler-compatible operations), an audience (`{origin}/api/v1` and/or `{origin}/mcp`) and an expiry. The secret is shown once.
- OAuth uses authorization code with PKCE S256 and an exactly matching resource/audience. The consent content is decided by the server. Administrators register approved clients; dynamic client registration is off unless `ACCESS_DYNAMIC_CLIENT_REGISTRATION=true`.
- Every call re-checks the account state and keyword visibility. The usage ledger counts one domain operation once whether it came through REST or MCP. Audit detail is kept for 90 days and never contains secrets, tokens, arguments or results.

## Configuration (names only; values belong in `.env`)

| Variable | Meaning |
|---|---|
| `KV_BIND` | Listen address (default `0.0.0.0:8686`) |
| `KV_PORT` | Port published by Compose (default 8686) |
| `KV_PUBLIC_URL` / `ACCESS_PUBLIC_URL` | Browser-visible origin. Used for cookie `Secure`, the same-origin check, OAuth issuer and callbacks. If both are set, the origins must match |
| `KV_COOKIE_SECURE` | Forces the `Secure` cookie flag on or off |
| `KV_DATA_DIR`, `KV_DATABASE_PATH` | SQLite location |
| `KV_STATIC_DIR` | Built SPA location |
| `KV_DEFAULT_SLOP` | Default phrase slop |
| `KV_SEGMENTATION_DICT` | Optional extra jieba dictionary |
| `KV_DEMO_PASSWORD` | Fixed password for `keyword-vault demo` instead of a random one |
| `ACCESS_SETUP_TOKEN` | 32 to 512 characters; needed for remote first-admin setup, then removed |
| `ACCESS_TRUSTED_PROXIES` | Trusted reverse proxies in front of the API, 0 to 8 (default 0; Compose 1 for nginx) |
| `ACCESS_GITHUB_CLIENT_ID` / `_SECRET`, `ACCESS_GOOGLE_CLIENT_ID` / `_SECRET` | Provider credentials |
| `ACCESS_DYNAMIC_CLIENT_REGISTRATION` | Enables public dynamic OAuth client registration |
| `ACCESS_TEST_MOCK_PROVIDER_URL` | Loopback mock provider. Compiled in only with `access-kit/test-support` |
| `KV_API_URL` | Vite dev proxy target (front end only) |

## Front end

- `src/web/src/App.tsx` routes; pages in `pages/` (Dashboard 工作台, Keywords 語法庫, KeywordDetail, Inspector 語法解剖, Compare 語法比對, Guide 語法說明, Settings 設定, Access 連線與存取, Consent, Login, FirstLogin, Register); shared parts in `components/`; API client in `api.ts`; types in `types.ts`.
- All `/api` calls, including the access and registration modules, go through `request()` in `api.ts` (401 sign-out event, gateway and network errors, zh-TW text for access-kit error codes).
- Dialogs: `components/ui.tsx`. `Dialog` owns 取消, focus, `inert` and the discard question (`dirty`); destructive actions use `useConfirm()` / `ConfirmDialog`. Text to copy uses `CopyBlock` / `CopyButton`.
- Username and display-name rules: `lib/accountRules.ts`; password rules: `lib/passwordRules.ts`.
- Workbench, library and keyword page are in the main bundle; the other pages are lazy. Fonts load through `fonts.ts` after the first paint.
- Theme: `lib/theme.ts` toggles `<html class="dark">` and stores the choice in localStorage `kv.theme`.
- `/api/stats` also returns `monthly` and `contributors`. They are typed in `types.ts` but no screen shows them at present.
