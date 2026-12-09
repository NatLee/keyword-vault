What the original project was, which of its rules this rewrite keeps or deliberately changes, and what was not carried over. Read when a rule looks arbitrary, or before changing expression syntax, combinations, visibility, CSV import or deletion. Written 2026-12-08 from a read-only review of the legacy source (not in this repository, not public). Items marked *inferred* are reasoned from the code, not documented anywhere.

# Legacy origin

## What it was

An internal keyword-management platform, last updated in early 2023. Analysts used it to maintain the topic search expressions that a separate social-listening product ran against its search engine. The platform stored and checked expressions; apart from one feature (new-term discovery, below) it did not run searches itself.

- **Back end:** Django 4.1, Django REST Framework, SimpleJWT, a vendored djoser, django-simple-history, drf-yasg (Swagger), SQLite, pandas for CSV, google-auth. One Django app per concern: keywords, tags, comments, favorites, history, import, daily pick, new terms, groups, profiles, Google sign-in, JWT. Deployed with Docker Compose behind nginx, with shell helper scripts and GitLab CI.
- **Front end:** React 18, Vite 4, MUI 5 on an admin dashboard template, react-query, redux (UI customisation only), axios, msw mocks, plus eslint/stylelint/husky/commitlint.

## Domain vocabulary (kept)

- **主題 (theme)**: the name of a keyword record.
- **關鍵字 (expression)**: a boolean expression built with `&`, `|`, `!`, parentheses and `~`.
- **一般關鍵字 / 組合關鍵字**: a plain keyword versus a combination built from other keywords by id.
- **分享 (sharing)**: who else can see a keyword. **標籤 (tags), 備註/留言 (comments), 收藏 (favorites), 歷史 (history), 群組 (groups)**.
- **今日關鍵字 / 隨機 (daily pick / random)**: a shared keyword shown on the dashboard.

## Rules carried over

- **Syntax checking.** The rewrite's parser returns the same Chinese error messages as the legacy checker for empty input or empty parentheses, commas, consecutive wildcards, consecutive operators, a leading or trailing operator, a lone wildcard, and unbalanced parentheses. New errors: nesting beyond 128 levels, a missing operator between terms, and a misplaced `~`.
- **Compilation.** Full-width operators become half-width, `\&` `\|` `\!` `\~` are literal, operators become AND/OR/NOT in the order written (string substitution in the legacy code, so there was never precedence), and `~` without a number means a phrase slop of 20. The legacy "precise" mode (quote every term) survives as precise/raw output.
- **Combinations.** Legacy combination logic was bare ids such as `15&18`. The rewrite accepts the same form because `#` is optional. Kept: at least two distinct ids, every id must exist, no self-reference, the plain/combination type cannot change after creation, each referenced expression expands inside parentheses, and editing a keyword re-expands every combination that depends on it in one transaction.
- **Editing.** Only the owner may edit, administrators included.
- **History.** Changing an expression stores the previous expression. Edits that touch only theme, sharing or tags create no history entry.
- **CSV import.** All or nothing: if any row fails the syntax check, nothing is imported. The legacy column `是否分享（是/否）` and its 是/否 values are still accepted; since 2026-12-09, 是 maps to `group` and 否 to `private`. The rewrite adds a dry-run preview before writing.
- **Daily pick and random card.** Both draw only from shared keywords.

## Rules deliberately changed

- **Visibility.** The legacy single `is_shared` flag became private / group / public, applied the same way everywhere.
  - In the legacy list, a user saw their own keywords plus shared keywords whose owner was in one of the same administrator-managed groups. Those were the custom user groups, not the e-mail-domain group created at sign-up.
  - The legacy detail endpoint checked only group membership, not `is_shared`. Superusers saw everything, and the daily/random picks exposed every shared keyword to every user, regardless of group.
  - Administrators no longer see other people's private keywords.
  - **Resolved 2026-12-09:** the CSV import originally mapped legacy 是 to `public` (every user), while the legacy list showed shared keywords only to group mates. The owner chose to make group sharing a usable feature, so 是 now maps to `group`. The editor and keyword page show who that reaches, and the import preview warns when the importer is in no group. See `decisions.md`.
