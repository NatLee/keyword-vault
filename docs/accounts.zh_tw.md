[English](accounts.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 帳號、API 與 MCP

## 首次登入與建立管理員

遠端部署先設定 32–512 字元的 `ACCESS_SETUP_TOKEN`，在表單中輸入同一個權杖；從同一台機器直接連線可免權杖；經過反向代理的請求一律需要，代理就在同一台機器上也一樣。也可執行 `keyword-vault bootstrap <帳號>`，從 stdin 輸入密碼，離線建立第一位管理員。權杖和密碼不會印出。

第一次開啟空白安裝時，首頁、登入頁和需要登入的頁面都會自動導向 `/first-login`。輸入 3–64 個英文字母、數字或 `. _ -` 的帳號、選填的顯示名稱（最多 100 個字元），以及 8–200 個字元的密碼與確認密碼，按「建立管理員」後即以新管理員身份進入工作空間。密碼不一致時不會送出請求。

這個頁面只用來建立第一位管理員。有帳號的安裝會改顯示 `/login`；其他成員可由管理員新增，或依註冊設定自行申請。若另一位管理員已先完成設定，舊頁面會自動轉成登入。透過 OAuth 登入的合法本站授權流程會在建立帳號後接續進行。

Docker 對外網址請維持 `KV_PUBLIC_URL` 與 `ACCESS_PUBLIC_URL` 同源。操作與實際瀏覽器驗證見 [首次登入驗證紀錄](first-login-verification.md)。

![首次登入頁](images/first-login-1440-light.png)

## 成員註冊與審核

`/first-login` 只用來建立第一位管理員。後續成員可從登入頁的「註冊帳號」進入 `/register`；新安裝預設關閉註冊。管理員可在「設定 → 註冊與審核」選擇關閉、審核後開通，或開放立即註冊。關閉只停止新申請，仍可處理已送出的申請。

密碼註冊包含確認密碼；帳號為 3–64 個英數字或 `. _ -`，密碼為 8–200 個字元（和其他帳號同一條規則），顯示名稱選填、最多 100 個字元。設定 Google／GitHub 後，註冊頁只顯示可用的供應商。第三方註冊會建立一般成員，不會依電子郵件合併既有帳號；原有第三方「登入」入口仍只登入已綁定的帳號。

待審核或已拒絕的帳號無法進入工作區，也無法使用 API／MCP。管理員可依狀態篩選申請、核准或填寫原因後拒絕；下方處理紀錄保留申請、審核及註冊設定變更的時間與操作者。既有帳號的停用／啟用不會取代註冊審核。

[註冊與審核驗證紀錄](registration-verification.md) 提供測試範圍與實際瀏覽器截圖。

實際 Chrome 畫面：[註冊頁・桌面淺色](images/registration-register-desktop-light.png) · [管理員審核・手機深色](images/registration-review-mobile-dark.png)。完整桌面／手機、淺色／深色共八張截圖見驗證紀錄。 可在建置後執行 `python docs/verify-registration.py --binary /path/to/binary` 重現完整流程；需安裝 Python Playwright 與 Google Chrome。

## 帳號連結、API 與 MCP

先用原本的帳號密碼登入，再到 **連線與存取**。API 和 MCP 沿用同一套帳號、擁有者／公開／群組的可見範圍與語法長度限制：私人語法不會因為呼叫的人是管理員就看得到；移出群組或停用帳號，下一次呼叫就生效。

預設網址是 `http://127.0.0.1:8686`。`ACCESS_PUBLIC_URL` 要設成瀏覽器看到的完整來源（含 port），它用來產生 issuer、resource、callback，也用來判斷同源；正式部署請用 HTTPS，此時 cookie 一律加 `Secure`。用 Vite 開發時，後端設 `ACCESS_PUBLIC_URL=http://localhost:5173`；Vite 會轉送 `/api`、`/oauth`、`/.well-known` 和 `/mcp`，不改寫瀏覽器的 Host。

GitHub 用 `ACCESS_GITHUB_CLIENT_ID`／`ACCESS_GITHUB_CLIENT_SECRET`，Google 用 `ACCESS_GOOGLE_CLIENT_ID`／`ACCESS_GOOGLE_CLIENT_SECRET`，並在供應商那邊登記這兩個回呼網址：

- `{origin}/oauth/callback/github`
- `{origin}/oauth/callback/google`

第三方登入只登入已綁定的帳號：先用既有帳號登入，在「連線與存取」綁定；不會自動建立帳號，也不會依電子郵件合併。登入頁只列出已設定的供應商；「連線與存取」裡沒設定的供應商會停用並說明原因。最後一種登入方式不能解除。

登入失敗的上限是每 5 分鐘、同一個來源位址對同一個帳號 5 次，同一個來源位址總共 30 次。前面有反向代理時要設 `ACCESS_TRUSTED_PROXIES`，才分得出不同的訪客（見[設定](configuration.zh_tw.md#設定)）。

個人金鑰建立時要選範圍（`keywords:read`／`expressions:read`）、適用對象（`{origin}/api/v1` 和／或 `{origin}/mcp`）與期限。原值只顯示一次，關掉面板就從畫面移除，也不會寫進瀏覽器儲存空間。金鑰和 OAuth 授權都在同一頁撤銷。只有 cookie 工作階段可以管理連線、應用和授權。

可用的操作有 `search_keywords`、`get_keyword`、`inspect_expression`、`compare_expressions`、`inspect_workbench`、`analyze_expression`；編譯器相容操作 `compile_query`、`inspect_query`、`extract_terms` 需要另外勾選 `queries:read`。API 用 `POST /api/v1/{operation}`、JSON 參數和 `Authorization: Bearer <金鑰或 access token>`，固定的 schema 在 `/api/v1/openapi.json`；不接受呼叫端指定的目的網址或身分標頭。MCP 走 `/mcp` 的 Streamable HTTP，協定版本 **2026-07-28**，用一般 SDK 的探索與工具呼叫即可。OAuth 用戶端透過 metadata 探索，使用 authorization code + PKCE S256 與完全相符的 resource／audience，授權畫面的內容由伺服器決定、不能在瀏覽器改；管理員在「連線與存取」登記核可的應用與回呼網址；刪除應用時，給過它的授權會一起移除。公開的動態註冊預設關閉，需要時才設 `ACCESS_DYNAMIC_CLIENT_REGISTRATION=true`。

用量顯示 7／30／90 天內每天（UTC）的實際次數、結果、通道與待完成的嘗試。一次真正的領域操作記一次，不分 API 或 MCP；探索、管理動作與被拒絕的憑證不會灌水。詳細稽核保留 90 天，事件內容不含金鑰原值、token，也不含操作的參數與結果。

<p align="center">
  <img src="images/access-02.png" alt="用量與存取紀錄：日期範圍、通道與結果篩選，每日次數與逐筆紀錄" width="100%">
</p>

<p align="center">
  <img src="images/access-03.png" alt="應用程式授權畫面：應用名稱、授權後前往的網站、請求權限、指定資源與申請期限" width="640">
</p>

以上是在本機用合成資料與測試專用的 loopback 供應商實際操作的畫面（含 Google OIDC 簽章驗證），不代表已向真實供應商完成登記。測試、截圖來源與部署時還要檢查的項目見 [存取驗證紀錄](access-verification.md)。
