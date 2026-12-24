[English](README.md) | 繁體中文

![Keyword Vault — Good queries. Worth keeping.](docs/images/cover.png)

# Keyword Vault

<p align="center">
  <a href="https://github.com/NatLee/keyword-vault/actions/workflows/ci.yml"><img src="https://github.com/NatLee/keyword-vault/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/backend-Rust%20%2B%20axum-b7410e" alt="Rust + axum">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-4f46e5" alt="React + Tailwind">
  <img src="https://img.shields.io/badge/docker-nginx%20%2B%20API-2496ed" alt="Docker">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT">
</p>

做輿情分析、社群聆聽的團隊，每個人手上都有一堆搜尋用的關鍵字語法：`(珍珠奶茶|(珍珠 鮮奶 ~))&手搖!廣告` 這種。它們通常散在各自的試算表和聊天紀錄裡，同一個主題每個人各寫一份，改了也沒人知道。

**Keyword Vault 是團隊共用的關鍵字語法庫。** 寫的時候馬上檢查語法，也看得到 Elasticsearch／OpenSearch 實際會收到的 `query_string`：

| 你寫的 | 搜尋引擎收到的 |
|---|---|
| `(茶\|咖啡)&評價!業配` | `("茶" OR "咖啡") AND "評價" NOT "業配"` |

用一份 Docker Compose 就能自己架設，資料存在 SQLite，不需要另外架搜尋引擎。

## 它能做什麼

| 功能 | 做什麼 |
|---|---|
| **邊打邊檢查** | 直接告訴你錯在第幾個字元；寫對了就能複製 `query_string` |
| **清楚地分享** | 私人、群組或公開，每個關鍵字都會說明誰看得到 |
| **組合關鍵字** | 用 `(#3\|#5)!#8` 把現有的關鍵字接起來，底下的改了，上面的跟著更新 |
| **把語法拆開來看** | 每個群組、詞和排除條件都畫成結構圖，還能在草稿上試寫 |
| **看得到改了什麼** | 修改紀錄細到每個詞，兩段很長的語法也能並排比對 |
| **找得回來** | 主題、標籤、收藏、留言和搜尋；CSV 匯入前先預覽，也能匯出 |
| **預覽中文斷詞** | 先看一句話會怎麼切，再決定怎麼寫 |
| **接上其他工具** | 個人 API 金鑰、OAuth 和 MCP，範圍只到你自己讀得到的語法 |

## 畫面

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-overview-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/overview-dark.webp"><img src="docs/images/gallery/overview-light.webp" alt="語法工作台：搜尋、最近修訂、館藏抽屜與主題分冊" width="100%"></picture></a>
      <br><b>語法工作台</b><br>搜尋、最近修訂和館藏總覽
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-keywords-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/keywords-dark.webp"><img src="docs/images/gallery/keywords-light.webp" alt="語法庫：搜尋、範圍與主題篩選、標示語法的索引卡" width="100%"></picture></a>
      <br><b>語法庫</b><br>一份語法，一張索引卡
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-detail-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/detail-dark.webp"><img src="docs/images/gallery/detail-light.webp" alt="組合關鍵字的詳情頁：語法、query_string、組合方式與結構圖" width="100%"></picture></a>
      <br><b>關鍵字詳情</b><br>看清楚組合關鍵字裡面有什麼
    </td>
    <td width="50%" valign="top">
      <a href="docs/images/screenshot-inspector-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery/inspector-dark.webp"><img src="docs/images/gallery/inspector-light.webp" alt="語法解剖：起點、草稿、編譯結果與結構圖" width="100%"></picture></a>
      <br><b>語法解剖</b><br>拆開來試寫，原稿不會變
    </td>
  </tr>
</table>

關鍵字和人物都是虛構的 demo 資料，點圖片可以看完整畫面。其他工作區見[功能導覽](docs/tour.zh_tw.md)。

## 快速開始

```bash
git clone https://github.com/NatLee/keyword-vault.git && cd keyword-vault
export ACCESS_SETUP_TOKEN=$(openssl rand -hex 32)
echo "$ACCESS_SETUP_TOKEN"
docker compose up -d --build
```

打開 <http://127.0.0.1:8686>，輸入剛才印出來的初始化權杖，建立管理員帳號。系統沒有預設帳號或密碼。

想先看有資料的樣子，可以改在**空的**資料庫載入範例資料。密碼會印在畫面上，管理員帳號是 `demo`：

```bash
docker compose run --rm keyword-vault keyword-vault demo
```

接下來：[移除初始化權杖、新增成員、重設密碼](docs/configuration.zh_tw.md#快速開始)，或[匯入 CSV](docs/syntax.zh_tw.md#csv-匯入)。

## 文件

| 文件 | 內容 |
|---|---|
| [功能導覽](docs/tour.zh_tw.md) | 每個工作區、分享範圍，以及一次完整的改寫過程 |
| [語法與 CSV 匯入](docs/syntax.zh_tw.md) | 所有運算子、中文分析、CSV 格式 |
| [安裝與設定](docs/configuration.zh_tw.md) | 第一次啟動、環境變數、備份 |
| [帳號、API 與 MCP](docs/accounts.zh_tw.md) | 第一位管理員、註冊、外部登入、金鑰與權限範圍 |
| [開發](docs/development.zh_tw.md) | 本機執行、檢查指令、重現截圖 |
| [語法編譯工作台](docs/compiler-workbench.md) | 草稿、篩選和斷詞的圖解操作 |
| [nginx 部署](docs/nginx-deployment.md) | HTTPS 網域、代理路由、升級方式 |
| [API](docs/api.md) | 所有端點 |
| [變更紀錄](CHANGELOG.md) | 各版本改了什麼 |

解析器是可以單獨使用的 Rust 套件：[es-keyword-query](crates/es-keyword-query)。

## 授權

[MIT](LICENSE) © Nat Lee
