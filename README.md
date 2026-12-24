English | [繁體中文](README.zh_tw.md)

![Keyword Vault — Good queries. Worth keeping.](docs/images/cover.png)

# Keyword Vault

<p align="center">
  <a href="https://github.com/NatLee/keyword-vault/actions/workflows/ci.yml"><img src="https://github.com/NatLee/keyword-vault/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/backend-Rust%20%2B%20axum-b7410e" alt="Rust + axum">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-4f46e5" alt="React + Tailwind">
  <img src="https://img.shields.io/badge/docker-nginx%20%2B%20API-2496ed" alt="Docker">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT">
</p>

Teams that do media monitoring and social listening collect a lot of search expressions like `(珍珠奶茶|(珍珠 鮮奶 ~))&手搖!廣告`. They tend to live in personal spreadsheets and chat logs, everyone writes their own version of the same topic, and nobody hears about it when one of them changes.

Keyword Vault is where those expressions are kept. It checks the syntax as you type and shows the exact `query_string` that will be sent to Elasticsearch / OpenSearch. A finished keyword can be shared with a group or with everyone. Keywords you use often can be combined by number into a new one, and when a referenced keyword changes, the combination follows.

One Docker Compose file starts an nginx front end and an internal Rust API. Data is stored in SQLite, so there is no search engine to run.

The interface is in Traditional Chinese. This README keeps UI labels as they appear on screen and adds an English gloss the first time each one comes up. Most of the linked documents under `docs/` are written in Chinese.

