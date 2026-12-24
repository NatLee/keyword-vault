[English](configuration.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 安裝與設定

## 快速開始

```bash
git clone https://github.com/NatLee/keyword-vault.git && cd keyword-vault
export ACCESS_SETUP_TOKEN=$(openssl rand -hex 32)
docker compose up -d --build
```

只有 nginx 發布 `8686`；前端資產由 nginx 提供，API、OAuth 與 MCP 轉送至內部 `keyword-vault`。資料保存在 SQLite volume。

```mermaid
flowchart LR
  Browser[瀏覽器 / API / MCP] -->|:8686| Nginx[nginx]
  Nginx --> Static[前端靜態檔案]
  Nginx --> API[內部 Rust API]
  API --> SQLite[(SQLite volume)]
```

瀏覽器網址須與 `ACCESS_PUBLIC_URL` 完全相同；預設使用 `http://127.0.0.1:8686`。正式 HTTPS 網域、既有 URL 變數、代理路由與升級方式見 [nginx 部署說明](nginx-deployment.md)。

1. 打開 <http://127.0.0.1:8686>。
2. 第一次會請你輸入上面的初始化權杖，建立管理員帳號（密碼至少 8 個字元）。完成後移除 `ACCESS_SETUP_TOKEN` 並重新建立容器。
3. 到「設定」新增其他人的帳號，需要的話建立群組。
4. 到「語法庫」按「新增關鍵字」，或用「匯入」一次放進一批。

想先看有資料的樣子，可以在**空的資料庫**裡放範例資料（4 個帳號、39 個關鍵字，內容都是虛構的）：

```bash
docker compose run --rm keyword-vault keyword-vault demo
```

密碼會印在畫面上；管理員帳號是 `demo`。

忘記密碼時，管理員可以在「設定」幫別人重設。連管理員都進不去的話：

```bash
docker compose exec keyword-vault keyword-vault reset-password <帳號>
```

## 設定

設定使用環境變數；遠端首次初始化需要 `ACCESS_SETUP_TOKEN`，也可先用本機 CLI 建立管理員。用 docker compose 時寫在同一個資料夾的 `.env`。

| 變數 | 預設 | 說明 |
|---|---|---|
| `KV_PORT` | `8686` | docker compose 對外的 port |
| `KV_PUBLIC_URL` | | 外部看到的網址，例如 `https://keywords.example.com`。是 https 時登入 cookie 會加 `Secure`，也用來判斷寫入請求是不是同源 |
| `KV_COOKIE_SECURE` | 看 `KV_PUBLIC_URL` | `true` / `false`，強制指定 cookie 要不要加 `Secure` |
| `ACCESS_SETUP_TOKEN` | 未設定 | 32–512 字元的初始化權杖；遠端建立第一位管理員時必須提供，完成後可移除 |
| `ACCESS_TRUSTED_PROXIES` | `0`；docker compose 為 `1` | 伺服器前面有幾層可信任的反向代理；登入次數和流量限制用這些代理回報的對方位址。內建的 nginx 前面再放一層 HTTPS 代理時設 `2`，否則所有訪客會共用同一份限制 |
| `KV_SEGMENTATION_DICT` | 未設定 | 啟動時載入額外 UTF-8 中文詞典，格式與限制見[語法編譯工作台](compiler-workbench.md) |
| `KV_DEFAULT_SLOP` | `20` | `~` 後面沒寫數字時用的距離 |
| `KV_BIND` | `0.0.0.0:8686` | 伺服器聽的位址 |
| `KV_DATA_DIR` | `data`（映像檔裡是 `/app/data`） | 放 SQLite 資料庫的資料夾 |
| `KV_DATABASE_PATH` | `<KV_DATA_DIR>/keyword-vault.db` | 資料庫檔案 |
| `KV_STATIC_DIR` | `src/web/dist`（映像檔裡是 `/app/web`） | 前端檔案的位置 |

資料在 `keyword-vault-data` volume。建議先停止服務再複製整個資料目錄；
若要在線上備份，使用 SQLite backup API，避免漏掉 WAL 中尚未合併的資料。