- **CSV default.** A blank sharing value now means private. In the legacy import it meant shared.
- **Accounts.**
  - The legacy tool created an account automatically on first Google sign-in for allow-listed e-mail domains. The username came from the e-mail local part, and every such account was staff.
  - The rewrite never auto-provisions or merges by e-mail. It has an explicit admin role and password accounts, and registration is closed by default with optional approval. Google/GitHub only sign in accounts that are already linked.
  - Long-lived JWTs kept in the browser were replaced by HttpOnly cookie sessions.
- **Deletion.**
  - Legacy: the owner or any staff member could delete. Dependent combinations owned by the deleter were deleted with it, and the deletion was refused if any dependant belonged to someone else.
  - Rewrite: the owner or an administrator. Dependants require an explicit `cascade=true`. A non-administrator still cannot delete other people's dependants, but an administrator can.
- **Combinations** must now reference keywords visible to the author, and cycles (not only self-reference) are rejected. A dependant that would become invalid now rolls back the whole update. Before, it was overwritten without validation.
- **Daily pick.** It is now deterministic per date over keywords visible to the viewer. The legacy pick was a random id held in process memory, so it changed on every restart.
- **Pagination.** The legacy default page size was every row. The rewrite defaults to 20, caps at 100 and rejects overflowing offsets.

## Feature mapping (legacy → rewrite)

| Legacy | Rewrite |
|---|---|
| Keyword list/create/detail/update/delete with theme, expression, sharing and type filters | `routes/keywords.rs`; screens 語法庫 and 關鍵字詳情 |
| Syntax check endpoint | `crates/es-keyword-query`, `/api/tools/check`, live check in the editor, 語法解剖 |
| Two-keyword character diff | `/api/tools/diff`, screen 語法比對 |
| Per-keyword history and model audit tables | `history` table and `/api/keywords/{id}/history`; the detail page shows added and removed terms |
| Dependency path of a combination | `keyword_refs`; the detail page lists what a keyword uses and what uses it |
| Monthly creation counts | `monthly` in `/api/stats` (no screen shows it yet) |
| Daily pick and random keyword | `today` in `/api/stats`, `/api/keywords/random`, the 工作台 card |
| CSV import and template download | `routes/transfer.rs` import plus CSV export (UTF-8 with BOM) |
| Tags (one tag entity per creating user) | Shared `tags` + `keyword_tags`, at most 10 per keyword |
| Comments, favorites | `comments`, `favorites` |
| Groups (with a per-membership group-admin flag), profiles (display name, avatar URL) | `user_groups`/`group_members` without group admins, `users.display_name`, 設定 screen |
| Google sign-in, JWT endpoints, user endpoints | Password accounts, cookie sessions, first-login, registration and approval, access-kit provider linking |
| Pages: login, dashboard, keyword list, keyword page, compare, user page, profile, syntax instructions | 登入/首次登入/註冊, 工作台, 語法庫, 關鍵字詳情, 語法比對, 設定, 語法說明; new: 語法解剖, 連線與存取, OAuth consent |

## Not carried over

- **New-term discovery.** It fetched posts matching an expression over a date range from the social-listening product's text API, then ran n-gram and PMI word discovery to suggest new terms. The rewrite has no corpus access. Its jieba segmentation preview is a different, local feature.
- **Split helper.** It cut a plain expression at its top-level parentheses to suggest a combination.
- **Ownership transfer.** The legacy update accepted a new owner id.
- **Group-admin flag, avatars, per-user pages and the admin template's demo pages.**
- **Django admin, Swagger/ReDoc** (served at hidden paths) and **chat-webhook log notifications**. The rewrite documents its API in `docs/api.md` and `/api/v1/openapi.json`.
- **Data migration.** No tool imports the legacy database. Plain keywords can come across through CSV export and import. Combinations, tags, comments, favorites, history and accounts have no migration path. `keyword-vault import-compiler` migrates accounts from a different predecessor, the retired standalone compiler service.

## External systems the legacy tool used (by role)

- Google Identity: ID-token verification for sign-in.
- The social-listening product's search/text API, used only by new-term discovery.
- Chat webhooks for operational notifications.
