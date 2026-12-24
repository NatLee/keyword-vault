[English](development.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 開發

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

API 文件在 [docs/api.md](api.md)。

## 驗證與畫面重現

README 和這些文件的原尺寸畫面都可以用 `docs/` 裡的腳本重拍。請只對隔離的 demo 或暫存資料庫執行：腳本會新增測試資料再刪掉。需要 Python Playwright；除了 `capture-ui.py` 用 Playwright 自帶的 Chromium（或以 `PLAYWRIGHT_CHROMIUM_PATH` 指定執行檔），其餘可設 `PLAYWRIGHT_CHANNEL=chrome` 使用本機的 Google Chrome。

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

`capture-ui.py` 會順便驗證登入、搜尋、收藏、新增、語法錯誤提示、手機導覽及登出。連線與存取的三張圖（`access-01`～`03`）需要帶 `test-support` 的建置與本機模擬供應商，步驟在 [存取驗證紀錄](access-verification.md)。

- [典藏室設計與驗證](query-cabinet.md)：分類導覽、字型來源與畫面驗證。
- [語法解剖設計與驗證](visual-insights.md)：結構 API 與互動流程。
- [設計與稽核記錄](design-and-audit.md)：測試結果與限制。
