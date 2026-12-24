English | [繁體中文](syntax.zh_tw.md) · [Back to the README](../README.md)

# Syntax and CSV import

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

The parser is a separate Rust crate, [es-keyword-query](../crates/es-keyword-query), whose source lives in this repository.

## Unified workbench and Chinese analysis

`keyword-vault` is the main product. The same Cargo workspace maintains `es-keyword-query`, a library and CLI that works on its own and stays compatible with Rust 1.74. The compiler's public API and default output are unchanged. The [old repository](https://github.com/NatLee/es-keyword-query) now redirects here and is archived read-only as a historical entry point; its source and commit history are preserved.

Anatomy offers raw/precise mode, a default slop, a grouped filter, the final query string and JSON export. **另存來源語法** saves only what is in the editor. To store a filter as part of the expression, press 套用篩選至草稿 (Apply filter to draft) first. The preview slop and raw options never rewrite an existing keyword.

Traditional Chinese segmentation uses a pinned version of jieba with the large Traditional Chinese dictionary, supports normal/search modes, and accepts a custom dictionary deployed by the administrator. It is a local preview of how text splits into words, not an Elasticsearch analyzer: it never turns Chinese text into AND/OR automatically and does not change the existing substring search. Start with the [illustrated walkthrough](compiler-workbench.md#實際操作圖解) for input, export and saving, then see the same page for the compatible API and segmentation settings.

Accounts from the old compiler can be migrated with an offline dry run followed by an explicit apply. **Do not overwrite the Vault database with the old database.** Fingerprints, ID mapping, conflicts and backups are covered in [account migration](compiler-migration.md).

The image below was captured on a fresh, isolated temporary database with a custom dictionary, using a test administrator and synthetic expressions; no production account or customer data is involved. Implementation and verification notes are in [consolidation verification](consolidation-verification.md), and the [capture script](verify-consolidation.py) reproduces the desktop/phone, light/dark captures.

![Unified compiler workbench](images/consolidation-workbench-desktop-light.png)

## CSV import

The first row holds the column names. `主題` (topic) and `關鍵字` (expression) are required; the column names and scope values are in Chinese:

```csv
主題,關鍵字,分享範圍,標籤
手搖飲,珍珠奶茶|(珍珠 鮮奶 ~),公開,飲料;熱門
咖啡,咖啡|拿鐵|(精品 咖啡 ~),群組,飲料
電動車,(電動車|電動機車)&補助!二手,私人,交通
```

`分享範圍` (sharing scope) is `私人` (private), `群組` (group) or `公開` (public), and defaults to private. `標籤` (tags) are separated with `;`, so a tag cannot contain one. The legacy tool's column `是否分享（是/否）` (shared, yes/no) is also accepted: 是 (yes) becomes 群組, because the old tool showed shared keywords to group mates, and 否 (no) becomes 私人. Export always writes `分享範圍` as 私人, 群組 or 公開, so an exported file can be imported again as is.

Choosing a file shows a preview before anything is written. It lists how many keywords will be created, the count for each sharing scope, the most common tags and the groups that will see 群組 rows. If you are not in any group, it warns that those rows will be visible only to you until an administrator adds you to one. Nothing is written until you confirm. If any row is invalid, the whole file is rejected and each row's problem is listed. The same preview is available to scripts as `POST /api/keywords/import?dry_run=true` ([API reference](api.md)).

<p align="center">
  <img src="images/screenshot-import-preview-light.png" alt="Import dialog: the preview lists the keywords to create per sharing scope, the tags and the groups, with the import button waiting for confirmation" width="100%">
</p>
