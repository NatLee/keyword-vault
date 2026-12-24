# Changelog

Notable changes to Keyword Vault are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `ACCESS_TRUSTED_PROXIES`: how many trusted reverse proxies stand in front of the server (default 0; Docker Compose sets 1 for the bundled nginx, use 2 with another HTTPS proxy in front of it). Sign-in and rate limits use the client address those proxies report.
- The consent page shows the site the authorization returns to, warns when an application registered itself, and marks permissions that can change data.
- Administrators can delete a registered application together with every authorization given to it.
- Group sharing you can see and check:
  - the keyword editor lists your groups and how many people a 群組 keyword reaches, and warns when you are in no group;
  - the keyword page has a 誰看得到 (Who can see this) card;
  - the library filters by sharing scope (`visibility` on `GET /api/keywords` and the export).
- CSV import preview: choosing a file first shows the keywords to be created per sharing scope, the most common tags and the groups that will see 群組 rows, and warns when the importer is in no group. Nothing is written until you confirm. Scripts can call `POST /api/keywords/import?dry_run=true`.
- `GET /api/groups` marks each member `active` (can sign in), so head counts leave out disabled and unapproved accounts. Inactive members are labelled in 設定 → 群組.
- Search box on the workbench that opens the library with the results.
- Combination editor preview from the server: `POST /api/tools/logic` applies the rules used for saving and returns the referenced keywords, the expanded text and the compiled query.
- `GET /api/keywords/{id}` also returns `descendants` (every combination a cascading delete removes, hidden ones without a theme), `cascade_blocked` (how many belong to someone else and block you) and `frozen` (the owner can no longer see a referenced keyword).
- 停止更新 (no longer updated) badge and explanation on combinations whose owner lost access to a referenced keyword, and a note under 誰看得到 and in the editor that combinations keep the text of a keyword you make private.
- 清除全部篩選 (clear all filters) in the library; the choice between cards and list is remembered.
- Usage page: administrators pick a user from a list instead of typing a numeric id, daily counts are labelled and available as a table.
- Screenshots of the group management and the import preview in both READMEs, captured by `docs/capture-ui.py`.
- Project context for Claude Code: `.claude/CLAUDE.md` with layout, commands and working rules, and `.claude/context/` records on architecture, decisions, verification and the legacy tool this rewrite replaces. Personal Claude Code files stay ignored.

### Security

- Count sign-in attempts per client address and account (5 failures in 5 minutes) and per client address (30 in 5 minutes), before the password is checked. Nobody can lock a known account out for its owner any more, and parallel guesses share one budget. Changing the password limits guesses of the current password the same way. At most four passwords are hashed at a time.
- First-administrator setup without a token now needs a direct connection from the same machine. A request that passed through a reverse proxy on that machine used to count as local.
- Limit failed and anonymous API/MCP requests per client before any database work, and bound the audit rows they write.
- Stop edits from flowing into other people's combinations after access is withdrawn. When a keyword is made private, or its owner and the combination's owner no longer share a group, that combination and its history keep the text they had; sharing the keyword again brings the combination up to date. A failed update no longer names a combination the editor cannot see.

### Changed

