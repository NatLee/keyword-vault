# Changelog

Notable changes to Keyword Vault are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Group sharing you can see and check:
  - the keyword editor lists your groups and how many people a 群組 keyword reaches, and warns when you are in no group;
  - the keyword page has a 誰看得到 (Who can see this) card;
  - the library filters by sharing scope (`visibility` on `GET /api/keywords` and the export).
- CSV import preview: choosing a file first shows the keywords to be created per sharing scope, the most common tags and the groups that will see 群組 rows, and warns when the importer is in no group. Nothing is written until you confirm. Scripts can call `POST /api/keywords/import?dry_run=true`.
- `GET /api/groups` marks each member `active` (can sign in), so head counts leave out disabled and unapproved accounts. Inactive members are labelled in 設定 → 群組.
- Screenshots of the group management and the import preview in both READMEs, captured by `docs/capture-ui.py`.
- Project context for Claude Code: `.claude/CLAUDE.md` with layout, commands and working rules, and `.claude/context/` records on architecture, decisions, verification and the legacy tool this rewrite replaces. Personal Claude Code files stay ignored.

### Changed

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

