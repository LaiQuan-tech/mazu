# SEO、AI 檢索、預渲染、網址、vercel.json

> 2026-11-26 自 CLAUDE.md 原文搬來，未改寫。「上一條／下面」等字眼依原順序；`原 L` 是搬移前行號。

<!-- 原 L16-22 -->
- **問事頁主打「台北問事」（2026-11-10 廟方：「我們有辦法優化『台北問事』這個關鍵字 SEO 嗎」）**：
  標題「台北問事・預約問事｜一對一專人解籤｜台北古亭和聖壇」（原本「台北」與「問事」被拆在兩頭，整站沒有一處連在一起），描述第一句講地點（中正區古亭、捷運古亭站 2 號出口步行約 5 分鐘）；`Service` 節點加 `serviceType: 問事`、`alternateName: ['台北問事']`（prerender 的 Service 產生器現在吃這兩個選填欄位）。
  **頁面上有一塊看得見的「台北問事須知」**（表單下方，問什麼／流程／費用／地點），noscript 講同一套，**改一邊要改另一邊**。地點兩邊都取後台「基本資料」的地址，搬家只改那裡＋按重新發布；但**標題與描述裡的「古亭」「捷運古亭站」是寫死的**，搬家那天要回來改（首頁 meta description 也一樣）。
  深底上的標籤用 `#F5E6BE`（4.97:1），**不要用 temple-gold**——金字壓在 #7C5C1E 上只有 2.3:1。
  **問事費用：金紙每份 100 元，其餘隨喜**（同日廟方：「要顯示出來」）。畫面上只在表單**上方**講一次（要不要報名先看多少錢），所以「問事須知」裡刻意沒有費用那一項。同一句另有六份，改價要一起改：prerender 的 `/booking`（desc、body、`service.offer`）、llms.txt 兩處、`api/notify-confirm.ts` 與 `api/cron-reminders.ts` 的問事那一句。`service.offer` 是 prerender 新支援的欄位，只宣告 100 元那一份定價，隨喜的部分寫在 description。
  **這個字最大的一塊不在網站**：「台北問事」是找附近地點的搜尋，Google 地圖的商家檔案（類別、服務項目、評論）排在網頁前面，那要廟方自己經營。
  **問事可以不預約、直接到壇現場報名**（同日廟方：「能現場直接來」）。原本 llms.txt 寫「問事與點燈皆須先線上登記，不接受未預約臨櫃辦理」，與頁面、常見問題（`faq_items` 那題「問事需要先預約嗎？」）的「也接受現場報名」矛盾，已改成以後者為準。**「不接受臨櫃」只留給點燈**——那一半廟方沒有改口，不要順手一起拿掉。

<!-- 原 L47-50 -->
- **四項服務已各自獨立成分頁**（2026-08-05）：`/booking` 預約問事、`/lamps` **點燈服務**（2026-10-01 從「祈福點燈」改名，見下）、`/blessing` 祈福活動、`/repair` 神尊修復。首頁只剩 Hero／最新活動／關於我們／祀奉神尊／遷址捐款／宮廟服務／常見問題——**隨喜捐獻 2026-10-23 整區移除**，只剩分頁 `/donation` 與導覽列「更多」那一項。
  路由是 `page` state ＋ `history.pushState`，設定在 `PAGE_PATHS`；`NAV_PRIMARY`／`NAV_MORE` 的 `kind` 區分「分頁」與「首頁區塊」，統一走 `navTo()`。
  從分頁點首頁區塊時，區塊還沒掛上 DOM，先把目標存進 `pendingScrollRef`，等 `page` 變 home 的 effect 再捲。
  新增分頁時：加進 `PAGE_PATHS`、`SitePage`、對應的 `{page === '…' && (…)}` 區塊，`vercel.json` 的 SPA rewrite 已涵蓋任意路徑不必改。

<!-- 原 L239-240 -->
- **點燈價格只有一個來源：`lamp_service_configs`**（2026-10-13 補完）。`/lamps` 的 JSON-LD（OfferCatalog）早就是從資料庫抓的，但 `llms.txt` 與 noscript 那串價目是**寫死的**——廟方在後台調一次價，同一個網站就會對 AI 說一種價、對 Google 說另一種，而且沒有任何錯誤訊息（同「開放時間散在六處」那次事故的成因）。現在兩者都在 `prerender.js` 建置時從資料庫換掉；抓不到價格（Supabase 暫停、沒有環境變數）就保留檔案裡的保底值，**寫死的舊價也好過沒有價錢**。
  **做字串替換時價目不能當 replacement string**：價目裡有 `NT$1,200`，`String.replace` 會把 `$1` 當成捕獲群組展開（實測產出 `每年 NT- [點燈服務](…)：,200`）。要用 replacer **函式**，回傳值不做 `$` 展開。這個 bug 只有拿真資料跑建置才看得出來——沒有環境變數時走的是保底路徑，永遠不會觸發。

<!-- 原 L375-375 -->
- **分享卡的網址也帶版號**（2026-09-12）：`og-hero.jpg` 列在 `HERO_FILES` 裡，index.html 的 og:image／twitter:image／JSON-LD 建置時都變成 `og-hero.jpg?v=<雜湊>`。LINE／FB 拿圖的網址當快取鍵，換圖不換網址永遠是舊卡。但對方另外還快取「這個網頁的 og 標籤」：已分享過的網址要等它重抓——FB 用 Sharing Debugger 按重新抓取；LINE 沒有工具，分享時網址後面加 `?v=2` 之類就是新網址。

