[English](tour.md) | 繁體中文 · [回到 README](../README.zh_tw.md)

# Keyword Vault 功能導覽

導覽列有七個工作區：工作台、語法庫、語法解剖、語法比對、語法說明、設定、連線與存取。下面的畫面都來自內建的虛構 demo 資料；GitHub 設成深色時，有深色版本的圖會自動換過去。

## 語法工作台

登入後的第一頁。上面直接搜尋語法庫，下面接著看最近修訂；旁邊四個抽屜是全部館藏、我的手稿、組合索引和書籤收藏，數字只算你有權限讀的語法。再往下是主題分冊，以及隨手翻一張索引卡。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-overview-dark.png">
    <img src="images/screenshot-overview-light.png" alt="語法工作台：搜尋、最近修訂、館藏抽屜、主題分冊與隨手翻閱" width="100%">
  </picture>
</p>

## 語法庫

一份語法一張索引卡。上面搜尋主題或語法裡的字，用範圍（全部／我的／別人分享的／收藏）和左側主題分冊（一個標籤就是一冊）篩選，也可以切成精簡清單；按「清除全部篩選」就回到完整館藏。每張卡都能直接收藏，或按「拆解與試寫」帶去語法解剖。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-keywords-dark.png">
    <img src="images/screenshot-keywords-light.png" alt="語法庫：搜尋、範圍與主題分冊篩選，語法有上色的索引卡" width="100%">
  </picture>
</p>

<details><summary>手機上的語法庫（淺色與深色）</summary>

<img src="images/screenshot-mobile-light.png" alt="手機版語法庫，淺色" width="390"> <img src="images/screenshot-mobile-dark.png" alt="手機版語法庫，深色" width="390">

</details>

## 新增關鍵字

語法寫到一半就知道對不對，下面是實際會送出去的 `query_string`。分享範圍選私人、群組或公開；也可以切到「組合關鍵字」，用編號把現有的語法接起來，展開的結果由後端預覽，和存檔用同一套規則。有還沒儲存的內容時，關掉對話框之前會先問。

<p align="center">
  <img src="images/screenshot-editor-light.png" alt="新增關鍵字的對話框：語法、即時檢查結果、分享範圍、標籤" width="100%">
</p>

## 關鍵字詳情與組合關鍵字

`(#1|#2)!#3`：手搖飲的幾種說法，扣掉業配和抽獎文。詳情頁最上面是展開後的語法和 `query_string`，都可以一鍵複製；接著是組合方式和結構圖。被引用的語法改了，這裡跟著更新。擁有者如果已經看不到其中一個被引用的關鍵字，頁面會標上「停止更新」並說明原因；主題、標籤和分享範圍還是可以改。

刪除關鍵字時，直接或間接用到它的組合會一起刪掉。確認視窗會先列出全部；如果用到它的是別人的組合、所以刪不了，也會先說。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-detail-dark.png">
    <img src="images/screenshot-detail-light.png" alt="組合關鍵字的詳情頁：展開後的語法、組合方式、結構圖與 query_string" width="100%">
  </picture>
</p>

每次改語法都留下紀錄，點開就看到加了、拿掉了哪些字；留言在同一頁。

<p align="center">
  <img src="images/screenshot-history-light.png" alt="一般關鍵字的詳情頁：留言，以及每次修改加了哪些字" width="100%">
</p>

## 語法解剖

從導覽列開啟，或在任何語法按「拆解與試寫」。左側選一份你讀得到的語法當起點，再改草稿；編譯出來的 `query_string` 就在草稿下面，再下面一格可以把草稿另存成自己的私人語法。接著的結構圖逐一列出群組、詞彙和排除節點；點一個節點，右邊說明它屬於哪個群組、前面接的是哪個運算子。

結構圖與編譯結果都來自 Rust API：前端不另寫解析器，也不推測 AND／OR 優先順序。等待新結果或語法有錯時，舊圖會清除。同一頁還有精確／raw 模式、預設片語 slop、選填的篩選語法、中文斷詞預覽和 JSON 匯出。另存不會改到原本那一份；沒存的草稿，去別的頁面再回來還在。

- 點選節點，查看所屬群組、直接排除、群組內排除與片語 slop；選取會連動左側路徑與右側說明，過渡約 150–180ms，系統設定為減少動態時直接顯示結果。
- 詳情頁也有同一份結構圖；編輯器可展開結構預覽後再儲存修改。
- 大型語法預覽前 80 個節點（編輯器 24 個）；完整語法與編譯結果仍可閱讀與複製。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/screenshot-inspector-dark.png">
    <img src="images/screenshot-inspector-light.png" alt="語法解剖：選起點、推敲草稿、預覽選項、編譯結果與語法結構" width="100%">
  </picture>
