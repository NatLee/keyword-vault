# Changelog

Notable changes to Keyword Vault are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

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