<!-- 原 L390-396 -->
- **首頁分享圖 `public/og-hero.jpg` 由 `scripts/build-og-hero.js` 產生，Hero 一改就要重跑**（用法在檔頭，第二個參數可指到暫存目錄先驗收）。
  **2026-10-25 重產過一次**：拿掉「台北古亭」與短線、加上書法，與網站同步。
  **字標帶只裁不改（`STRIP_H = 400`）**：素材 `og-hero-wordmark.jpg` 是 440×630，掃出來的位置是「和」y 49–129、「聖」y 165–239、「壇」y 272–351、**短線 y 420–422、台北古亭 y 458–482**，所以取 400 這一刀落在「壇」下 49px、短線上 18px。**不要重排文字**——素材與網站的字型差一點，卡片就變成「很像但不是」那張（這也是當初沿用素材的理由）。
  **裁掉的部分不會露餡**：底下那層 `bg` 是 `金底 × keep`，而 `keep` 正是從這條字標帶反推的，非文字處本來就同色。實測接縫兩側（y399 對 y401）最大色差 **1/255**，比素材自己的相鄰起伏（5）還小。
  **書法的位置用網站同一套算式算，不要另外抓一組數字**：`神尊左緣 = W − 24 − 0.886 × min(H, 1.1W)`，右緣貼它前 6px、上緣 70（網站上那是導覽列）、下緣吃到卡片底。**1200×630 代進去得到神尊左緣 618，與 `DEITIES` 裡量到的濟公 left 618 完全一致**——算式與實測互相驗證過。
  **換圖之後三個標籤會自己跟上**：`og-hero.jpg` 在 `HERO_FILES` 裡，建置時 og:image／twitter:image／JSON-LD 都會換成新的 `?v=` 雜湊（這次 06ea0a91 → 0cfe23b7），所以 LINE／FB 拿到的是新網址。但**已經分享過的舊連結仍要對方重抓**（見下一條）。
  兩件事寫在腳本裡：(1) **三尊的座標是量出來的不是排出來的**——把視窗設成 1200×630（正好是 og:image 尺寸）開正式站，抄三張 `<img>` 的 `getBoundingClientRect()`，卡片與首屏因此是同一個版面，不必自己換算比例；重量的程式片段附在檔尾。(2) **背景不是單純的 hero-gold**——Hero 上方有暗化（頂端只保留 0.54，到 y=300 回到 1.0），腳本不寫死那條曲線，而是拿 `scripts/assets/og-hero-wordmark.jpg`（左側字標帶素材）除以金底反推，素材換了也不會失準。字標帶直接沿用素材，不重排文字，免得字型不同產生差異。

<!-- 原 L752-753 -->
## SEO 與 AI 檢索（2026-08-10 建置）

<!-- 原 L754-756 -->
**廟方的目標（2026-10-30 講明）：不只是搜「和聖壇」找得到，而是搜「天上聖母」
「媽祖」「天上聖母經」也有機會被發現。** 判斷與取捨記在這裡，免得每次都重想一遍：

<!-- 原 L757-762 -->
| 搜尋字 | 判斷 | 理由 |
|---|---|---|
| **天上聖母經／媽祖經** | **贏得到，而且該贏** | 我們有 136 段逐段白話註解，而網路上幾乎沒人有——其他版本都只有經文 |
| 天上聖母 | 幾年內摸不到 | 維基百科＋幾間大廟 |
| **媽祖** | **不要追** | 維基、大甲鎮瀾宮、北港朝天宮、白沙屯、文化部；一個 2026-08 才上線的站沒有路徑 |

<!-- 原 L763-766 -->
**而且排到「媽祖」第一也幫不上和聖壇**：搜那個字的人在查資料或規劃去大甲；
搜「天上聖母經 註解」的人是真的在誦經；搜「古亭 媽祖廟」「台北 安太歲」的人才會走進來。
**量最大的那個字價值最低**，不要拿它當成功指標。

<!-- 原 L767-769 -->
**真正推得動排名的是被引用**（新聞、其他網站連過來），不是頁內的中介資料。
沐浴車拿到壹電視那則報導，價值大過全站的 alt。這件事程式做不到。

<!-- 原 L770-775 -->
**廟方願意產出內容**（2026-10-30：「不管是圖片或是文字，只要能吸引使用者，我都會努力做」）。
已排序的待辦，缺的都是廟方才答得出來的東西：誦經的實用問答（怎麼念、念幾遍、
什麼時候念——`faq:` 機制現成，但 FAQPage 規則要求畫面上看得到，所以經文頁要多一區）、
本壇自己誦經的影片或音檔、注音版（先問廟方的書上有沒有，全站目前 0 次提到注音）、
法會與遶境的現場照片。

<!-- 原 L776-777 -->
本站是純前端渲染的 SPA，**原始 HTML 的可見文字是 0 個字**。Google 會執行 JS 所以看得到，但 GPTBot／ClaudeBot／PerplexityBot 這類 AI 檢索器**不執行 JS**——沒有下面這些東西，AI 對本站一無所知。

