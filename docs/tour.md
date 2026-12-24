English | [繁體中文](tour.zh_tw.md) · [Back to the README](../README.md)

# A tour of Keyword Vault

UI labels are kept as they appear on screen, with an English gloss the first time each one comes up.

The navigation bar has seven workspaces: 工作台 (Workbench), 語法庫 (Library), 語法解剖 (Anatomy), 語法比對 (Compare), 語法說明 (Syntax guide), 設定 (Settings) and 連線與存取 (Connections & access). Every screen below shows the built-in, fictional demo data. Where a dark version of an image exists, GitHub's dark theme switches to it automatically.

## Workbench (語法工作台)

The first page after sign-in. Search the library from the box at the top, or pick up one of the recent revisions. The four drawers beside them are 全部館藏 (the whole collection), 我的手稿 (my keywords), 組合索引 (combinations) and 書籤收藏 (bookmarks); the counts only include keywords you are allowed to read. Below are the topic volumes and a randomly drawn index card.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-overview-dark.png">
    <img src="images/screenshot-overview-light.png" alt="Workbench: search, recent revisions, collection drawers, topic volumes and a random card" width="100%">
  </picture>
</p>

## Library (語法庫)

One keyword, one index card. Search by topic or by any text inside the expression, then narrow down by scope (全部 all / 我的 mine / 別人分享的 shared with me / 收藏 bookmarked) and by topic volume (each tag is one volume), or switch to a compact list. 清除全部篩選 (Clear all filters) brings the whole collection back. Each card can be bookmarked on the spot, or sent to Anatomy with 拆解與試寫 (Take apart & try).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-keywords-dark.png">
    <img src="images/screenshot-keywords-light.png" alt="Library: search, scope and topic filters, index cards with highlighted syntax" width="100%">
  </picture>
</p>

<details><summary>The Library on a phone (light and dark)</summary>

<img src="images/screenshot-mobile-light.png" alt="Library on a phone, light theme" width="390"> <img src="images/screenshot-mobile-dark.png" alt="Library on a phone, dark theme" width="390">

</details>

## New keyword (新增關鍵字)

You know whether the expression is valid before you finish typing it, and the `query_string` that will actually be sent is shown underneath. Sharing is 私人 (private), 群組 (group) or 公開 (public). Switch to 組合關鍵字 (combined keyword) to join existing keywords by number instead; the server previews the expanded result with the same rules it uses to save. Closing the dialog with unsaved input asks first.

<p align="center">
  <img src="images/screenshot-editor-light.png" alt="New keyword dialog: expression, live check result, sharing scope and tags" width="100%">
</p>

## Keyword detail and combined keywords

`(#1|#2)!#3`: several ways of saying "bubble tea shop", minus sponsored posts and giveaways. The detail page starts with the expanded expression and the `query_string`, each with a copy button, followed by how the keyword is combined and its structure diagram. When a referenced keyword changes, this page changes with it. If the owner can no longer see one of the referenced keywords, the page is marked 停止更新 (no longer updated) and explains why; the theme, tags and sharing can still be edited.

Deleting a keyword also deletes every combination built on it, directly or indirectly. The confirmation lists all of them first, and says so up front when someone else's combination makes the deletion impossible.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-detail-dark.png">
    <img src="images/screenshot-detail-light.png" alt="Detail page of a combined keyword: expanded expression, composition, structure diagram and query_string" width="100%">
  </picture>
</p>

Every edit to an expression is recorded; open an entry to see which terms were added or removed. Comments live on the same page.

<p align="center">
  <img src="images/screenshot-history-light.png" alt="Detail page of a plain keyword: comments and the terms added in each revision" width="100%">
</p>

## Anatomy (語法解剖)

Open it from the navigation bar, or press 拆解與試寫 on any keyword. Pick a keyword you can read as the starting point on the left and edit the draft; the compiled `query_string` appears right under it, and the box below saves the draft as your own private keyword. The structure diagram then lists every group, term and exclusion as a node; select a node and the panel on the right explains which group it belongs to and which operator precedes it.

The diagram and the compiled output both come from the Rust API. The front end has no parser of its own and never guesses AND/OR precedence. While a new result is pending, or when the expression is invalid, the previous diagram is cleared. The same page offers precise/raw mode, a default phrase slop, an optional filter expression, a Chinese word-segmentation preview and JSON export. Saving never touches the original, and an unsaved draft is still there when you come back from another page.

- Select a node to see its group, direct exclusions, exclusions inside the group and phrase slop. The selection is mirrored in the path on the left and the explanation on the right with a 150–180 ms transition; with reduced motion enabled, the result appears immediately.
- The detail page shows the same diagram, and the editor can expand a structure preview before you save.
- Large expressions preview the first 80 nodes (24 in the editor). The full expression and compiled output remain readable and copyable.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-inspector-dark.png">
    <img src="images/screenshot-inspector-light.png" alt="Anatomy: starting point, draft with its compiled output, save box, structure diagram and preview options" width="100%">
  </picture>
