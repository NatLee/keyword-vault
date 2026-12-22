[English](syntax.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# 語法與 CSV 匯入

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

語法解析器是另一個獨立的 Rust crate，[es-keyword-query](../crates/es-keyword-query)，原始碼一起放在這個 repo 裡。

## 統一工作台與中文分析

`keyword-vault` 是主產品；同一個 Cargo workspace 維護可獨立使用、Rust 1.74 相容的 `es-keyword-query` 函式庫與 CLI。編譯器公用 API 和預設輸出保持不變。[舊 repo](https://github.com/NatLee/es-keyword-query) 已完成重新導向並封存為唯讀歷史入口；來源與提交歷史持續保留。

語法解剖提供 raw／precise、預設 slop、分組篩選器、最終 query string 和 JSON 匯出。**另存來源語法**只保存編輯區內容；要把篩選條件保存進語法，先明確按「套用篩選至草稿」。預覽 slop 與 raw 選項不會改寫既有關鍵字。

繁體中文斷詞使用固定版本 jieba 與繁體大詞典，支援 normal／search 和管理員部署的自訂詞典。它是本機字詞預覽，不等於 Elasticsearch analyzer；不會把中文自動拆成 AND／OR，也不改變原本的子字串搜尋。從[實際操作圖解](compiler-workbench.md#實際操作圖解)開始輸入、匯出與另存，再查閱同頁的相容 API 與中文斷詞設定。

舊編譯器帳號可用離線 dry-run 與明確 apply 移轉；**不要用舊資料庫覆蓋 Vault 資料庫**。指紋、ID 對照、衝突及備份流程見 [帳號移轉操作](compiler-migration.md)。

下圖為隔離的全新暫存資料庫與自訂詞典實拍，使用測試管理員及合成語法，沒有正式帳號或客戶資料。實作與驗證紀錄見 [整合驗證](consolidation-verification.md)；可用[擷取腳本](verify-consolidation.py)重現桌面／手機、淺色／深色操作截圖。

![統一編譯工作台](images/consolidation-workbench-desktop-light.png)

## CSV 匯入

第一列是欄位名稱，`主題` 和 `關鍵字` 一定要有：

```csv
主題,關鍵字,分享範圍,標籤
手搖飲,珍珠奶茶|(珍珠 鮮奶 ~),公開,飲料;熱門
咖啡,咖啡|拿鐵|(精品 咖啡 ~),群組,飲料
電動車,(電動車|電動機車)&補助!二手,私人,交通
```

`分享範圍` 是 `私人`、`群組` 或 `公開`，沒寫是私人；`標籤` 用 `;` 分開，所以標籤本身不能有分號。舊版平台的 `是否分享（是/否）` 欄位也認得：舊版的「是」只給同群組的人看，所以匯入成「群組」；「否」是「私人」。匯出一律用私人、群組、公開寫 `分享範圍`，匯出的檔案可以直接再匯入。

選好檔案後會先預覽，不寫入任何東西。預覽列出會新增幾個關鍵字、各分享範圍的數量、最常見的標籤，以及「群組」語法會給哪些群組看。如果你還不在任何群組裡，會提醒你：在管理員把你加進群組之前，這些語法只有你看得到。確認之後才真的匯入；有一列不對就整份不匯入，並列出每一列的問題。程式可以用 `POST /api/keywords/import?dry_run=true` 取得同樣的預覽（見 [API 文件](api.md)）。

<p align="center">
  <img src="images/screenshot-import-preview-light.png" alt="匯入對話框：預覽列出各分享範圍要新增的數量、標籤和群組，匯入按鈕等確認" width="100%">
</p>