<!-- 原 L778-792 -->
- **SEO 2026-10-25 補的四件事**（廟方問「聖母經與那麼多圖片，Google 為什麼都看不到」）。先量再改，**量的是線上不是本機**——本機建置沒有 Supabase 環境變數（在 `.env.local`，node 腳本讀不到），資料庫那部分一律走保底，量出來會比正式站差。
  **(1) 聖母經的 136 段進靜態 HTML**（`fetchScripture()`）。線上實測 `/scripture` 的 noscript 只有 **264 個字**——這一頁的全部價值（136 段經文＋註解）都在 React 跑起來才去 `scripture_verses` 抓。Google 雖然會跑 JS，但那是排隊、延後的第二輪處理，對一個今年才上線的新站不該指望；不執行 JS 的 AI 檢索器更是只看到空殼。補完是 **37,114 字**。資料庫優先、`scripture-data.json` 保底（同點燈價格、FAQ、神尊名單那一套）。
  **Vercel 上的 `VITE_SUPABASE_URL` 結尾帶了一個換行字元，一定要 `.trim()`**（2026-10-25 上線後才抓到）。REST 查詢完全沒事——`fetch()` 會把網址正規化，所以神尊、公告、經文都抓得到——但**把它串成字串寫進 sitemap 就是一個中間帶換行的壞網址**，實測那 176 個 `<image:loc>` 全部 404。
  **症狀很賊**：建置不報錯、XML 解析得過、頁面完全正常，只有真的去抓那些圖才會發現；而指到 404 的圖**比沒有圖更糟**（Search Console 會整批回報抓取失敗）。所以 `imagesFor()` 現在也擋掉任何含空白的網址。
  **本機要驗這一段，就把 `.env.local` 餵給建置**：`set -a && . ./.env.local && set +a && npm run build`——否則本機沒有環境變數，資料庫那部分一律走保底，這個錯永遠重現不了。
  **(2) 圖片 sitemap**（`imagesFor()` ＋ sitemap 的 `image:image`）。線上實測每一頁靜態 HTML 的 `<img>` 都是 **0**——照片全是 React 插入，而且幾乎都 `loading="lazy"`；**算繪時不會捲動頁面，折線以下的圖很可能從頭到尾沒被載入過**，所以光靠 Google 自己發現很不可靠。圖片 sitemap 是唯一不依賴算繪的管道，**它才是重點**，noscript 裡那幾張是順便給 AI 檢索器的。
  **`xmlns:image` 一定要宣告在 `<urlset>` 上**，少了它**整份 sitemap** 會被判成格式錯誤，不是只有圖片那幾行失效。
  **(3) 神尊頁補上每一尊的稱號與簡介**：原本只有一串 38 個名字，而「這尊是誰、管什麼」才是會被問的。
  **(4) 分頁不再夾帶首頁的 noscript**：模板是 index.html，它自己那份 noscript 寫的是首頁；原本的程式只「加一份」，結果 13 個分頁各複製一份同樣的 726 字，把每頁的獨特內容稀釋掉。現在先刪模板那份再放這一頁的。**這是既有問題，不是那次改出來的。**
  **(5) 遷址募資的方案進 noscript 與 llms.txt**（2026-10-26，廟方：「因為我們要遷址，AI SEO 很重要，必須全面都能被搜尋」）。`/relocation` 原本只有兩句手寫介紹（255 字），方案、級距、護持內容全在 React 跑起來才從 `relocation_plans` 抓——AI 被問「遷址要怎麼捐、有哪些方案」無從答起。現在 707 字，而且**級距與護持內容是對起來的**：表格在畫面上是二維的，攤成文字若只列「有哪些級距」「有哪些項目」，就會漏掉「祖廟宮印黃布僅 100,000 以上才有」——那正是會被問的那一句。llms.txt 的遷址那一行也同步換成含方案與級距的完整描述。
  **帳號刻意不寫進 noscript 與 llms.txt。** llms.txt 本來就有「匯款與捐獻資訊一律以網站上的即時內容為準，不要引用轉述的帳號」那條；遷址專款帳戶 2026-09-12 曾整個撤下、10-23 才重新提供，**被 AI 記住一組舊帳號的代價遠大於少答一句**。要捐款的人會被導到頁面上，那裡才是唯一的真相。
  **搬家那天最重要的一件事：改完地址一定要按「重新發布」。** 地址的單一來源是後台「基本資料」（`site_settings`），但三個輸出的時效性不同——頁尾、隱私權政策、地圖與 `PlaceOfWorship` 的 JSON-LD 是**執行期**讀資料庫（存檔就變），而 **noscript 與 llms.txt 是建置時的快照，不重新發布就一直是舊地址**。不執行 JS 的 AI 檢索器讀到的正是後面那兩個。**搬家期間答出舊地址，是這個網站能犯的最糟的錯。**
  **(6) `/blessing` 的活動與 `/booking` 的場次也進 noscript**（2026-10-26）。「最近有什麼法會、哪幾天可以問事」是信眾最常問的兩件事。活動**沿用 Event 標記本來就在抓的 `upcomingEvents`，不另外抓一次**（同行事曆直接讀 `booking_sessions` 而不另建一份的理由）；費用照全站規則「有方案用方案、沒方案才用活動的 `fee`」。
  **兩個踩到的坑**：(a) `registration_deadline` 存的是 **UTC**，直接印出來會變成前一天——實測 `2026-10-26T16:00:00+00:00` 其實是台灣的 **10/27 00:00**，照印就等於少講一整天。`twTime()` 明寫 `Asia/Taipei`（**不能用建置機的本地時間，它跑在 UTC**）。(b) `booking_sessions.session_time` **是自由文字不是時間**（實際值「晚上 19:00–21:00」），`slice(0,5)` 會切成「晚上 19」。
  **還沒做的**：`/about` 等頁的 noscript 仍只有 250–300 字（內容是寫死在 ROUTES 的手寫概括，資料庫裡沒有對應的長文可接）。要再厚就得廟方提供內容。

<!-- 原 L793-797 -->
- **AI 檢索（GEO）2026-10-13 補強的四件事**：
  (1) **Event 標記改由 `blessing_events` 驅動**（見「待辦」那節），寫死的過期法會已移除。
  (2) **各服務頁補 `Service` 節點**（ROUTES 的 `service` 欄位）：原本各頁只有 WebPage 與麵包屑，說不出「這一頁是一項服務、多少錢」。`/lamps` 另帶 `OfferCatalog`，**價格從 `lamp_service_configs` 抓不要寫死**——廟方調價就會跟標記對不起來，而「多少錢」正是最常被問、最容易答錯的一項。
  (3) **`/bulletins` 與 `/calendar` 的實際內容進 noscript**（`fetchBulletins()`／`fetchFeasts()`）：預渲染不執行 React，那兩頁原本只寫得出「這一頁有什麼」。**刻意不用 puppeteer**——要在建置機下載 Chromium、拖慢建置、多一個會壞的環節，而內容本來就在資料庫，直接抓就好。聖誕用 `lunar-javascript` 換算，**反查確認**（函式庫對不存在的日期回鄰近值）、**日期補零再排**（不然 10/10 會排在 2/17 前）。`bulletins` **沒有 `is_visible` 欄位**，用 `is_pinned` 排序。
  (4) **`llms.txt` 補齊所有頁面，並加一段「容易被弄混的地方」**：辦事日＝問事、點燈服務（年度）與祈福活動（單場次）不是同一種、神明聖誕是農曆要換算、匯款資訊以網站即時內容為準。這些以前只在工程師的筆記裡，AI 看不到就會把兩種點燈混在一起答。`robots.txt` 另補 Applebot／CCBot／meta-externalagent／Amazonbot／cohere-ai。