</p>

<details><summary>手機上的語法解剖</summary>

<img src="images/screenshot-inspector-mobile.png" alt="手機語法解剖" width="390">

</details>

[節點操作錄影（WebM）](images/feature-motion.webm) · [語法解剖設計與驗證](visual-insights.md) · [樣式與無障礙驗證](themed-motion-verification.md)

## 語法比對

兩段很長的語法貼進去，哪裡不一樣一眼看出來。

<p align="center">
  <img src="images/screenshot-compare-light.png" alt="語法比對：左右兩段語法和它們的差異" width="100%">
</p>

## 語法說明

上面有練習區，表格裡的每個例子都可以按一下直接試。

<p align="center">
  <img src="images/screenshot-guide-light.png" alt="語法說明：練習區和語法表" width="100%">
</p>

## 設定

管理員在這裡管理群組、帳號，以及成員註冊方式與審核。每個人都可以改自己的顯示名稱和密碼。

<p align="center">
  <img src="images/screenshot-settings-light.png" alt="設定：群組、帳號、註冊與審核、個人資料、密碼" width="100%">
</p>

## 群組與分享範圍

每份語法都有三種分享範圍之一：

- **私人**：只有擁有者看得到。
- **群組**：和擁有者至少同在一個群組的人看得到。
- **公開**：所有登入的成員都看得到。

群組由管理員在「設定 → 群組」建立、改名、刪除和挑選成員；成員在同一處看得到自己在哪些群組。

在編輯器選「群組」時，會列出你所在的群組和實際看得到的人數；如果你還不在任何群組裡，會提醒你：在管理員把你加進群組之前，這份語法只有你看得到。關鍵字頁面的「誰看得到」顯示同樣的資訊，語法改成私人之後，如果還有組合帶著它的內容也會說明；語法庫也能依分享範圍篩選。管理員沒有例外，一樣看不到別人的私人語法。

<p align="center">
  <img src="images/screenshot-groups-light.png" alt="設定的群組區塊：每個群組和它的成員，管理員可以編輯或刪除" width="100%">
</p>

## 連線與存取

建立個人 API 金鑰、查看 API／MCP 的實際用量、管理授權給外部應用的存取，並綁定 GitHub／Google。撤銷或解除之前都會先確認。細節見[帳號連結、API 與 MCP](accounts.zh_tw.md#帳號連結api-與-mcp)。

<p align="center">
  <img src="images/access-01.png" alt="連線與存取：個人金鑰清單，原值關閉後只留下中繼資料" width="100%">
</p>

## 登入

沒有預設帳號。空白安裝會先帶你建立第一位管理員，之後才是這個登入頁。

<p align="center">
  <img src="images/screenshot-login-light.png" alt="登入頁：左側介紹典藏室，右側輸入帳號密碼" width="100%">
</p>

## 從主題分冊，到一份新的私人草稿

以下三張圖在隔離的 demo 執行個體上操作同一筆 **#1「珍珠奶茶」**，都是實際頁面擷取；README 的封面則是獨立的品牌插畫。

**1. 依主題找語法。** 開啟「語法庫」，點左側「手搖飲」主題分冊。
畫面收斂為這個主題的三筆可讀語法；找到 #1「珍珠奶茶」，按「拆解與試寫」。

![步驟一：手搖飲分冊中找到 #1 珍珠奶茶與拆解入口](images/workflow-01.png)

**2. 在推敲桌試寫。** 載入的原稿是 `珍珠奶茶|波霸奶茶|黑糖珍珠|(珍珠 鮮奶 ~)`。
將草稿改為 `(珍珠奶茶|波霸奶茶)&評價!(業配|廣告)`，再選取「廣告」節點。
右側標明它位於排除群組內，草稿下方同步顯示 Rust API 實際產生的 `query_string`。
圖中捲到推敲工作區，草稿右上角仍可看到「從 #1 載入」。

![步驟二：從 #1 載入並改寫草稿，選取廣告的排除群組節點](images/workflow-02.png)

**3. 把新版本留下。** 名稱填入「珍珠奶茶 · 去除廣告的口碑草稿」，按「另存來源語法」。
名稱下方出現「私人語法已儲存」及「開啟新語法」連結；新語法保留主題標籤、範圍為私人，
#1 原稿不變。下圖捲到儲存結果；擷取腳本會核對 API 中的副本，隨後刪除這筆臨時資料。

![步驟三：同一份試寫另存為私人語法，顯示成功及開啟連結](images/workflow-03.png)

[重現步驟與驗證結果](workflow-verification.md) · [可編輯的封面來源](images/src/cover.html)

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
