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

Keyword Vault 是放這些語法的地方：寫的時候馬上檢查語法、看得到實際送給 Elasticsearch / OpenSearch 的 `query_string`；寫好可以分享給群組或所有人；常用的幾組可以用編號組成新的關鍵字，底下的改了，上面的跟著更新。

一份 Docker Compose 啟動 nginx 前端與內部 Rust API，資料存於 SQLite，不需要另外架搜尋引擎。

介面是繁體中文。`docs/` 底下連結的文件大多也以中文撰寫；英文版說明在 [README.md](README.md)。

**[快速開始 ↓](#快速開始)** · [功能導覽 ↓](#功能導覽) · [語法 ↓](#語法) · [API 與 MCP ↓](#帳號連結api-與-mcp)

## 功能導覽

導覽列有七個工作區：工作台、語法庫、語法解剖、語法比對、語法說明、設定、連線與存取。下面的畫面都來自內建的虛構 demo 資料；GitHub 設成深色時，有深色版本的圖會自動換過去。

### 語法工作台

登入後的第一頁。上面直接搜尋語法庫，下面接著看最近修訂；旁邊四個抽屜是全部館藏、我的手稿、組合索引和書籤收藏，數字只算你有權限讀的語法。再往下是主題分冊，以及隨手翻一張索引卡。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-overview-dark.png">
    <img src="docs/images/screenshot-overview-light.png" alt="語法工作台：搜尋、最近修訂、館藏抽屜、主題分冊與隨手翻閱" width="100%">
  </picture>
</p>

### 語法庫

一份語法一張索引卡。上面搜尋主題或語法裡的字，用範圍（全部／我的／別人分享的／收藏）和左側主題分冊（一個標籤就是一冊）篩選，也可以切成精簡清單；按「清除全部篩選」就回到完整館藏。每張卡都能直接收藏，或按「拆解與試寫」帶去語法解剖。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-keywords-dark.png">
    <img src="docs/images/screenshot-keywords-light.png" alt="語法庫：搜尋、範圍與主題分冊篩選，語法有上色的索引卡" width="100%">
  </picture>
</p>

<details><summary>手機上的語法庫（淺色與深色）</summary>

<img src="docs/images/screenshot-mobile-light.png" alt="手機版語法庫，淺色" width="390"> <img src="docs/images/screenshot-mobile-dark.png" alt="手機版語法庫，深色" width="390">

</details>

### 新增關鍵字

語法寫到一半就知道對不對，下面是實際會送出去的 `query_string`。分享範圍選私人、群組或公開；也可以切到「組合關鍵字」，用編號把現有的語法接起來，展開的結果由後端預覽，和存檔用同一套規則。有還沒儲存的內容時，關掉對話框之前會先問。

<p align="center">
  <img src="docs/images/screenshot-editor-light.png" alt="新增關鍵字的對話框：語法、即時檢查結果、分享範圍、標籤" width="100%">
</p>

### 關鍵字詳情與組合關鍵字

`(#1|#2)!#3`：手搖飲的幾種說法，扣掉業配和抽獎文。詳情頁最上面是展開後的語法和 `query_string`，都可以一鍵複製；接著是組合方式和結構圖。被引用的語法改了，這裡跟著更新。擁有者如果已經看不到其中一個被引用的關鍵字，頁面會標上「停止更新」並說明原因；主題、標籤和分享範圍還是可以改。

刪除關鍵字時，直接或間接用到它的組合會一起刪掉。確認視窗會先列出全部；如果用到它的是別人的組合、所以刪不了，也會先說。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-detail-dark.png">
    <img src="docs/images/screenshot-detail-light.png" alt="組合關鍵字的詳情頁：展開後的語法、組合方式、結構圖與 query_string" width="100%">
  </picture>
</p>

每次改語法都留下紀錄，點開就看到加了、拿掉了哪些字；留言在同一頁。

<p align="center">
  <img src="docs/images/screenshot-history-light.png" alt="一般關鍵字的詳情頁：留言，以及每次修改加了哪些字" width="100%">
</p>

### 語法解剖

從導覽列開啟，或在任何語法按「拆解與試寫」。左側選一份你讀得到的語法當起點，再改草稿；編譯出來的 `query_string` 就在草稿下面，再下面一格可以把草稿另存成自己的私人語法。接著的結構圖逐一列出群組、詞彙和排除節點；點一個節點，右邊說明它屬於哪個群組、前面接的是哪個運算子。

結構圖與編譯結果都來自 Rust API：前端不另寫解析器，也不推測 AND／OR 優先順序。等待新結果或語法有錯時，舊圖會清除。同一頁還有精確／raw 模式、預設片語 slop、選填的篩選語法、中文斷詞預覽和 JSON 匯出。另存不會改到原本那一份；沒存的草稿，去別的頁面再回來還在。

- 點選節點，查看所屬群組、直接排除、群組內排除與片語 slop；選取會連動左側路徑與右側說明，過渡約 150–180ms，系統設定為減少動態時直接顯示結果。
- 詳情頁也有同一份結構圖；編輯器可展開結構預覽後再儲存修改。
- 大型語法預覽前 80 個節點（編輯器 24 個）；完整語法與編譯結果仍可閱讀與複製。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-inspector-dark.png">
    <img src="docs/images/screenshot-inspector-light.png" alt="語法解剖：選起點、推敲草稿、預覽選項、編譯結果與語法結構" width="100%">
  </picture>
</p>

<details><summary>手機上的語法解剖</summary>

<img src="docs/images/screenshot-inspector-mobile.png" alt="手機語法解剖" width="390">

</details>

[節點操作錄影（WebM）](docs/images/feature-motion.webm) · [語法解剖設計與驗證](docs/visual-insights.md) · [樣式與無障礙驗證](docs/themed-motion-verification.md)

### 語法比對

兩段很長的語法貼進去，哪裡不一樣一眼看出來。

<p align="center">
  <img src="docs/images/screenshot-compare-light.png" alt="語法比對：左右兩段語法和它們的差異" width="100%">
</p>

### 語法說明

上面有練習區，表格裡的每個例子都可以按一下直接試。

<p align="center">
  <img src="docs/images/screenshot-guide-light.png" alt="語法說明：練習區和語法表" width="100%">
</p>

### 設定

管理員在這裡管理群組、帳號，以及成員註冊方式與審核。每個人都可以改自己的顯示名稱和密碼。

<p align="center">
  <img src="docs/images/screenshot-settings-light.png" alt="設定：群組、帳號、註冊與審核、個人資料、密碼" width="100%">
</p>

### 群組與分享範圍

每份語法都有三種分享範圍之一：

- **私人**：只有擁有者看得到。
- **群組**：和擁有者至少同在一個群組的人看得到。
- **公開**：所有登入的成員都看得到。

群組由管理員在「設定 → 群組」建立、改名、刪除和挑選成員；成員在同一處看得到自己在哪些群組。

在編輯器選「群組」時，會列出你所在的群組和實際看得到的人數；如果你還不在任何群組裡，會提醒你：在管理員把你加進群組之前，這份語法只有你看得到。關鍵字頁面的「誰看得到」顯示同樣的資訊，語法改成私人之後，如果還有組合帶著它的內容也會說明；語法庫也能依分享範圍篩選。管理員沒有例外，一樣看不到別人的私人語法。

<p align="center">
  <img src="docs/images/screenshot-groups-light.png" alt="設定的群組區塊：每個群組和它的成員，管理員可以編輯或刪除" width="100%">
</p>

### 連線與存取

建立個人 API 金鑰、查看 API／MCP 的實際用量、管理授權給外部應用的存取，並綁定 GitHub／Google。撤銷或解除之前都會先確認。細節見下面的[帳號連結、API 與 MCP](#帳號連結api-與-mcp)。

<p align="center">
  <img src="docs/images/access-01.png" alt="連線與存取：個人金鑰清單，原值關閉後只留下中繼資料" width="100%">
</p>

### 登入

沒有預設帳號。空白安裝會先帶你建立第一位管理員，之後才是這個登入頁。

<p align="center">
  <img src="docs/images/screenshot-login-light.png" alt="登入頁：左側介紹典藏室，右側輸入帳號密碼" width="100%">
</p>


## 從主題分冊，到一份新的私人草稿

以下三張圖在隔離的 demo 執行個體上操作同一筆 **#1「珍珠奶茶」**，都是實際頁面擷取；最上面的封面則是獨立的品牌插畫。

**1. 依主題找語法。** 開啟「語法庫」，點左側「手搖飲」主題分冊。
畫面收斂為這個主題的三筆可讀語法；找到 #1「珍珠奶茶」，按「拆解與試寫」。

![步驟一：手搖飲分冊中找到 #1 珍珠奶茶與拆解入口](docs/images/workflow-01.png)

**2. 在推敲桌試寫。** 載入的原稿是 `珍珠奶茶|波霸奶茶|黑糖珍珠|(珍珠 鮮奶 ~)`。
將草稿改為 `(珍珠奶茶|波霸奶茶)&評價!(業配|廣告)`，再選取「廣告」節點。
右側標明它位於排除群組內，草稿下方同步顯示 Rust API 實際產生的 `query_string`。
圖中捲到推敲工作區，草稿右上角仍可看到「從 #1 載入」。

![步驟二：從 #1 載入並改寫草稿，選取廣告的排除群組節點](docs/images/workflow-02.png)

**3. 把新版本留下。** 名稱填入「珍珠奶茶 · 去除廣告的口碑草稿」，按「另存來源語法」。
名稱下方出現「私人語法已儲存」及「開啟新語法」連結；新語法保留主題標籤、範圍為私人，
#1 原稿不變。下圖捲到儲存結果；擷取腳本會核對 API 中的副本，隨後刪除這筆臨時資料。

![步驟三：同一份試寫另存為私人語法，顯示成功及開啟連結](docs/images/workflow-03.png)

[重現步驟與驗證結果](docs/workflow-verification.md) · [可編輯的封面來源](docs/images/src/cover.html)

## 功能

- **語法即時檢查**：邊打邊檢查，錯在第幾個字元直接告訴你；正確時顯示轉出來的 `query_string`，可以一鍵複製。
- **分享範圍**：私人、群組、公開三種。群組由管理員管理，編輯器和關鍵字頁面會說清楚誰看得到。別人的關鍵字可以看、可以收藏、可以留言，但只有擁有者能改。
- **組合關鍵字**：用 `(#3|#5)!#8` 把現有的關鍵字接起來。每個關鍵字展開時自己包一層括號，意思不會跑掉；被引用的關鍵字改了語法，組合關鍵字會跟著更新；如果它已經不再分享給組合的擁有者，組合就停在原來的內容。
- **語法解剖**：把語法拆成結構圖，在草稿上試寫，再另存成私人語法；附中文斷詞預覽和 JSON 匯出。
- **修改紀錄**：每次改語法都留下紀錄，點開就看到改了哪幾個字。
- **語法比對**：兩段很長的語法貼進去，哪裡不一樣一眼看出來。
- **標籤、收藏、留言、搜尋**，以及 CSV 匯入和匯出。匯入前先預覽、不寫入；有一列不對就整批不匯入，並列出每一列的問題。
- **帳號和群組**：透過初始化權杖或本機 CLI 建立第一位管理員，沒有預設帳號，也沒有預設密碼。密碼用 Argon2 雜湊，登入是 HttpOnly cookie。成員可以由管理員新增，或依註冊設定自行申請。
- **API 與 MCP**：個人金鑰或 OAuth 授權後，外部工具可以用 REST 或 MCP 讀取同一批你讀得到的語法。
- **淺色和深色模式**，手機也能用。介面以「關鍵字典藏室」為主題：抽屜、主題分冊、帶編號的索引卡；暖赭色、象牙紙面與墨色。Noto Sans TC 與 Noto Serif TC 由套件自架，不需要外部 CDN。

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

瀏覽器網址須與 `ACCESS_PUBLIC_URL` 完全相同；預設使用 `http://127.0.0.1:8686`。正式 HTTPS 網域、既有 URL 變數、代理路由與升級方式見 [nginx 部署說明](docs/nginx-deployment.md)。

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

## 首次登入與建立管理員

遠端部署先設定 32–512 字元的 `ACCESS_SETUP_TOKEN`，在表單中輸入同一個權杖；從同一台機器直接連線可免權杖；經過反向代理的請求一律需要，代理就在同一台機器上也一樣。也可執行 `keyword-vault bootstrap <帳號>`，從 stdin 輸入密碼，離線建立第一位管理員。權杖和密碼不會印出。

第一次開啟空白安裝時，首頁、登入頁和需要登入的頁面都會自動導向 `/first-login`。輸入 3–64 個英文字母、數字或 `. _ -` 的帳號、選填的顯示名稱（最多 100 個字元），以及 8–200 個字元的密碼與確認密碼，按「建立管理員」後即以新管理員身份進入工作空間。密碼不一致時不會送出請求。

這個頁面只用來建立第一位管理員。有帳號的安裝會改顯示 `/login`；其他成員可由管理員新增，或依註冊設定自行申請。若另一位管理員已先完成設定，舊頁面會自動轉成登入。透過 OAuth 登入的合法本站授權流程會在建立帳號後接續進行。

Docker 對外網址請維持 `KV_PUBLIC_URL` 與 `ACCESS_PUBLIC_URL` 同源。操作與實際瀏覽器驗證見 [首次登入驗證紀錄](docs/first-login-verification.md)。

![首次登入頁](docs/images/first-login-1440-light.png)

## 成員註冊與審核

`/first-login` 只用來建立第一位管理員。後續成員可從登入頁的「註冊帳號」進入 `/register`；新安裝預設關閉註冊。管理員可在「設定 → 註冊與審核」選擇關閉、審核後開通，或開放立即註冊。關閉只停止新申請，仍可處理已送出的申請。

密碼註冊包含確認密碼；帳號為 3–64 個英數字或 `. _ -`，密碼為 8–200 個字元（和其他帳號同一條規則），顯示名稱選填、最多 100 個字元。設定 Google／GitHub 後，註冊頁只顯示可用的供應商。第三方註冊會建立一般成員，不會依電子郵件合併既有帳號；原有第三方「登入」入口仍只登入已綁定的帳號。

待審核或已拒絕的帳號無法進入工作區，也無法使用 API／MCP。管理員可依狀態篩選申請、核准或填寫原因後拒絕；下方處理紀錄保留申請、審核及註冊設定變更的時間與操作者。既有帳號的停用／啟用不會取代註冊審核。

[註冊與審核驗證紀錄](docs/registration-verification.md) 提供測試範圍與實際瀏覽器截圖。

實際 Chrome 畫面：[註冊頁・桌面淺色](docs/images/registration-register-desktop-light.png) · [管理員審核・手機深色](docs/images/registration-review-mobile-dark.png)。完整桌面／手機、淺色／深色共八張截圖見驗證紀錄。 可在建置後執行 `python docs/verify-registration.py --binary /path/to/binary` 重現完整流程；需安裝 Python Playwright 與 Google Chrome。

## 語法

| 寫法 | 意思 | 轉出來的 `query_string` |
|---|---|---|
| `a&b` | 兩個都要出現 | `"a" AND "b"` |
| `a\|b` | 出現其中一個 | `"a" OR "b"` |
| `a!b` | 有 a 但不能有 b | `"a" NOT "b"` |
| `(a\|b)&c` | 先算括號裡的 | `("a" OR "b") AND "c"` |
| `(a b ~)` | 片語 slop 為 20（詞位移，非字數） | `("a b"~20)` |
| `(a b ~5)` | 自訂片語 slop 為 5 | `("a b"~5)` |
| `\&` `\|` `\!` `\~` `\(` `\)` | 這個字本身 | |

全形的 `＆｜！（）` 會自動當成半形。運算子照寫的順序送出去，不會自動排優先順序，`&` 和 `|` 混用時請加括號。

語法解析器是另一個獨立的 Rust crate，[es-keyword-query](crates/es-keyword-query)，原始碼一起放在這個 repo 裡。

## 統一工作台與中文分析

`keyword-vault` 是主產品；同一個 Cargo workspace 維護可獨立使用、Rust 1.74 相容的 `es-keyword-query` 函式庫與 CLI。編譯器公用 API 和預設輸出保持不變。[舊 repo](https://github.com/NatLee/es-keyword-query) 已完成重新導向並封存為唯讀歷史入口；來源與提交歷史持續保留。

語法解剖提供 raw／precise、預設 slop、分組篩選器、最終 query string 和 JSON 匯出。**另存來源語法**只保存編輯區內容；要把篩選條件保存進語法，先明確按「套用篩選至草稿」。預覽 slop 與 raw 選項不會改寫既有關鍵字。

繁體中文斷詞使用固定版本 jieba 與繁體大詞典，支援 normal／search 和管理員部署的自訂詞典。它是本機字詞預覽，不等於 Elasticsearch analyzer；不會把中文自動拆成 AND／OR，也不改變原本的子字串搜尋。從[實際操作圖解](docs/compiler-workbench.md#實際操作圖解)開始輸入、匯出與另存，再查閱同頁的相容 API 與中文斷詞設定。

舊編譯器帳號可用離線 dry-run 與明確 apply 移轉；**不要用舊資料庫覆蓋 Vault 資料庫**。指紋、ID 對照、衝突及備份流程見 [帳號移轉操作](docs/compiler-migration.md)。

下圖為隔離的全新暫存資料庫與自訂詞典實拍，使用測試管理員及合成語法，沒有正式帳號或客戶資料。實作與驗證紀錄見 [整合驗證](docs/consolidation-verification.md)；可用[擷取腳本](docs/verify-consolidation.py)重現桌面／手機、淺色／深色操作截圖。

![統一編譯工作台](docs/images/consolidation-workbench-desktop-light.png)

## CSV 匯入

第一列是欄位名稱，`主題` 和 `關鍵字` 一定要有：

```csv
主題,關鍵字,分享範圍,標籤
手搖飲,珍珠奶茶|(珍珠 鮮奶 ~),公開,飲料;熱門
咖啡,咖啡|拿鐵|(精品 咖啡 ~),群組,飲料
電動車,(電動車|電動機車)&補助!二手,私人,交通
```

`分享範圍` 是 `私人`、`群組` 或 `公開`，沒寫是私人；`標籤` 用 `;` 分開，所以標籤本身不能有分號。舊版平台的 `是否分享（是/否）` 欄位也認得：舊版的「是」只給同群組的人看，所以匯入成「群組」；「否」是「私人」。匯出一律用私人、群組、公開寫 `分享範圍`，匯出的檔案可以直接再匯入。

選好檔案後會先預覽，不寫入任何東西。預覽列出會新增幾個關鍵字、各分享範圍的數量、最常見的標籤，以及「群組」語法會給哪些群組看。如果你還不在任何群組裡，會提醒你：在管理員把你加進群組之前，這些語法只有你看得到。確認之後才真的匯入；有一列不對就整份不匯入，並列出每一列的問題。程式可以用 `POST /api/keywords/import?dry_run=true` 取得同樣的預覽（見 [API 文件](docs/api.md)）。

<p align="center">
  <img src="docs/images/screenshot-import-preview-light.png" alt="匯入對話框：預覽列出各分享範圍要新增的數量、標籤和群組，匯入按鈕等確認" width="100%">
</p>

## 設定

設定使用環境變數；遠端首次初始化需要 `ACCESS_SETUP_TOKEN`，也可先用本機 CLI 建立管理員。用 docker compose 時寫在同一個資料夾的 `.env`。

| 變數 | 預設 | 說明 |
|---|---|---|
| `KV_PORT` | `8686` | docker compose 對外的 port |
| `KV_PUBLIC_URL` | | 外部看到的網址，例如 `https://keywords.example.com`。是 https 時登入 cookie 會加 `Secure`，也用來判斷寫入請求是不是同源 |
| `KV_COOKIE_SECURE` | 看 `KV_PUBLIC_URL` | `true` / `false`，強制指定 cookie 要不要加 `Secure` |
| `ACCESS_SETUP_TOKEN` | 未設定 | 32–512 字元的初始化權杖；遠端建立第一位管理員時必須提供，完成後可移除 |
| `ACCESS_TRUSTED_PROXIES` | `0`；docker compose 為 `1` | 伺服器前面有幾層可信任的反向代理；登入次數和流量限制用這些代理回報的對方位址。內建的 nginx 前面再放一層 HTTPS 代理時設 `2`，否則所有訪客會共用同一份限制 |
| `KV_SEGMENTATION_DICT` | 未設定 | 啟動時載入額外 UTF-8 中文詞典，格式與限制見斷詞文件 |
| `KV_DEFAULT_SLOP` | `20` | `~` 後面沒寫數字時用的距離 |
| `KV_BIND` | `0.0.0.0:8686` | 伺服器聽的位址 |
| `KV_DATA_DIR` | `data`（映像檔裡是 `/app/data`） | 放 SQLite 資料庫的資料夾 |
| `KV_DATABASE_PATH` | `<KV_DATA_DIR>/keyword-vault.db` | 資料庫檔案 |
| `KV_STATIC_DIR` | `src/web/dist`（映像檔裡是 `/app/web`） | 前端檔案的位置 |

資料在 `keyword-vault-data` volume。建議先停止服務再複製整個資料目錄；
若要在線上備份，使用 SQLite backup API，避免漏掉 WAL 中尚未合併的資料。

## 帳號連結、API 與 MCP

先用原本的帳號密碼登入，再到 **連線與存取**。API 和 MCP 沿用同一套帳號、擁有者／公開／群組的可見範圍與語法長度限制：私人語法不會因為呼叫的人是管理員就看得到；移出群組或停用帳號，下一次呼叫就生效。

預設網址是 `http://127.0.0.1:8686`。`ACCESS_PUBLIC_URL` 要設成瀏覽器看到的完整來源（含 port），它用來產生 issuer、resource、callback，也用來判斷同源；正式部署請用 HTTPS，此時 cookie 一律加 `Secure`。用 Vite 開發時，後端設 `ACCESS_PUBLIC_URL=http://localhost:5173`；Vite 會轉送 `/api`、`/oauth`、`/.well-known` 和 `/mcp`，不改寫瀏覽器的 Host。

GitHub 用 `ACCESS_GITHUB_CLIENT_ID`／`ACCESS_GITHUB_CLIENT_SECRET`，Google 用 `ACCESS_GOOGLE_CLIENT_ID`／`ACCESS_GOOGLE_CLIENT_SECRET`，並在供應商那邊登記這兩個回呼網址：

- `{origin}/oauth/callback/github`
- `{origin}/oauth/callback/google`

第三方登入只登入已綁定的帳號：先用既有帳號登入，在「連線與存取」綁定；不會自動建立帳號，也不會依電子郵件合併。登入頁只列出已設定的供應商；「連線與存取」裡沒設定的供應商會停用並說明原因。最後一種登入方式不能解除。

個人金鑰建立時要選範圍（`keywords:read`／`expressions:read`）、適用對象（`{origin}/api/v1` 和／或 `{origin}/mcp`）與期限。原值只顯示一次，關掉面板就從畫面移除，也不會寫進瀏覽器儲存空間。金鑰和 OAuth 授權都在同一頁撤銷。只有 cookie 工作階段可以管理連線、應用和授權。

可用的操作有 `search_keywords`、`get_keyword`、`inspect_expression`、`compare_expressions`、`inspect_workbench`、`analyze_expression`；編譯器相容操作 `compile_query`、`inspect_query`、`extract_terms` 需要另外勾選 `queries:read`。API 用 `POST /api/v1/{operation}`、JSON 參數和 `Authorization: Bearer <金鑰或 access token>`，固定的 schema 在 `/api/v1/openapi.json`；不接受呼叫端指定的目的網址或身分標頭。MCP 走 `/mcp` 的 Streamable HTTP，協定版本 **2026-07-28**，用一般 SDK 的探索與工具呼叫即可。OAuth 用戶端透過 metadata 探索，使用 authorization code + PKCE S256 與完全相符的 resource／audience，授權畫面的內容由伺服器決定、不能在瀏覽器改；管理員在「連線與存取」登記核可的應用與回呼網址。公開的動態註冊預設關閉，需要時才設 `ACCESS_DYNAMIC_CLIENT_REGISTRATION=true`。

用量顯示 7／30／90 天內每天（UTC）的實際次數、結果、通道與待完成的嘗試。一次真正的領域操作記一次，不分 API 或 MCP；探索、管理動作與被拒絕的憑證不會灌水。詳細稽核保留 90 天，事件內容不含金鑰原值、token，也不含操作的參數與結果。

<p align="center">
  <img src="docs/images/access-02.png" alt="用量與存取紀錄：日期範圍、通道與結果篩選，每日次數與逐筆紀錄" width="100%">
</p>

<p align="center">
  <img src="docs/images/access-03.png" alt="應用程式授權畫面：應用名稱、授權後前往的網站、請求權限、指定資源與申請期限" width="640">
</p>

以上是在本機用合成資料與測試專用的 loopback 供應商實際操作的畫面（含 Google OIDC 簽章驗證），不代表已向真實供應商完成登記。測試、截圖來源與部署時還要檢查的項目見 [存取驗證紀錄](docs/access-verification.md)。

## 開發

需要 Rust（stable）、Node 24、pnpm。

```bash
# 後端：http://127.0.0.1:8686
cargo run -p keyword-vault

# 前端：http://localhost:5173，/api 會轉給後端（後端換了 port 就設 KV_API_URL）
cd src/web && pnpm install && pnpm dev
```

```bash
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
python3 scripts/check-compiler.py
cargo run -p es-keyword-query --example build_atlas -- --check
cd src/web && pnpm test && pnpm build
python3 docs/audit-styles.py                      # 間距、字重、陰影、字級和對比的樣式規則
bash docs/smoke-test.sh http://127.0.0.1:8686   # 對一個空的執行個體跑一輪
```

樣式集中在 `src/web/src/index.css`（顏色、字級、圓角的 token 與共用元件）和 `src/web/src/styles/`（外框、典藏室、語法解剖、對話框、登入各一份）；連線與存取、註冊頁另有 `access.css` 和 `registration/registration.css`。間距一律是 4px 的倍數，字重只用 400／600，文字不小於 13px，顏色 token 在淺色和深色都符合 WCAG AA。

API 文件在 [docs/api.md](docs/api.md)。

## 驗證與畫面重現

README 的畫面都可以用 `docs/` 裡的腳本重拍。請只對隔離的 demo 或暫存資料庫執行：腳本會新增測試資料再刪掉。需要 Python Playwright；除了 `capture-ui.py` 用 Playwright 自帶的 Chromium（或以 `PLAYWRIGHT_CHROMIUM_PATH` 指定執行檔），其餘可設 `PLAYWRIGHT_CHANNEL=chrome` 使用本機的 Google Chrome。

```bash
python -m pip install playwright
python -m playwright install chromium

# 對一個已載入 demo 的執行個體（開發伺服器或正式建置都可以）
export KV_QA_URL=http://localhost:5173 KV_QA_PASSWORD='<demo password>'
python docs/capture-ui.py         # screenshot-*：工作台、語法庫、編輯器、詳情、比對、說明、設定、群組、匯入預覽、手機
python docs/capture-insights.py   # screenshot-inspector-*：語法解剖桌面淺色／深色與手機
python docs/capture-workflow.py   # workflow-01～03 與封面 cover.png
python docs/capture-motion.py     # feature-motion.webm，並檢查實際算出來的間距與字重

# 自己啟動暫存執行個體的腳本（先 cargo build、pnpm build）
python docs/capture-first-login.py   # first-login-*、consolidation-first-login-*、access-login-unconfigured
python docs/verify-registration.py   # registration-*：註冊與審核流程，共八張
python docs/verify-consolidation.py  # consolidation-workbench-*：統一工作台
```

`capture-ui.py` 會順便驗證登入、搜尋、收藏、新增、語法錯誤提示、手機導覽及登出。連線與存取的三張圖（`access-01`～`03`）需要帶 `test-support` 的建置與本機模擬供應商，步驟在 [存取驗證紀錄](docs/access-verification.md)。

- [典藏室設計與驗證](docs/query-cabinet.md)：分類導覽、字型來源與畫面驗證。
- [語法解剖設計與驗證](docs/visual-insights.md)：結構 API 與互動流程。
- [設計與稽核記錄](docs/design-and-audit.md)：測試結果與限制。

## 授權

[MIT](LICENSE) © Nat Lee