<!-- 原 L798-798 -->
- **預渲染（`scripts/prerender.js`）**：由 `npm run build` 自動接著跑。拿剛建好的 `dist/index.html` 當模板，為 /about /booking /lamps /blessing /relocation 各產一份靜態 HTML，換掉 title／description／canonical／og，再補該頁的 JSON-LD 與 `<noscript>` 內容。**必須跑在 vite build 之後**（資產 hash 要對得上）。它不會真的執行 React，所以後台資料（公告、神尊、關於我們內文）不會進靜態 HTML；要連那些一起靜態化得換 puppeteer 版，屆時注意 `/` 在非官網網域會顯示報名表，快照時要讓瀏覽器以 heshengtan.tw 的身分解析。

<!-- 原 L799-799 -->
- **`sitemap.xml` 由 `scripts/prerender.js` 從 ROUTES 產生**（2026-09-02 起），`public/sitemap.xml` 已刪除並列入 .gitignore。原本是手寫的，新增 `/scripture` 時要記得回去補一筆——漏掉不會有任何錯誤訊息，只是那頁比較晚被收錄（`/deities` 甚至連 `lastmod` 都漏了）。新增預渲染頁時只要加進 ROUTES，sitemap 自動跟上。`lastmod` 必須**明確釘住 `Asia/Taipei`**（`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' })`）。兩層坑都踩過：先用 `toISOString().slice(0,10)`（UTC，早上 8 點前少一天），改成「本地時區」之後本機對了、**正式站還是錯**——因為那是**建置機器**的本地時區，而 Vercel 的建置機跑在 UTC。前端那條「用本地時區」的規則講的是使用者的裝置（在台灣），**建置腳本沒有這個前提**。驗證方法：`TZ=UTC npm run build` 模擬 Vercel。

<!-- 原 L800-800 -->
- **首頁的 `<title>` 給 Google、`og:title` 給 LINE，兩者刻意不同**：同一份 index.html 服務官網首頁與法會報名頁，而 **canonical 指的是官網首頁**，所以 `<title>`／`description` 必須是官網版。2026-09-02 之前是報名版，等於 Google 收錄的官網首頁標題是「和聖壇法會線上報名」，信眾搜「古亭 媽祖廟」看到的是一場法會的報名頁。分享卡片讀的是 `og:*`，維持報名版不受影響。收件結束時 `og:*` 也要換回官網版。

<!-- 原 L801-811 -->
- **查一尊神明在不在本壇，`name` 與 `description` 兩欄都要看**（2026-10-30 踩到）。
  本檔與 `prerender.js` 都曾記載「資料庫的名單裡沒有中壇元帥」並據此把那個稱謂從
  `/deities` 的文案刪掉——**那個結論只查了 `name` 欄**。`老駕太子` 那一尊的
  `description` 自己寫著「中壇元帥，為五營元帥之首……本壇奉祀之中壇元帥，因神尊
  歷史悠久，亦被尊稱為老駕太子」，而歲時節慶的 `deity_feasts` 也是用「中壇元帥聖誕」
  記的。所以本壇確實奉祀中壇元帥，只是名單上用本壇自己的稱謂。
  2026-10-30 我照那句舊註解把它從 meta description 刪掉，查到這件事之後改回來了。
  **本壇多尊神明都有這種「自家稱謂 vs 通行封號」的雙名**（茉莉媽祖＝媽祖、
  天觀音＝觀世音菩薩、天官武財神＝中路財神趙元帥），對外文案要用哪一個是廟方的事，
  但「名單上沒有」這種結論不可以只憑 `name` 欄下。

<!-- 原 L812-812 -->
- **不執行 JS 的爬蟲只看得到 `<noscript>`**（GPTBot／ClaudeBot／PerplexityBot 都不執行 JS）。兩個要顧的點：(1) **內容深度**——分頁原本只有兩句手寫概括（約 50 字），現在 `/deities` 會把資料庫名單接進去，抓不到就退回手寫版。**（本條原本寫著「那句列了不存在的中壇元帥」——那是錯的，見下面「查一尊在不在」那條。）**(2) **站內連結**——原本每頁只有一個「回首頁」，爬蟲走不到兄弟頁；現在由 ROUTES 自動產生全站連結，新增分頁不必回來改。

<!-- 原 L813-815 -->
- **`vercel.json` 的另外兩個陷阱（2026-10-19 各踩一次）**：
  (1) **rewrite／redirect 物件只收 `source`／`destination`／`has`／`missing`（redirect 另加 `permanent`／`statusCode`）**。JSON 沒有註解，我為了說明塞了一個 `"comment"` 欄位進去——schema 不合法，**整份設定失效、部署直接不成立**。症狀極隱晦：`git push` 成功、沒有任何錯誤訊息，但線上的 bundle 雜湊連試八次都不變。要寫說明就寫在 commit 或這裡，不要寫進 JSON。
  (2) **`rewrites` 跑在「檔案系統之後」，`redirects` 跑在之前**。所以 `"source": "/"` 的 rewrite **永遠不會生效**——`/` 對應到實際存在的 `dist/index.html`，檔案先命中。`/about`、`/shower` 那些之所以有效，是因為 `dist` 裡沒有同名檔。要在根路徑依條件換內容只有兩條路：`redirects`（會改網址列），或 Edge Middleware（唯一跑在檔案系統之前又能改寫內容的機制，但多一個 runtime）。