- New API keys show the real first characters of the key, so a leaked key can be matched to its row; existing keys keep the prefix they were created with.
- A GitHub or Google sign-up shows the provider login or name to the reviewing administrator. Google sign-up now asks for the `profile` scope; sign-in does not.
- Prune expired OAuth tokens, and keys, authorizations and unused self-registered applications that ended over 90 days ago.
- Rearrange the main screens around what people come for: recent work and the drawers first on the workbench; expression and `query_string` with copy buttons first on the keyword page; compiled output and saving directly under the draft in 語法解剖; keys and usage first under 連線與存取; groups and accounts first in 設定. Library cards show the number once and keep title, expression, tags and actions in fixed places.
- `/inspect` is titled 語法解剖 like its navigation entry, and the syntax guide calls the option 精確片語模式 as that page does. Tags no longer carry a `#`, which now always means a keyword number.
- Revoking a key or grant, unlinking an account, disabling an account, changing a role, and deleting a group or comment go through one confirmation dialog that names the object and the consequence.
- The sign-in page lists only configured providers.
- Usernames may be 3 to 64 characters everywhere (accounts created by an administrator or at first setup were limited to 32), and first setup accepts display names up to 100 characters like the rest of the app.
- Load secondary pages and the font declarations on demand: render-blocking CSS drops from 99 KB to 12 KB compressed.
- Raise the minimum text size to 13px and field borders to 3:1 contrast; `docs/audit-styles.py` now checks type size and the contrast of the colour tokens in both themes.
- Compress responses (gzip) and set a cache policy for the web app in both deployments: hashed files under `/assets/` are cached for a year, `index.html` is revalidated on every visit so an upgrade never leaves a browser on a stale page, and a missing asset now returns 404 instead of the page shell.
- Cache Rust dependencies between Docker builds with BuildKit cache mounts, in a cache of this project's own; its own crates are always recompiled.
- Stop writing colour escape codes to logs when the output is not a terminal (for example `docker logs`).
- Limit a combination's `logic` to 2,000 characters (the expanded text stays limited to 50,000).
- Turn both READMEs into a short introduction with a screenshot gallery; the feature tour, syntax, CSV import, configuration, account and development sections moved to `docs/`, in both languages.
- Remove the names of private sibling projects and the original internal tool from the current docs (design specs, including the copy under `crates/es-keyword-query/docs/`, `docs/query-cabinet.md`, verification notes and the vendored `crates/access-kit` documentation, snapshot hashes regenerated); `docs/verify-registration.py` now takes the admin page from `--admin-path` (default `/settings`), and a registration test drops fixture fields it never used. Older git history is unchanged.
- Turn off incremental Rust compilation for every crate in the repository (`.cargo/config.toml`, and `CARGO_INCREMENTAL=0` for the out-of-tree MSRV check) to keep `target/` small; run `cargo clean` after a work session.

- Refresh the interface while keeping the archive-cabinet identity: a single-row masthead, calmer card surfaces, one primary action per screen, shared segmented controls, and Traditional Chinese labels in place of decorative English captions.
- Move colours, type sizes and radii to shared design tokens in `src/web/src/index.css`, and split page styles into `src/web/src/styles/` (shell, cabinet, inspector, auth). Body text is at least 13px; light and dark palettes are tuned for WCAG AA text contrast.
- Collapse the main navigation into the menu below 900px so seven entries never overflow, and keep the footer at the bottom of short pages.
- Split the README into two files with the same structure, screenshots and commands: `README.md` is now English and `README.zh_tw.md` holds the Traditional Chinese text, each with a language switch on its first line.
- Restructure both READMEs around a feature tour with a screenshot per workspace, and retake every image in `docs/images/` with the refreshed interface.
- Add `docs/capture-first-login.py`, a `--port` option for `docs/verify-consolidation.py` and `ACCESS_CAPTURE_CALLBACK_PORT` for `docs/capture-access.py` so captures can run on fixed local ports.
- Redraw the README cover (`docs/images/src/cover.html`) with the current interface's palette, drawer panel and index card and with Traditional Chinese labels, using the front end's bundled Noto fonts.
- `docs/capture-first-login.py` reproduces the setup-token first-login state natively, with a throwaway `ACCESS_SETUP_TOKEN` and an IPv4-mapped loopback bind, instead of patching the browser's `/api/auth/state` response.
- Sync the vendored `crates/es-keyword-query/docs/` with the archived es-keyword-query repository after its interface refresh: images, verification notes, reference page and capture scripts.
- CSV import maps the legacy 「是」 in `是否分享（是/否）` to 群組 instead of 公開, matching the old tool, which showed shared keywords to group mates only. 「否」 and blank stay 私人.
- The download template has a row for each sharing scope.
- The import dialog uses its own 選擇檔案 button and shows the chosen file name (or 尚未選擇檔案), instead of the browser's native file picker, which follows the browser's language. The hidden file input keeps its 「CSV 檔」 label for keyboard and screen-reader users.
- Tags can no longer contain semicolons, so exported files always import back unchanged.
- Self-registration passwords follow the same 8 to 200 character rule as every other account (previously 12 to 256). The shared access-kit patch changes the check and message and adds boundary tests. One front-end rule (`src/web/src/lib/passwordRules.ts`) now drives registration, first-run setup, settings and the admin dialog.

### Fixed