</p>

<details><summary>Anatomy on a phone</summary>

<img src="images/screenshot-inspector-mobile.png" alt="Anatomy on a phone" width="390">

</details>

[Node interaction recording (WebM)](images/feature-motion.webm) · [Anatomy design and verification](visual-insights.md) · [Style and accessibility verification](themed-motion-verification.md)

## Compare (語法比對)

Paste two long expressions and see at a glance where they differ.

<p align="center">
  <img src="images/screenshot-compare-light.png" alt="Compare: two expressions side by side with their differences" width="100%">
</p>

## Syntax guide (語法說明)

A practice area at the top, and every example in the table can be tried with one click.

<p align="center">
  <img src="images/screenshot-guide-light.png" alt="Syntax guide: practice area and syntax table" width="100%">
</p>

## Settings (設定)

Administrators manage groups, accounts, and how members register and get approved. Everyone can change their own display name and password.

<p align="center">
  <img src="images/screenshot-settings-light.png" alt="Settings: groups, accounts, registration, profile and password" width="100%">
</p>

## Groups and sharing scopes (群組與分享範圍)

Every keyword has one of three sharing scopes:

- **私人 (private)**: only the owner can see it.
- **群組 (group)**: everyone who shares at least one group with the owner can see it.
- **公開 (public)**: every signed-in member can see it.

Administrators create, rename and delete groups and choose their members under 設定 → 群組 (Settings → Groups). Members see there which groups they belong to.

Choosing 群組 in the editor lists your groups and how many people will see the keyword. If you are not in any group yet, it warns you: until an administrator adds you to one, only you can see the keyword. The keyword page shows the same under 誰看得到 (Who can see this), including when combinations still carry the text of a keyword you made private, and the library can be filtered by sharing scope. Administrators get no exception: they cannot read other people's private keywords either.

<p align="center">
  <img src="images/screenshot-groups-light.png" alt="Settings → Groups: each group with its members, and edit and delete buttons for administrators" width="100%">
</p>

## Connections & access (連線與存取)

Create personal API keys, review real API/MCP usage, manage access granted to external applications, and link GitHub or Google. Revoking or unlinking asks for confirmation first. Details are in [Account linking, API and MCP](accounts.md#account-linking-api-and-mcp).

<p align="center">
  <img src="images/access-01.png" alt="Connections and access: personal key list; once the secret is dismissed only metadata remains" width="100%">
</p>

## Sign-in

There is no default account. A blank installation first walks you through creating the initial administrator; this sign-in page comes after that.

<p align="center">
  <img src="images/screenshot-login-light.png" alt="Sign-in page: an introduction to the vault on the left, username and password on the right" width="100%">
</p>

## From a topic volume to a new private draft

The three images below follow one keyword, **#1 「珍珠奶茶」 (bubble milk tea)**, on an isolated demo instance. All of them are captures of the real pages; the README cover is a separate brand illustration.

**1. Find a keyword by topic.** Open 語法庫 and select the 手搖飲 (hand-shaken drinks) topic volume on the left.
The list narrows to the three readable keywords in that topic. Find #1 「珍珠奶茶」 and press 拆解與試寫.

![Step 1: #1 珍珠奶茶 in the 手搖飲 volume, with the entry point to Anatomy](images/workflow-01.png)

**2. Try a rewrite on the drafting desk.** The loaded original is `珍珠奶茶|波霸奶茶|黑糖珍珠|(珍珠 鮮奶 ~)`.
Change the draft to `(珍珠奶茶|波霸奶茶)&評價!(業配|廣告)`, then select the 「廣告」 (ads) node.
The right-hand panel shows that it sits inside an exclusion group, and the `query_string` produced by the Rust API is shown under the draft.
The capture is scrolled to the drafting area; 從 #1 載入 (loaded from #1) is still visible at the top right of the draft.

![Step 2: draft loaded from #1 and rewritten, with the 廣告 exclusion node selected](images/workflow-02.png)

**3. Keep the new version.** Enter the name 「珍珠奶茶 · 去除廣告的口碑草稿」 and press 另存來源語法 (Save source expression as new).
私人語法已儲存 (private keyword saved) appears under the name with an 開啟新語法 (open the new keyword) link. The new keyword keeps the topic tags and is private;
the original #1 is unchanged. The capture is scrolled to the result. The capture script checks the copy through the API and then deletes this temporary record.

![Step 3: the same draft saved as a private keyword, with the success message and link](images/workflow-03.png)

[Reproduction steps and verification results](workflow-verification.md) · [Editable cover source](images/src/cover.html)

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