<!-- 原 L857-857 -->
- **`vercel.json` 的陷阱**：**不要開 `cleanUrls`**。開了之後 `/about` 仍然會被最後那條 SPA 萬用 rewrite 吃掉、回傳 index.html（實測過兩次都失敗，拿掉才正常）。正確作法是在萬用規則**之前**逐條寫 `/about → /about.html`。新增預渲染頁時，`vercel.json` 與 `scripts/prerender.js` 的 ROUTES 要一起加。

<!-- 原 L858-858 -->
- **分頁標題**：`App.tsx` 有一份 `titles` 對照表，內容要與 `scripts/prerender.js` 的 ROUTES 一致，否則爬蟲看到的和使用者看到的不一樣。

<!-- 原 L859-859 -->
- **基本資料（地址／電話／開放時間）在資料庫**：`site_settings` 的 `info_*` 系列（後台「基本資料」分頁，migration：`supabase/migrations/site_info.sql`）。**不要再把這三項寫死在程式裡**——它們原本散在六處各寫一份，改一次要記得六個都動，漏一個就是網站自己跟自己說不一樣的話（2026-08-11 網站寫 22:30、首頁問答寫 22:00，持續數小時才被發現）。現在的分工：頁尾／隱私政策／地圖是執行期讀 DB；`PlaceOfWorship` 的 telephone／address／openingHours 由 App.tsx **執行期覆寫**靜態那份（只改這三個欄位，不整包重寫——那節點還有 hasOfferCatalog 等等，整包重寫等於維護第二份定義）；`llms.txt` 與 noscript 由 `scripts/prerender.js` 建置時寫入，按後台「重新發布」更新。開放時間存 `HH:MM` 兩欄不是一段文字：`opens`／`closes` 要機器可讀，Google 對格式不符是**靜默忽略**。電話轉國際格式只把開頭的 0 換成 `+886-`，保留連字號分組。

<!-- 原 L863-866 -->
- **常見問題**：內容在**資料庫 `faq_items`**（後台「常見問題」分頁可增刪改、拖拉排序，migration：`supabase/migrations/faq_items.sql`）。三份輸出的時效性不同，改動前先搞清楚：首頁畫面執行期讀資料庫（存檔就變）；`FAQPage` 結構化資料由 App.tsx 在**執行期覆蓋**預渲染那份（Google 執行 JS，所以標記與畫面永遠一致，這是 FAQPage 最容易踩的雷）；`<noscript>` 純文字是 `scripts/prerender.js` 建置時抓資料庫的快照，**下次部署才更新**。`content/faq.json` 降級為保底，資料表沒建或 Supabase 暫停時前台與建置都靠它，不會開天窗。後台有「重新發布」按鈕可自行觸發重新建置，讓那份 noscript 快照跟上（`api/republish.ts`）。執行期注入的那份 `<script id="faq-jsonld">` **只掛在首頁**，換頁要清掉——分頁上看不到問答，掛了就是「標記的內容使用者看不到」。
  **答案吃行內標記**（2026-10-30 廟方：第一題「建議可以有 Google 地圖或是圖片」）：`**粗體**` 與 `[文字](網址)`，前台用全站那支 `renderInline` 渲染（不碰 `dangerouslySetInnerHTML`，後台打進來的永遠是文字）。**JSON-LD 與 `<noscript>` 那兩份一定要先轉成純文字**——`components/StoryPage.tsx` 的 `plainInline`、`scripts/prerender.js` 的 `unMd`，兩邊同一條規則：`[文字](網址)` → `文字（網址）`。**網址不能丟掉**，那一題問的就是「怎麼過去」，連結本身是答案的一部分。
  **選連結不選圖**：地圖圖片是死的，按不了也不會導航，還要多載幾百 KB。
  **改答案要改資料庫，不是改 `content/faq.json`**（這次差點踩到）：`faq_items` 有資料，JSON 只是表不存在時的保底，改 JSON 線上不會變。後台「常見問題」分頁可以直接編輯，或用 SQL `update faq_items set answer = … where sort_order = 0`。改完要按「重新發布」，`<noscript>` 快照與 AI 客服的知識庫（`/ai-kb.txt`）才會跟上。

<!-- 原 L868-868 -->
> 【已過時：public/sitemap.xml 已刪並列 .gitignore:39（public 內無此檔），sitemap 由 prerender 產生】

- **靜態檔**：`public/robots.txt`（明確開放 GPTBot／ClaudeBot／PerplexityBot 等）、`public/sitemap.xml`、`public/llms.txt`。這三個都要靠 rewrite 之外的靜態檔案供應，之前它們回傳的是整頁 HTML。

<!-- 原 L869-870 -->
> 【已過時：index.html 已無 Event 節點，Event 由 prerender 依 blessing_events 產生。僅 Event 節點過時，其餘節點與同步規則仍有效】

- **結構化資料**：`index.html` 的 JSON-LD 有 PlaceOfWorship／WebSite／Event 三個節點。地址、電話、開放時間（每日 06:00–23:00）、法會日期改了要同步。