**[Quick start ↓](#quick-start)** · [Feature tour ↓](#feature-tour) · [Syntax ↓](#syntax) · [API and MCP ↓](#account-linking-api-and-mcp)

## Feature tour

The navigation bar has seven workspaces: 工作台 (Workbench), 語法庫 (Library), 語法解剖 (Anatomy), 語法比對 (Compare), 語法說明 (Syntax guide), 設定 (Settings) and 連線與存取 (Connections & access). Every screen below shows the built-in, fictional demo data. Where a dark version of an image exists, GitHub's dark theme switches to it automatically.

### Workbench (語法工作台)

The first page after sign-in. Search the library from the box at the top, or pick up one of the recent revisions. The four drawers beside them are 全部館藏 (the whole collection), 我的手稿 (my keywords), 組合索引 (combinations) and 書籤收藏 (bookmarks); the counts only include keywords you are allowed to read. Below are the topic volumes and a randomly drawn index card.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-overview-dark.png">
    <img src="docs/images/screenshot-overview-light.png" alt="Workbench: search, recent revisions, collection drawers, topic volumes and a random card" width="100%">
  </picture>
</p>

### Library (語法庫)

One keyword, one index card. Search by topic or by any text inside the expression, then narrow down by scope (全部 all / 我的 mine / 別人分享的 shared with me / 收藏 bookmarked) and by topic volume (each tag is one volume), or switch to a compact list. 清除全部篩選 (Clear all filters) brings the whole collection back. Each card can be bookmarked on the spot, or sent to Anatomy with 拆解與試寫 (Take apart & try).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-keywords-dark.png">
    <img src="docs/images/screenshot-keywords-light.png" alt="Library: search, scope and topic filters, index cards with highlighted syntax" width="100%">
  </picture>
</p>

<details><summary>The Library on a phone (light and dark)</summary>

<img src="docs/images/screenshot-mobile-light.png" alt="Library on a phone, light theme" width="390"> <img src="docs/images/screenshot-mobile-dark.png" alt="Library on a phone, dark theme" width="390">

</details>

### New keyword (新增關鍵字)

You know whether the expression is valid before you finish typing it, and the `query_string` that will actually be sent is shown underneath. Sharing is 私人 (private), 群組 (group) or 公開 (public). Switch to 組合關鍵字 (combined keyword) to join existing keywords by number instead; the server previews the expanded result with the same rules it uses to save. Closing the dialog with unsaved input asks first.

<p align="center">
  <img src="docs/images/screenshot-editor-light.png" alt="New keyword dialog: expression, live check result, sharing scope and tags" width="100%">
</p>

### Keyword detail and combined keywords

`(#1|#2)!#3`: several ways of saying "bubble tea shop", minus sponsored posts and giveaways. The detail page starts with the expanded expression and the `query_string`, each with a copy button, followed by how the keyword is combined and its structure diagram. When a referenced keyword changes, this page changes with it. If the owner can no longer see one of the referenced keywords, the page is marked 停止更新 (no longer updated) and explains why; the theme, tags and sharing can still be edited.

Deleting a keyword also deletes every combination built on it, directly or indirectly. The confirmation lists all of them first, and says so up front when someone else's combination makes the deletion impossible.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-detail-dark.png">
    <img src="docs/images/screenshot-detail-light.png" alt="Detail page of a combined keyword: expanded expression, composition, structure diagram and query_string" width="100%">
  </picture>
</p>

Every edit to an expression is recorded; open an entry to see which terms were added or removed. Comments live on the same page.

<p align="center">
  <img src="docs/images/screenshot-history-light.png" alt="Detail page of a plain keyword: comments and the terms added in each revision" width="100%">
</p>

### Anatomy (語法解剖)

Open it from the navigation bar, or press 拆解與試寫 on any keyword. Pick a keyword you can read as the starting point on the left and edit the draft; the compiled `query_string` appears right under it, and the box below saves the draft as your own private keyword. The structure diagram then lists every group, term and exclusion as a node; select a node and the panel on the right explains which group it belongs to and which operator precedes it.

The diagram and the compiled output both come from the Rust API. The front end has no parser of its own and never guesses AND/OR precedence. While a new result is pending, or when the expression is invalid, the previous diagram is cleared. The same page offers precise/raw mode, a default phrase slop, an optional filter expression, a Chinese word-segmentation preview and JSON export. Saving never touches the original, and an unsaved draft is still there when you come back from another page.

- Select a node to see its group, direct exclusions, exclusions inside the group and phrase slop. The selection is mirrored in the path on the left and the explanation on the right with a 150–180 ms transition; with reduced motion enabled, the result appears immediately.
- The detail page shows the same diagram, and the editor can expand a structure preview before you save.
- Large expressions preview the first 80 nodes (24 in the editor). The full expression and compiled output remain readable and copyable.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-inspector-dark.png">
    <img src="docs/images/screenshot-inspector-light.png" alt="Anatomy: starting point, draft with its compiled output, save box, structure diagram and preview options" width="100%">
  </picture>
</p>

<details><summary>Anatomy on a phone</summary>

<img src="docs/images/screenshot-inspector-mobile.png" alt="Anatomy on a phone" width="390">

</details>

[Node interaction recording (WebM)](docs/images/feature-motion.webm) · [Anatomy design and verification](docs/visual-insights.md) · [Style and accessibility verification](docs/themed-motion-verification.md)

### Compare (語法比對)

Paste two long expressions and see at a glance where they differ.

<p align="center">
  <img src="docs/images/screenshot-compare-light.png" alt="Compare: two expressions side by side with their differences" width="100%">
</p>

### Syntax guide (語法說明)

A practice area at the top, and every example in the table can be tried with one click.

<p align="center">
  <img src="docs/images/screenshot-guide-light.png" alt="Syntax guide: practice area and syntax table" width="100%">
</p>

### Settings (設定)

Administrators manage groups, accounts, and how members register and get approved. Everyone can change their own display name and password.

<p align="center">
  <img src="docs/images/screenshot-settings-light.png" alt="Settings: groups, accounts, registration, profile and password" width="100%">
</p>

### Groups and sharing scopes (群組與分享範圍)

Every keyword has one of three sharing scopes:

- **私人 (private)**: only the owner can see it.
- **群組 (group)**: everyone who shares at least one group with the owner can see it.
- **公開 (public)**: every signed-in member can see it.

Administrators create, rename and delete groups and choose their members under 設定 → 群組 (Settings → Groups). Members see there which groups they belong to.

Choosing 群組 in the editor lists your groups and how many people will see the keyword. If you are not in any group yet, it warns you: until an administrator adds you to one, only you can see the keyword. The keyword page shows the same under 誰看得到 (Who can see this), including when combinations still carry the text of a keyword you made private, and the library can be filtered by sharing scope. Administrators get no exception: they cannot read other people's private keywords either.

<p align="center">
  <img src="docs/images/screenshot-groups-light.png" alt="Settings → Groups: each group with its members, and edit and delete buttons for administrators" width="100%">
</p>

### Connections & access (連線與存取)

Create personal API keys, review real API/MCP usage, manage access granted to external applications, and link GitHub or Google. Revoking or unlinking asks for confirmation first. Details are in [Account linking, API and MCP](#account-linking-api-and-mcp) below.

<p align="center">
  <img src="docs/images/access-01.png" alt="Connections and access: personal key list; once the secret is dismissed only metadata remains" width="100%">
</p>

### Sign-in

There is no default account. A blank installation first walks you through creating the initial administrator; this sign-in page comes after that.

<p align="center">
  <img src="docs/images/screenshot-login-light.png" alt="Sign-in page: an introduction to the vault on the left, username and password on the right" width="100%">
</p>


## From a topic volume to a new private draft

The three images below follow one keyword, **#1 「珍珠奶茶」 (bubble milk tea)**, on an isolated demo instance. All of them are captures of the real pages; the cover at the top is a separate brand illustration.

**1. Find a keyword by topic.** Open 語法庫 and select the 手搖飲 (hand-shaken drinks) topic volume on the left.
The list narrows to the three readable keywords in that topic. Find #1 「珍珠奶茶」 and press 拆解與試寫.

![Step 1: #1 珍珠奶茶 in the 手搖飲 volume, with the entry point to Anatomy](docs/images/workflow-01.png)

**2. Try a rewrite on the drafting desk.** The loaded original is `珍珠奶茶|波霸奶茶|黑糖珍珠|(珍珠 鮮奶 ~)`.
Change the draft to `(珍珠奶茶|波霸奶茶)&評價!(業配|廣告)`, then select the 「廣告」 (ads) node.
The right-hand panel shows that it sits inside an exclusion group, and the `query_string` produced by the Rust API is shown under the draft.
The capture is scrolled to the drafting area; 從 #1 載入 (loaded from #1) is still visible at the top right of the draft.

![Step 2: draft loaded from #1 and rewritten, with the 廣告 exclusion node selected](docs/images/workflow-02.png)

**3. Keep the new version.** Enter the name 「珍珠奶茶 · 去除廣告的口碑草稿」 and press 另存來源語法 (Save source expression as new).
私人語法已儲存 (private keyword saved) appears under the name with an 開啟新語法 (open the new keyword) link. The new keyword keeps the topic tags and is private;
the original #1 is unchanged. The capture is scrolled to the result. The capture script checks the copy through the API and then deletes this temporary record.

![Step 3: the same draft saved as a private keyword, with the success message and link](docs/images/workflow-03.png)

[Reproduction steps and verification results](docs/workflow-verification.md) · [Editable cover source](docs/images/src/cover.html)

## Features

- **Live syntax checking**: checked as you type, with the character position of any error. A valid expression shows its `query_string`, ready to copy.
- **Sharing scopes**: private, group or public. Administrators manage the groups, and the editor and keyword page show who can see each keyword. You can read, bookmark and comment on other people's keywords, but only the owner can edit them.
- **Combined keywords**: join existing keywords with something like `(#3|#5)!#8`. Each keyword is wrapped in its own parentheses when expanded, so the meaning does not drift, and a combination follows any change to the keywords it references. If a keyword is no longer shared with the owner of a combination, that combination keeps the text it had.
- **Anatomy**: break an expression into a structure diagram, experiment on a draft, then save it as a private keyword. Includes a Chinese word-segmentation preview and JSON export.
- **Revision history**: every edit is recorded, and each entry shows exactly which terms changed.
- **Compare**: paste two long expressions and see where they differ.
- **Tags, bookmarks, comments and search**, plus CSV import and export. Import first shows a preview without writing anything. If a single row is invalid, nothing is imported and each row's problem is listed.
- **Accounts and groups**: the first administrator is created with a setup token or the local CLI. There is no default account and no default password. Passwords are hashed with Argon2 and sessions use an HttpOnly cookie. Members are added by an administrator or apply on their own, depending on the registration setting.
- **API and MCP**: with a personal key or an OAuth grant, external tools can read the same keywords you can, over REST or MCP.
- **Light and dark themes**, usable on a phone. The interface is themed as a keyword archive: drawers, topic volumes and numbered index cards in warm ochre, ivory paper and ink. Noto Sans TC and Noto Serif TC are bundled, so no external CDN is needed.

## Quick start

```bash
git clone https://github.com/NatLee/keyword-vault.git && cd keyword-vault
export ACCESS_SETUP_TOKEN=$(openssl rand -hex 32)
docker compose up -d --build
```

Only nginx publishes port `8686`. It serves the front-end assets and forwards API, OAuth and MCP requests to the internal `keyword-vault` service. Data is kept in a SQLite volume.

```mermaid
flowchart LR
  Browser[Browser / API / MCP] -->|:8686| Nginx[nginx]
  Nginx --> Static[Front-end static files]
  Nginx --> API[Internal Rust API]
  API --> SQLite[(SQLite volume)]
```

The URL in the browser must match `ACCESS_PUBLIC_URL` exactly; the default is `http://127.0.0.1:8686`. For a production HTTPS domain, existing URL variables, proxy routes and upgrades, see the [nginx deployment notes](docs/nginx-deployment.md).

1. Open <http://127.0.0.1:8686>.
2. The first visit asks for the setup token above and creates the administrator account (password of at least 8 characters). Afterwards, remove `ACCESS_SETUP_TOKEN` and recreate the container.
3. Go to 設定 (Settings) to add accounts for other people, and create groups if you need them.
4. Go to 語法庫 (Library) and press 新增關鍵字 (New keyword), or use 匯入 (Import) to load a batch.

To see the app with data in it first, load the sample data into an **empty database** (4 accounts and 39 keywords, all fictional):

```bash
docker compose run --rm keyword-vault keyword-vault demo
```

The passwords are printed to the terminal; the administrator account is `demo`.

If someone forgets a password, an administrator can reset it in 設定. If even the administrator is locked out:

```bash
docker compose exec keyword-vault keyword-vault reset-password <username>
```

## First sign-in and creating the administrator

For a remote deployment, set a 32–512 character `ACCESS_SETUP_TOKEN` and enter the same token in the form. A direct connection from the same machine does not need the token; a request that passed through a reverse proxy does, even when the proxy runs on that machine. You can also run `keyword-vault bootstrap <username>` and supply the password on stdin to create the first administrator offline. Neither the token nor the password is ever printed.

On a blank installation, the home page, the sign-in page and every page that requires sign-in redirect to `/first-login`. Enter a username of 3–64 letters, digits or `. _ -`, an optional display name of up to 100 characters, and a password of 8–200 characters with its confirmation, then press 建立管理員 (Create administrator) to enter the workspace as the new administrator. If the two passwords differ, no request is sent.

This page exists only to create the first administrator. An installation that already has an account shows `/login` instead; other members are added by an administrator or apply on their own, depending on the registration setting. If another administrator finishes setup first, a stale page turns into the sign-in page. A legitimate same-site OAuth authorization flow resumes once the account has been created.

In Docker, keep `KV_PUBLIC_URL` and `ACCESS_PUBLIC_URL` on the same origin. The procedure and real-browser checks are in the [first sign-in verification log](docs/first-login-verification.md).

![First sign-in page](docs/images/first-login-1440-light.png)

## Member registration and approval

`/first-login` only creates the first administrator. Later members go from 註冊帳號 (Register) on the sign-in page to `/register`; registration is closed by default on a new installation. Under 設定 → 註冊與審核 (Settings → Registration & approval), an administrator chooses between closed, approval required, and open registration. Closing registration only stops new applications; those already submitted can still be processed.

Password registration includes a confirmation field. The username is 3–64 letters, digits or `. _ -`, the password is 8–200 characters (the same rule as every other account), and the display name is optional, up to 100 characters. Once Google or GitHub is configured, the registration page shows only the providers that are available. Registering through a provider creates an ordinary member and never merges with an existing account by e-mail address; the existing provider sign-in still only signs in accounts that are already linked.

Pending and rejected accounts cannot enter the workspace or use the API or MCP. Administrators filter applications by status, approve them, or reject them with a reason. The log underneath keeps the time and actor for each application, review and change to the registration setting. Disabling or enabling an existing account does not replace registration approval.

The [registration and approval verification log](docs/registration-verification.md) covers the test scope and real-browser screenshots.

Real Chrome captures: [registration page, desktop, light](docs/images/registration-register-desktop-light.png) · [administrator review, phone, dark](docs/images/registration-review-mobile-dark.png). All eight captures (desktop/phone, light/dark) are in the verification log. After building, run `python docs/verify-registration.py --binary /path/to/binary` to reproduce the whole flow; it needs Python Playwright and Google Chrome.

## Syntax

| Expression | Meaning | Resulting `query_string` |
|---|---|---|
| `a&b` | both must appear | `"a" AND "b"` |
| `a\|b` | either one appears | `"a" OR "b"` |
| `a!b` | a, but not b | `"a" NOT "b"` |
| `(a\|b)&c` | parentheses are evaluated first | `("a" OR "b") AND "c"` |
| `(a b ~)` | phrase with slop 20 (term positions, not characters) | `("a b"~20)` |
| `(a b ~5)` | phrase with a custom slop of 5 | `("a b"~5)` |
| `\&` `\|` `\!` `\~` `\(` `\)` | the literal character | |

Full-width `＆｜！（）` are treated as their half-width forms. Operators are emitted in the order written, with no precedence applied, so add parentheses whenever `&` and `|` are mixed.

The parser is a separate Rust crate, [es-keyword-query](crates/es-keyword-query), whose source lives in this repository.

## Unified workbench and Chinese analysis

`keyword-vault` is the main product. The same Cargo workspace maintains `es-keyword-query`, a library and CLI that works on its own and stays compatible with Rust 1.74. The compiler's public API and default output are unchanged. The [old repository](https://github.com/NatLee/es-keyword-query) now redirects here and is archived read-only as a historical entry point; its source and commit history are preserved.

Anatomy offers raw/precise mode, a default slop, a grouped filter, the final query string and JSON export. **另存來源語法** saves only what is in the editor. To store a filter as part of the expression, press 套用篩選至草稿 (Apply filter to draft) first. The preview slop and raw options never rewrite an existing keyword.

Traditional Chinese segmentation uses a pinned version of jieba with the large Traditional Chinese dictionary, supports normal/search modes, and accepts a custom dictionary deployed by the administrator. It is a local preview of how text splits into words, not an Elasticsearch analyzer: it never turns Chinese text into AND/OR automatically and does not change the existing substring search. Start with the [illustrated walkthrough](docs/compiler-workbench.md#實際操作圖解) for input, export and saving, then see the same page for the compatible API and segmentation settings.

Accounts from the old compiler can be migrated with an offline dry run followed by an explicit apply. **Do not overwrite the Vault database with the old database.** Fingerprints, ID mapping, conflicts and backups are covered in [account migration](docs/compiler-migration.md).

The image below was captured on a fresh, isolated temporary database with a custom dictionary, using a test administrator and synthetic expressions; no production account or customer data is involved. Implementation and verification notes are in [consolidation verification](docs/consolidation-verification.md), and the [capture script](docs/verify-consolidation.py) reproduces the desktop/phone, light/dark captures.

![Unified compiler workbench](docs/images/consolidation-workbench-desktop-light.png)

## CSV import

The first row holds the column names. `主題` (topic) and `關鍵字` (expression) are required; the column names and scope values are in Chinese:

```csv
主題,關鍵字,分享範圍,標籤
手搖飲,珍珠奶茶|(珍珠 鮮奶 ~),公開,飲料;熱門
咖啡,咖啡|拿鐵|(精品 咖啡 ~),群組,飲料
電動車,(電動車|電動機車)&補助!二手,私人,交通
```

`分享範圍` (sharing scope) is `私人` (private), `群組` (group) or `公開` (public), and defaults to private. `標籤` (tags) are separated with `;`, so a tag cannot contain one. The legacy tool's column `是否分享（是/否）` (shared, yes/no) is also accepted: 是 (yes) becomes 群組, because the old tool showed shared keywords to group mates, and 否 (no) becomes 私人. Export always writes `分享範圍` as 私人, 群組 or 公開, so an exported file can be imported again as is.

Choosing a file shows a preview before anything is written. It lists how many keywords will be created, the count for each sharing scope, the most common tags and the groups that will see 群組 rows. If you are not in any group, it warns that those rows will be visible only to you until an administrator adds you to one. Nothing is written until you confirm. If any row is invalid, the whole file is rejected and each row's problem is listed. The same preview is available to scripts as `POST /api/keywords/import?dry_run=true` ([API reference](docs/api.md)).

<p align="center">
  <img src="docs/images/screenshot-import-preview-light.png" alt="Import dialog: the preview lists the keywords to create per sharing scope, the tags and the groups, with the import button waiting for confirmation" width="100%">
</p>

## Configuration

Configuration is done with environment variables. Remote first-time setup needs `ACCESS_SETUP_TOKEN`, or you can create the administrator with the local CLI beforehand. With Docker Compose, put the variables in `.env` in the same folder.

| Variable | Default | Description |
|---|---|---|
| `KV_PORT` | `8686` | Port published by Docker Compose |
| `KV_PUBLIC_URL` | | Externally visible URL, for example `https://keywords.example.com`. With https the session cookie gets `Secure`; it is also used to decide whether a write request is same-origin |
| `KV_COOKIE_SECURE` | follows `KV_PUBLIC_URL` | `true` / `false`; forces whether the cookie gets `Secure` |
| `ACCESS_SETUP_TOKEN` | unset | Setup token of 32–512 characters; required to create the first administrator remotely, and can be removed afterwards |
| `ACCESS_TRUSTED_PROXIES` | `0`; Docker Compose `1` | How many trusted reverse proxies stand in front of the server; sign-in and rate limits use the client address those proxies report. Set `2` when another HTTPS proxy sits in front of the bundled nginx, otherwise all visitors share one limit |
| `KV_SEGMENTATION_DICT` | unset | Extra UTF-8 Chinese dictionary loaded at startup; format and limits are in the segmentation docs |
| `KV_DEFAULT_SLOP` | `20` | Distance used when `~` is not followed by a number |
| `KV_BIND` | `0.0.0.0:8686` | Address the server listens on |
| `KV_DATA_DIR` | `data` (`/app/data` in the image) | Folder holding the SQLite database |
| `KV_DATABASE_PATH` | `<KV_DATA_DIR>/keyword-vault.db` | Database file |
| `KV_STATIC_DIR` | `src/web/dist` (`/app/web` in the image) | Location of the front-end files |

Data lives in the `keyword-vault-data` volume. The recommended backup is to stop the service and copy the whole data directory;
for an online backup, use the SQLite backup API so that data still in the WAL is not missed.

## Account linking, API and MCP

Sign in with your existing username and password, then open **連線與存取** (Connections & access). The API and MCP use the same accounts, the same owner/public/group visibility and the same expression length limit. A private keyword does not become visible just because the caller is an administrator, and removing someone from a group or disabling an account takes effect on the next call.

The default URL is `http://127.0.0.1:8686`. Set `ACCESS_PUBLIC_URL` to the full origin the browser sees, including the port: it is used to build the issuer, resource and callback, and to decide what counts as same-origin. Use HTTPS in production, where cookies always get `Secure`. When developing with Vite, set `ACCESS_PUBLIC_URL=http://localhost:5173` on the back end; Vite forwards `/api`, `/oauth`, `/.well-known` and `/mcp` without rewriting the browser's Host.

GitHub uses `ACCESS_GITHUB_CLIENT_ID` / `ACCESS_GITHUB_CLIENT_SECRET` and Google uses `ACCESS_GOOGLE_CLIENT_ID` / `ACCESS_GOOGLE_CLIENT_SECRET`. Register these two callback URLs with the providers:

- `{origin}/oauth/callback/github`
- `{origin}/oauth/callback/google`

Provider sign-in only signs in accounts that are already linked: sign in with an existing account first, then link the provider under 連線與存取. It never creates an account and never merges by e-mail address. The sign-in page lists only configured providers; under 連線與存取 an unconfigured provider is shown disabled with an explanation. The last remaining sign-in method cannot be unlinked.

A personal key is created with a scope (`keywords:read` / `expressions:read`), an audience (`{origin}/api/v1` and/or `{origin}/mcp`) and an expiry. The secret is shown once; closing the panel removes it from the page, and it is never written to browser storage. Keys and OAuth grants are revoked on the same page. Only a cookie session can manage connections, applications and grants.

The available operations are `search_keywords`, `get_keyword`, `inspect_expression`, `compare_expressions`, `inspect_workbench` and `analyze_expression`. The compiler-compatible operations `compile_query`, `inspect_query` and `extract_terms` additionally require the `queries:read` scope. The API takes `POST /api/v1/{operation}` with JSON arguments and `Authorization: Bearer <key or access token>`; the fixed schema is at `/api/v1/openapi.json`, and caller-supplied destination URLs or identity headers are not accepted. MCP is served at `/mcp` over Streamable HTTP, protocol version **2026-07-28**, and works with the discovery and tool calls of a standard SDK. OAuth clients discover the server through metadata and use authorization code + PKCE S256 with an exactly matching resource/audience. The content of the consent screen is decided by the server and cannot be altered in the browser. Administrators register approved applications and callback URLs under 連線與存取. Public dynamic client registration is off by default; set `ACCESS_DYNAMIC_CLIENT_REGISTRATION=true` only when you need it.

Usage shows actual daily counts (UTC) over 7, 30 or 90 days, with outcome, channel and pending attempts. One real domain operation counts once, whether it came through the API or MCP; discovery, management actions and rejected credentials do not inflate the numbers. Detailed audit records are kept for 90 days and contain no key secrets, no tokens, and no operation arguments or results.

<p align="center">
  <img src="docs/images/access-02.png" alt="Usage and access log: date range, channel and outcome filters, daily counts and individual records" width="100%">
</p>

<p align="center">
  <img src="docs/images/access-03.png" alt="Application consent screen: application name, the site it returns to, requested permissions, target resource and request deadline" width="640">
</p>

These screens were captured locally with synthetic data and a test-only loopback provider (including Google OIDC signature verification). They do not mean anything has been registered with a real provider. Tests, screenshot sources and the items still to check at deployment are in the [access verification log](docs/access-verification.md).

## Development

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

The API reference is in [docs/api.md](docs/api.md).

## Verification and reproducing the screenshots

Every image in this README can be retaken with the scripts in `docs/`. Run them only against an isolated demo or temporary database: they create test data and then delete it. They need Python Playwright. `capture-ui.py` uses Playwright's bundled Chromium (or the executable named in `PLAYWRIGHT_CHROMIUM_PATH`); the others can use your local Google Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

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

`capture-ui.py` also verifies sign-in, search, bookmarking, creating a keyword, the syntax error message, phone navigation and sign-out. The three Connections & access images (`access-01` to `03`) need a build with `test-support` and a local mock provider; the steps are in the [access verification log](docs/access-verification.md).

- [Cabinet design and verification](docs/query-cabinet.md): category navigation, font sources and screen checks.
- [Anatomy design and verification](docs/visual-insights.md): the structure API and interaction flow.
- [Design and audit notes](docs/design-and-audit.md): test results and limitations.

## License

[MIT](LICENSE) © Nat Lee
