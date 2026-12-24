English | [繁體中文](configuration.zh_tw.md) · [Back to the README](../README.md)

# Setup and configuration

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

The URL in the browser must match `ACCESS_PUBLIC_URL` exactly; the default is `http://127.0.0.1:8686`. For a production HTTPS domain, existing URL variables, proxy routes and upgrades, see the [nginx deployment notes](nginx-deployment.md).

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

## Configuration

Configuration is done with environment variables. Remote first-time setup needs `ACCESS_SETUP_TOKEN`, or you can create the administrator with the local CLI beforehand. With Docker Compose, put the variables in `.env` in the same folder.

| Variable | Default | Description |
|---|---|---|
| `KV_PORT` | `8686` | Port published by Docker Compose |
| `KV_PUBLIC_URL` | | Externally visible URL, for example `https://keywords.example.com`. With https the session cookie gets `Secure`; it is also used to decide whether a write request is same-origin |
| `KV_COOKIE_SECURE` | follows `KV_PUBLIC_URL` | `true` / `false`; forces whether the cookie gets `Secure` |
| `ACCESS_SETUP_TOKEN` | unset | Setup token of 32–512 characters; required to create the first administrator remotely, and can be removed afterwards |
| `ACCESS_TRUSTED_PROXIES` | `0`; Docker Compose `1` | How many trusted reverse proxies stand in front of the server; sign-in and rate limits use the client address those proxies report. Set `2` when another HTTPS proxy sits in front of the bundled nginx, otherwise all visitors share one limit |
| `KV_SEGMENTATION_DICT` | unset | Extra UTF-8 Chinese dictionary loaded at startup; format and limits are in the [compiler workbench guide](compiler-workbench.md) |
| `KV_DEFAULT_SLOP` | `20` | Distance used when `~` is not followed by a number |
| `KV_BIND` | `0.0.0.0:8686` | Address the server listens on |
| `KV_DATA_DIR` | `data` (`/app/data` in the image) | Folder holding the SQLite database |
| `KV_DATABASE_PATH` | `<KV_DATA_DIR>/keyword-vault.db` | Database file |
| `KV_STATIC_DIR` | `src/web/dist` (`/app/web` in the image) | Location of the front-end files |

Data lives in the `keyword-vault-data` volume. The recommended backup is to stop the service and copy the whole data directory;
for an online backup, use the SQLite backup API so that data still in the WAL is not missed.