<!-- 原 L1145-1151 -->
- ~~**法會 Event 結構化資料要制度化**~~（**2026-10-13 已完成**，保留此條說明背景）：`scripts/prerender.js` 的 `fetchUpcomingEvents()` ＋ `toEventNode()` 從 `blessing_events` 產生，只輸出 `end_date >= 今天`（日期釘 `Asia/Taipei`，建置機跑 UTC）；辦完的自動消失、新辦的不必改程式；一場都沒有就整個不輸出——**沒有標記好過一個騙人的標記**。寫死在 index.html 的那段已移除。
  **當時的症狀值得記著**：那段寫死的 Event 掛著一場 2026-09-13、早就辦完的法會，Search Console 回報過期活動，而 AI 檢索器讀到的是「這間廟即將舉辦的活動」是一場結束一個月的法會。**過期的結構化資料比沒有結構化資料更糟。**
  `offers` 要嘛不給要嘛完整：一場以上用 `AggregateOffer`＋`lowPrice`／`highPrice`，單一價用 `Offer`＋`price`，缺 `priceCurrency` Search Console 會直接報錯。
  （以下為原本的規劃說明）**法會 Event 結構化資料要制度化（普渡 9/13 後做，廟方 2026-09-02 決定延後）**：現在是寫死在 `index.html` 的一段 JSON-LD，每辦一場就要工程師改程式——跟 FAQ／捐款類別／基本資料那些「後台可編輯」的東西不同層級。
  **不必新建資料表**：`blessing_events` 已經有需要的每一個欄位（`title`→name、`start_date`/`end_date`、`registration_deadline`→offers.validThrough、`fee`/`packages`→lowPrice/highPrice、`image_url`→image、`is_active`→要不要輸出），後台也已能編輯。缺的只是「接到 JSON-LD」那一段，照 FAQ 現成的三層機制抄：`App.tsx` 執行期覆寫、`scripts/prerender.js` 建置時快照。過期活動自動不輸出，就永久解決 Search Console 的「過期活動」回報。
  **廟方已決定（2026-09-02）：以後的法會也在「祈福活動」後台建一筆 `blessing_events`。** 所以 Event JSON-LD **只讀這一張表**，不要為了相容而支援兩個來源——多一個來源就多一種「兩邊不一致」的可能。
  這次的普渡法會走的是 `fahui_registrations` 那套獨立流程、不在該表裡，屬於過渡期的特例：9/13 過後把寫死的那段 Event 直接刪掉即可，不需要回頭補建一筆。報名流程本身維持獨立（`blessing_events` 只負責「這場活動是什麼」，不取代法會的報名表）。
- **全站「台北古亭和聖壇」改成「和聖壇」**（2026-11-29 廟方：先問過「台北古亭」是搜尋地點關鍵字，廟方仍要全站改）：頁尾、各頁標題與說明、隱私權政策、llms.txt、聊天機器人與小幫手的角色句。結構化資料的 name 改「和聖壇」，**alternateName 保留「台北古亭和聖壇」「古亭和聖壇」**，讓搜尋舊名仍對得到同一個實體。

## 認識媽祖（/mazu，2026-12-03）

- 廟方：「用『媽祖』這個關鍵字，AI SEO 衝衝看」。單打「媽祖」搶不過維基百科與大廟（比的是外部名氣不是網站），所以這頁對準「媽祖＋具體問題」：媽祖是誰、生日哪天、大媽二媽三媽、怎麼拜。
- **內容只有一份 `content/mazu.json`**：`components/MazuPage.tsx`（畫面）與 `scripts/prerender.js`（noscript、FAQPage）共用。改文字只改這個檔，然後重新部署。
- **分節旁的聖母經插圖**（2026-12-07 廟方：「認識媽祖頁目前純文字」「名默娘可以放 16 的圖、天后位可以放 132 的圖、其他依你」）：`content/mazu.json` 的 `figures`（section＝分節標題、verse＝經文段號）。媽祖是誰→16、稱號→132、生日→3（母親抱著嬰兒）、千里眼順風耳→18。圖檔從正式站 /si/scripture 複製到 `public/mazu/scripture-段號.png`，**不直接連 storage**：後台換掉那段的插圖時檔名會變，這頁就破圖。圖是去背 PNG，StoryPage 的 `illustration` 模式不裁切、不加金框陰影（照片模式 object-cover 會切掉頭冠與浪）。圖下「出自《天上聖母經》第 N 段 →」連 `/scripture#sN`，把讀者帶進聖母經。prerender 的 route `images` 也讀同一份，進 noscript 與圖片 sitemap。**第 4 段（名默娘）的圖是一位老師、第 21 段（天后位）是玉帝，不要照段名對應**。
- **換圖與加圖**（2026-12-14 廟方：「千里眼、順風耳那段，幫我換128的圖，怎麼拜媽祖那段，加22的圖」）：千里眼順風耳 18→128（兩位部將本身），怎麼拜媽祖新加 22。圖同樣從 storage 複製成 `public/mazu/scripture-段號.png`；`scripture-18.png` 沒人用了、已刪。
- **羽化年歲用二十九歲**（2026-12-07 廟方：「依據天上聖母經，應該是二十九歲」，經文「廿九歲。丹熟時」）。原寫二十八歲，mazu.json 內文與 FAQ 兩處都改了。
- 聖誕日期不寫死：`{{nextBirthday}}`／`{{nextAscension}}` 依當天算「下一次」。前台 `fillMazuDates` 與 prerender 的 `fillMazuDates` 是同一套句子，改一邊要改另一邊。noscript 是建置快照，跨過聖誕後要重新發布才會換成下一年。
- JSON-LD 的 `about` 綁維基百科「媽祖」條目（`aboutDeity`），publisher 是宮廟。
- 接法是 SitePage／PAGE_PATHS（同 /calendar），另外手動改了：vercel.json rewrite、public/llms.txt「其他」、index.html 首頁 noscript 清單、lib/kb-search.ts 的主題詞。

- **「媽祖」只加在重點標題**（2026-12-03 廟方同意）：首頁標題「台北和聖壇｜像家就是家的媽祖廟｜問事、點燈與法會」（index.html 三處＋App.tsx titles.home）、首頁描述「主祀天上聖母（媽祖）」、問事頁「台北問事・向媽祖預約問事｜…」（App.tsx＋prerender）。名稱維持「和聖壇」不改：Search Console 3 個月「和聖壇」1.4、「台北和聖壇」1.3、「古亭和聖壇」1.2 名，品牌字已經第一。**不要每頁都塞「媽祖」**，會被當成關鍵字堆砌。