- Behind the bundled nginx all visitors shared one rate limit for registration, provider sign-in and OAuth tokens.
- An `Authorization` header added by a proxy no longer breaks the connections and access page.
- The delete dialog listed only direct dependants although the server deletes the whole chain; it now lists all of them, explains beforehand when a deletion is impossible, and the message afterwards gives the real count.
- An owner can edit the theme, tags and sharing of a combination that references a keyword they can no longer see.
- The combination editor no longer reports a valid syntax for input the server rejects (the same keyword twice, stray characters, cycles), and inserts operators and numbers at the cursor.
- The editor stops plain expressions over 5,000 characters and themes over 100 characters before saving.
- Copy buttons work on plain-HTTP addresses; if the browser refuses, the page says so and selects the text.
- Dialogs keep keyboard focus inside, return it when closed, keep their buttons visible on small screens and ask before discarding unsaved input. Unsaved drafts in 語法解剖 survive leaving the page.
- Expired sessions, gateway errors and lost connections are handled the same way on the access and registration pages as elsewhere, with messages in Chinese.
- Library: the search box follows the address bar, a page number past the end goes to the last page, and results of a previous filter are never shown as the new ones. Comparison results are cleared while the text changes.
- `#618` in a plain expression is no longer highlighted as a keyword reference.
- The syntax guide and the account list are readable on a phone.
- Check the size of a combination before expanding it, so a short `logic` that repeats long keywords is rejected at once instead of allocating the whole text; reject an over-long tag list as soon as the limit is passed.
- Clamp long expressions on library cards and list rows to the intended two lines.
- Explain a CSV import that is not UTF-8 (the default "CSV" of a Traditional Chinese Excel) or too large, instead of a bare 400.
- Take SQLite's write lock at the start of transactions that read before writing, so saving or deleting a keyword no longer fails at random while another request writes.
- Open dialogs with the first field focused instead of the close button.
- Creating or renaming a group with an unknown member id no longer leaves a half-applied change; the name and member list are written in one transaction.
- `docs/audit-styles.py` passes again: the stylesheet no longer uses rem-based spacing or font weights other than 400/600.
- Raise muted text, hint labels and syntax punctuation that fell below AA contrast, and replace 5–12px labels that were unreadable on phones.
- Give "語法解剖" its own navigation icon instead of sharing one with another entry, define the previously missing CSS variables used by the inspector options panel, and align the usage ledger's owner filter with its button.
- `docs/capture-workflow.py` clicks the current "另存來源語法" button; both READMEs and the workflow notes use the same label.
- Re-capture documentation images that did not match the current interface:
  - the inspector dark and phone screenshots had caught the structure nodes mid colour transition; `docs/capture-insights.py` now waits for transitions;
  - `feature-motion.webm` is a real Playwright recording again, not a re-encode of screenshots;
  - the access screenshots come from a single run, so the usage panel shows the three asserted attempts;
  - the workflow, consolidation, registration-review and dashboard images were retaken from the current build.

## [1.0.0] - 2026-11-29

First tagged baseline, collecting the previously untagged application and compiler consolidation.

### Added

- Shared keyword expressions with private, group and public visibility, composite references, revision history, bookmarks, comments and validated CSV import/export.
- A query cabinet and interactive expression inspector with source/filter syntax trees, explicit phrase/slop options, inspection JSON export and private draft saving.
- Traditional Chinese segmentation previews with an embedded dictionary, optional deployment-owned dictionary and exact token offsets.
- The maintained `es-keyword-query` library, CLI examples and compiler compatibility operations in this repository.
- A dry-run-first, offline account migration from the retired compiler service with schema checks, conflict reports and a verified destination backup.
- Google/GitHub account connections, scoped personal keys, OAuth consent, REST/MCP tools, usage records and controlled member registration.

### Changed

- Deploy the frontend through nginx with the Rust API on the internal Compose network; preserve the existing SQLite volume.
- Provide responsive light/dark workspaces, keyboard interaction, reduced-motion behavior and documented installation/workflow captures.

### Fixed

- Keep parser semantics and compiled output authoritative across inspection, filtering, exports and saved drafts; stale preview responses cannot overwrite a newer draft.
- Reject invalid or excessive expressions and unsafe account migration inputs without partially importing records.

### Security

- Protect remote first-admin creation with an explicit setup token or local bootstrap.
- Recheck current account and record visibility for API/MCP operations; keep credentials and domain payloads out of access audit records.

Upgrade guidance: [deployment](docs/nginx-deployment.md), [compiler migration](docs/compiler-migration.md), [workbench compatibility and limits](docs/compiler-workbench.md). The embedded compiler retains its independent `0.1.0` package version and Rust 1.74 minimum; this tag versions the Vault application. Segmentation previews do not certify an Elasticsearch analyzer or sentiment accuracy.

[Unreleased]: https://github.com/NatLee/keyword-vault/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/NatLee/keyword-vault/releases/tag/v1.0.0

