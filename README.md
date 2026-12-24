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

**Keyword Vault is a shared library for those expressions.** It checks the syntax as you type and shows the exact `query_string` that Elasticsearch or OpenSearch will receive:

| You write | The search engine gets |
|---|---|
| `(茶\|咖啡)&評價!業配` | `("茶" OR "咖啡") AND "評價" NOT "業配"` |

That reads: tea or coffee, with "review", without "sponsored".

You host it yourself with one Docker Compose file. Data is stored in SQLite, so there is no search engine to run. The interface is in Traditional Chinese.

## What it does

| Feature | What you get |
|---|---|
| **Check while typing** | The exact position of a mistake, or a `query_string` ready to copy |
| **Share on purpose** | Private, group or public, and every keyword says who can see it |
| **Combine keywords** | Build `(#3\|#5)!#8` out of existing keywords; when one changes, the combination follows |
| **Take an expression apart** | A structure diagram of every group, term and exclusion, plus a draft to experiment on |
| **See what changed** | Revision history term by term, and a side-by-side compare for two long expressions |
| **Find it again** | Topics, tags, bookmarks, comments and search; CSV import with a preview, and export |
| **Preview Chinese word segmentation** | See how a phrase splits before you rely on it |
| **Connect other tools** | Personal API keys, OAuth and MCP, limited to what you can read yourself |

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-overview-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/overview-dark.webp"><img src="docs/images/gallery/overview-light.webp" alt="Workbench: search, recent revisions, collection drawers and topic volumes" width="100%"></picture></a>
      <br><b>Workbench</b><br>Search, recent revisions and the collection at a glance
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-keywords-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/keywords-dark.webp"><img src="docs/images/gallery/keywords-light.webp" alt="Library: search, scope and topic filters, index cards with highlighted syntax" width="100%"></picture></a>
      <br><b>Library</b><br>One keyword, one index card
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-detail-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/detail-dark.webp"><img src="docs/images/gallery/detail-light.webp" alt="Detail page of a combined keyword: expression, query_string, composition and structure diagram" width="100%"></picture></a>
      <br><b>Keyword detail</b><br>What a combined keyword is really made of
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-inspector-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/inspector-dark.webp"><img src="docs/images/gallery/inspector-light.webp" alt="Anatomy: starting point, draft, compiled output and structure diagram" width="100%"></picture></a>
      <br><b>Anatomy</b><br>Take it apart and try a rewrite, the original stays as it is
    </td>
  </tr>
</table>

All keywords and people are fictional demo data. Click a picture for the full screen; the other workspaces are in the [feature tour](docs/tour.md).

## Quick start

```bash
git clone https://github.com/NatLee/keyword-vault.git && cd keyword-vault
export ACCESS_SETUP_TOKEN=$(openssl rand -hex 32)
echo "$ACCESS_SETUP_TOKEN"
docker compose up -d --build
```

Open <http://127.0.0.1:8686> and create the administrator account with the setup token you just printed. There is no default account or password.

To look around with data in it first, load the sample data into an **empty** database instead. The passwords are printed to the terminal, and the administrator is `demo`:

```bash
docker compose run --rm keyword-vault keyword-vault demo
```

Next: [removing the setup token, adding people, resetting a password](docs/configuration.md#quick-start), or [importing a CSV](docs/syntax.md#csv-import).

## Documentation

| Document | What's in it |
|---|---|
| [Feature tour](docs/tour.md) | Every workspace, sharing scopes, and a rewrite from start to finish |
| [Syntax and CSV import](docs/syntax.md) | All operators, Chinese analysis, the CSV format |
| [Setup and configuration](docs/configuration.md) | First run, environment variables, backup |
| [Accounts, API and MCP](docs/accounts.md) | The first administrator, registration, provider sign-in, keys and scopes |
| [Development](docs/development.md) | Running it locally, checks, reproducing the screenshots |
| [Compiler workbench](docs/compiler-workbench.md) | Illustrated walkthrough of drafts, filters and segmentation (in Chinese) |
| [nginx deployment](docs/nginx-deployment.md) | HTTPS domain, proxy routes, upgrades (in Chinese) |
| [API reference](docs/api.md) | Every endpoint (in Chinese) |
| [Changelog](CHANGELOG.md) | What changed between versions |

The parser is a Rust crate you can use on its own: [es-keyword-query](crates/es-keyword-query).

## License

[MIT](LICENSE) © Nat Lee