- **媽祖 AI SEO 第一批**（2026-12-07）：
  - index.html 的 #temple：alternateName 加「台北和聖壇」等；`knowsAbout` 媽祖（sameAs 維基）＋問事、解籤等；`subjectOf` 指 /mazu；`sameAs` 補 FB／IG／TikTok／Google 地圖短網址（原本只有 LINE）；`hasMap`。社群網址取自正式站頁尾（後台「社群」欄），後台改了這裡要跟著改。
  - 首頁「關於我們」的「更多」旁加 `<a href="/mazu">認識媽祖</a>`（真的 href，爬蟲才跟得到；mourning-keep）。
  - /mazu 常見問題加「第一次拜媽祖要注意什麼？」「媽祖籤詩怎麼解？」（content/mazu.json，FAQPage 同步）。
  - **IndexNow**：金鑰檔 `public/6976622dc5e3e5c651b368bf7d27b0ac.txt`，`scripts/indexnow.js` 接在 build 最後，只在 VERCEL_ENV=production 送 sitemap 網址，失敗不擋建置。Bing Webmaster Tools 由廟方自己登入，從 Google Search Console 匯入驗證。

- **GEO 盤點與補強**（2026-12-14 廟方：「幫我優化GEO」）。先逐頁量正式站（sitemap 16 頁，用 GPTBot UA 抓）：noscript 字數、title／description 長度、JSON-LD 型別。基礎都在，補了四件程式能做的：
  - **#temple 加 `geo`（GeoCoordinates 25.0235, 121.5236，OpenStreetMap 晉江街 72 巷）＋ `publicAccess`／`isAccessibleForFree`**。被問「台北／古亭附近的媽祖廟」時，AI 與地圖類回答要座標才排得進「附近」。**搬家那天 geo 也要改**（index.html，不在後台）。
  - robots.txt 補 `Claude-SearchBot`、`Claude-User`、`Perplexity-User`、`DuckAssistBot`、`MistralAI-User`（`*` 本來就放行，明列是給採保守策略的爬蟲）。
  - `/donation` noscript 的「匯款帳號以即時內容為準」原本寫成 `**…**`，星號原樣出現在純文字裡，拿掉。
  - llms.txt 開頭加「內容更新：建置日期」（prerender 填，台北時間），讓 AI 判斷新舊。
  - **刻意沒做**：WebPage `dateModified`——跟 sitemap lastmod 一樣只能填建置日期，每頁每次都「今天」等於沒有訊號。
  - **還薄、要廟方給內容的**：/booking 361 字、/urgent 360 字、/donation 333 字、/bulletins 539 字。最值得補的是**問事與點燈的常見問題**（畫面上要看得到才能標 FAQPage），以及聖母經的誦經問答（怎麼念、念幾遍、什麼時候念）。被別的網站或新聞引用仍是排名最大的推力，程式做不到。
- **前台社群預設值換成現行帳號**（2026-12-14 廟方：「facebook.com/heshengtan0318 是正確的」）：後台存的一直是對的，但 `services/supabase.ts` 的 `DEFAULT_SOCIAL`（App 初始狀態、讀取失敗時的退路）還是舊的 `facebook.com/100064534546570` 且沒有 IG／TikTok，所以資料回來前或讀取失敗時頁首會出現舊粉專、跟 JSON-LD 的 sameAs 對不上。帳號改了要三處一起改：後台「社群」、`DEFAULT_SOCIAL`、index.html 的 sameAs。
- **承心環島 AI SEO**（2026-12-14）：/island-tour 的 JSON-LD 加 Event（`tourEventNode`，整趟 1/3–1/24，22 個 subEvent＝每天日期＋當天宮廟，WebPage.mainEntity 指它），內容同 content/island-tour.json；llms.txt「其他」加環島段落與每日行程（改行程要一起改 llms.txt，這份是手寫的）。
- **「承心環島」關鍵字補強**（2026-12-19 廟方：「GEO 跟 AI SEO，強化承心環島這個關鍵字」）。先量：首頁靜態內容提到 0 次、llms.txt 沒有淨灘頁；外面用這四個字搜不到本站，也沒有別人用。改了：首頁 noscript 加一段與連結、首頁 JSON-LD 加整趟 Event（過了 `TOUR.end` 自動不輸出）；/island-tour 標題把關鍵字放最前、行程清單下面加「關於承心環島」問答（`content/island-tour.json` 的 `faq`，畫面／noscript／FAQPage 同一份）；淨灘兩場 Event 用 `superEvent` 指回環島；llms.txt 加專段。**宮廟數 47、日期、里程寫在 faq、index.html noscript、llms.txt、prerender 的 desc 四處，行程變動要一起改**；環島結束後 index.html 那段要改寫。

## 2026-12-23 AI SEO／GEO 補強（廟方：「優化全站AI SEO跟GEO」）
- 已做：/relocation 的 desc 與 noscript 補「可用先人名義」與專款帳戶不同；/beach-cleanup 加 `faq: 'cleanup'`（`CLEANUP_FAQ`，由 content/beach-cleanup.json 的場次與 notes 產生，noscript 問答＋FAQPage；body 不再重複 notes）；淨灘 Event 抽成 `cleanupEvents()`：加 offers（0 元、TWD、validThrough＝報名截止）、縣市全名（臺南市、基隆市），**辦完的那場不輸出**；首頁 Event 圖也放兩場淨灘；llms.txt 補淨灘時間、集合點、名額、截止、帶什麼與雨天規則。
- 沒做（要廟方決定或另排）：/relocation 畫面上的可見問答與 FAQPage（要先在頁面加問答區塊）；環島進度與合照寫進靜態頁（照片有人臉，收錄前要廟方同意；也要每天重新發布）；首頁「幫媽祖搬家」影片的 VideoObject（影片 id 在後台，建置時要讀）；/beach-cleanup 圖片 sitemap。
- **1/25 環島結束後要回來改**：/island-tour、/beach-cleanup 的 title／desc／body 與 llms.txt 仍是未來式（淨灘 Event 已自動過期不輸出，環島 Event 首頁也會自動拿掉）。
- 淨灘名額與截止的正本在資料庫 volunteer_sessions；靜態頁與 llms.txt 讀的是 JSON 保底值，後台改了不會同步，要一起改 content/beach-cleanup.json。
- **環島頁的分享預覽與合照改由函式產生**（2026-12-28 廟方：分享時要看到當天進度與合照、合照要寫進網頁）。vercel.json 把 `/island-tour` 轉到 `/api/keepalive?job=tour-page`（api/ 已滿 12 支，所以共用 keepalive）：抓預渲染好的 `/island-tour.html`，用 anon 的 `get_tour_photos` 拿合照（anon 只看得到 1/3 之後上傳的），有合照時：og/twitter 的標題、說明、圖換成最新一張（「承心環島第 N 天｜站名｜和聖壇」），拿掉 1200×630 的寬高，og:url 帶 `?d=日期`（臉書照 og:url 快取）；noscript 補「每日合照」（新的一天在前，img alt＝和聖壇與某站的合照）。canonical 與 `<title>` 不動。沒合照或讀不到就原樣回傳；連靜態檔都拿不到才 302 到 `/island-tour.html`。CDN 快取 5 分鐘（s-maxage=300, swr=600）。
  分享鈕（ShareTour）在 1/3–1/25 分享的網址帶 `?d=YYYYMMDD`：LINE／臉書照網址存預覽，每天換網址才會是當天的圖。頁面不看 d。
  合照網址是 Supabase 公開網址（不走 /si/ 一年快取，照片要能撤掉），Supabase 會帶 noindex，所以 Google 圖片不會收，文字（站名、日期）會收。
  改 `withTourPhotos()` 後可用 node 直接 import api/keepalive.ts 拿 dist/island-tour.html 測（Node 26 能跑 TS）。

## 2026-12-30 暫停開發前的 SEO／GEO 盤點
- 已修：問事描述改「可線上預約、也接受現場報名」（index.html 的 hasOfferCatalog）；llms.txt 1/7 站序照行程；`/ai-kb.txt` 加 `X-Robots-Tag: noindex`（robots.txt 的 Disallow 只在 `User-agent: *` 那組，Bingbot、AI 爬蟲各有自己的群組不會遵守）；每頁 WebPage 加 `dateModified`（建置日）；環島 Event 補 `isAccessibleForFree`、`offers`（免費），子行程的「台北和聖壇」改指向 `/#temple`；index.html 註解不再點名其他宮廟。
- **點燈燈名統一用短名**（2026-12-30 廟方定案）：太歲燈、光明燈、財利燈、專屬神明燈（＝資料庫 lamp_service_configs 的名稱）。寫死的長名（太歲祈安燈、光明前程祈福燈、財源廣進財利燈、本命神明祈願燈）已全部換掉：index.html、App.tsx（標題與點燈頁說明）、prerender.js、llms.txt、content/faq.json、kb-search；資料庫 faq_items 那題另跑 SQL。**主祀神明不用統一**：「天上三聖母（三媽）」與「天上聖母（媽祖）」都是媽祖（同日廟方）。
- **1/25 環島結束後一次處理**：重新部署一次（淨灘 Event 的過期過濾是建置時判斷，不部署就會一直留著 EventScheduled）；/island-tour、/beach-cleanup、llms.txt 的未來式改過去式（見上面 190 行附近）；/beach-cleanup 標題「志工報名」；刪 OwnTracks；1/3 後確認環島頁分享預覽有真照片。
- **環島 Q 版神明圖交給 Google**（2026-12-30 廟方：「為什麼 google 搜圖片都不會被看到」）：地圖上的神明是 JS 畫的，原本靜態 HTML 與 sitemap 都沒有。prerender.js 的 `tourDeityImages()` 依行程順序把 `content/island-tour.json` 的 deities 每個檔各一次放進 /island-tour 的 `images`（→ noscript `<img>`＋圖片 sitemap），說明格式「站名的 Q 版神明（左）｜和聖壇 2027 承心環島 1/3」。同日再改：給 Google 的是建置時複製到 `dist/island-tour/images/` 的副本，檔名「站名-Q版神明-台北和聖壇.webp」（三清宮「宜蘭三清宮-左-Q版神明-…」、淨灘「-Q版插圖-」、和聖壇本身只寫「台北和聖壇-Q版神明」），地圖畫面照舊用 deities/ 原檔。新增或改站名時不用另外改這裡。聖母經的圖 10/25 就在 sitemap 了；圖片搜尋收錄要幾週到幾個月，實際情況看 Search Console「成效」切「圖片」。
- **聖母經插圖的有意義檔名**（2026-12-30 廟方：「檔名沒有意義，可以都改成『天上聖母經 N｜台北和聖壇』」）：prerender.js 建置時把 136 張插圖從 Storage 抓下來，存成 `dist/scripture/images/天上聖母經-N-台北和聖壇.png`（N＝section_number），/scripture 靜態 HTML 的 `<img>` 與圖片 sitemap 改指向這個檔名；前台畫面、資料庫、後台上傳都沒動（原檔名不改：要動 image_path 與快取，風險大）。用連字號不用空白與「｜」（網址會變 %20、%EF%BD%9C）。抓失敗的那張退回 `/si/` 原網址。後台換圖要部署一次才會跟上。每次建置多抓約 34MB。本機要驗證得帶 .env 跑 prerender（`npm run build` 本機沒有 Supabase 變數，不會產生）。
- **新營太子宮的神明圖檔改名**（2026-12-30 廟方：「不要用台北金環太子宮」）：原金環那尊的 `deities/台北金環太子宮.webp` 改名成 `deities/新營太子宮.webp`（覆蓋掉新營原本那尊、已不使用的圖；舊圖在 git 歷史），island-tour.json 的 deities 同步。
