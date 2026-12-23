# 天上聖母經

> 2026-11-26 自 CLAUDE.md 原文搬來，未改寫。「上一條／下面」等字眼依原順序；`原 L` 是搬移前行號。

<!-- 原 L12-15 -->
- **經文兩頁的 SEO 強化（2026-11-10，當時「天上聖母經」無痕搜尋第 7 名）**：
  (1) **「天上聖母經」這部經自己是一個節點**（`prerender.js` 的 `scriptureWorkNode`，`@id` 是 `/scripture#work`，兩頁共用）：`CreativeWork`、別名「媽祖經」、`about` 天上聖母（別名媽祖、林默娘，`sameAs` 維基百科）、`publisher` 指宮廟、`workExample` 指兩頁。兩頁的 WebPage `about`／`mainEntity` 改指它，不再指宮廟。**別名與分類只放網站上本來就寫著的**，沒把握的稱呼（「天上聖母真經」）與分類（「道教經典」）刻意不寫。
  (2) **每段有錨點 `#s1`～`#s136`**，前台（`data-section-idx` 那一層的 id）與 noscript 的 h2 同名；`/scripture#s12` 載入後會跳到第 12 段（資料到了才跳、跳兩次，理由見 ScripturePage）。llms.txt 也告訴 AI 這個網址規則。
  (3) **每段有小標**「第 N 段：經文開頭…」：noscript 是看得見的 h2，前台是 `sr-only` 的 h2（算繪後的頁面原本 136 段一個小標都沒有）。兩邊取字同一套：`prerender.js` 的 `scriptureHeading` ↔ `services/scriptureText.ts` 的 `sectionHeading`，改一邊要改另一邊。

<!-- 原 L23-23 -->
- **解說頁的標題是「天上聖母經｜全文、解說與故事（媽祖經）｜台北古亭和聖壇」**（2026-11-09 廟方指定）。我建議過把「全文」只留給全文頁、免得兩頁搶同一個搜尋字，廟方聽完選了這個說法，**不要再自行改回去**。

<!-- 原 L24-24 -->
- **經文頁對外一律叫「解說」，不叫「註解」（2026-11-09 廟方：「我感覺對 SEO 比較有幫助」）**。標題、描述、按鈕、副標、llms.txt、後台欄位都換了。**刻意留的兩處**：`/scripture` 的 meta description 括號裡留一次「（註解）」——舊說法照樣有人在搜；分享圖的 `imageAlt` 維持「天上聖母經的註解與故事」——那是廟方書籍封面上印的書名，alt 要照圖上的字。程式碼裡講「程式註解」的地方與這件事無關，不要跟著換。

<!-- 原 L25-30 -->
- **天上聖母經有兩頁（2026-11-09）**：`/scripture` 是逐段白話註解版、`/scripture/full` 是不含註解的全文誦讀版（`components/ScriptureFullText.tsx`），同一份 `scripture_verses`。
  **兩頁的標題刻意分開搶不同的字**：註解版主打「白話註解」、全文版主打「全文」（原本註解版標題寫著「全文」，現在讓出來）。`App.tsx` 的 `document.title` 與 `prerender.js` 的 ROUTES 要一致。全文版的 noscript 只放經文、不放註解，兩頁內容才有差別。
  **註解預設收合、只露兩行**（`NOTE_PEEK`），每段一顆「展開註解」，開場有「展開全部註解」。**收起來的註解仍整段在 DOM 裡、只用 max-height 遮住，不可以改成條件式渲染**——那 136 段註解就是這一頁的 SEO 價值。原本每節 `minHeight: 70vh` 一起拿掉，否則頁面一個像素都不會變短。量過：手機 117,297 → 69,864px、桌機 1024 寬 117,468 → 82,105px。
  **全文可以在後台另存一份**（同日廟方：「後台要一個天上聖母經全文的編輯處」）：後台「天上聖母經」最上面的「全文（誦讀版）」（`components/AdminScriptureFullText.tsx`），存在 `site_settings` 的 `scripture_full_text`，不用 migration。存過就用那一份，沒存過退回由 136 段接起來。**兩份是分開的**：全文改了錯字，註解頁那一段不會跟著改，後台畫面有寫。拆句規則在 `services/scriptureText.ts`，`prerender.js` 有一份同規則的複本（import 不了 TS），改了要一起改。全文頁的 noscript 是建置時的快照，存檔後要按「重新發布」。**全文照後台打的樣子顯示，存檔一個字都不重排**（同日廟方：「換行與空白會影響顯示」）。第一版存檔時把文字重排成四句一行，廟方貼進完整經本（爐香讚、淨心神咒、（唸誦三遍））之後標題全黏進下一句，**而且原本的換行救不回來**——存檔之前就不可以動使用者的排版。現在一行就是一行、空行收成一個段落間隔、行首與行內空白照留，只拿掉行尾空白與頭尾空行（`tidyFullText`，讀寫兩邊都不可以 `trim()`，會削掉第一行開頭的全形空白）。一句超過 12 字（`MAX_UNBREAKABLE`）才允許從中間折。
  **全文版也有進度條**（同日廟方要求）：手機頂端橫條、桌機右側直條，與註解版同樣子同斷點，但**桌機那條不標「第幾節」**（全文版不分段）。**全文版一整篇、不分段、不標段號**（廟方 2026-11-09：「段落是我自己為了畫圖而做的，不是經文本身的段落」）——那 136 段只屬於註解版，全文版與它的 noscript 都不可以再出現「第 N 段」。**每一句（到「。」）是 `nowrap` 的單位**：手機自然折行會把「可先知」拆成「可先／知」，念的人會卡在半句。~~一行固定四句（四欄格子）~~**已改成照後台打的換行顯示**（見下一條）。字級 `min(26px, (100vw − 40px) / 20.5)`、字距 0（同日廟方：「全文的字不用這麼大，讓四個字的咒語能四句一行」——經本裡的咒語一句四字＋句號，四句 20 個字寬，原本 ÷18 放不下；實測 320／360／375 寬 24 行咒語 0 行折行，375 寬 16.3px），一行太長折下來的那截**懸掛縮排一字**，否則跟真正的下一行分不出來 **2026-11-24 字級改成 ÷16.5**（廟方重排後台全文後，多數行是 16 字寬，375 寬約 20.3px；理由與重量方法見 `ScriptureFullText.tsx` 檔頭，取代前面 20.5 的說法）。
  `isScriptureUrl()` 兩個網址都認（`shouldShowFahui()` 的排除靠它）；`/scripture/full` 預渲染到 `dist/scripture/full.html`（prerender 會 `mkdirSync`），`vercel.json` 的 rewrite 排在 `/scripture` 之前；`index.html` 的深色防閃 script 也列了它。

<!-- 原 L31-35 -->
- **2026-11-20 起天上聖母經兩頁改成「古代畫紙」淺色風格、經文深黑色**（廟方：「天上聖母經，目前青花紙效果不錯，不過為了要讓整體的風格一致，天上聖母經改成古代畫紙風格，經文顏色用深黑色的字」）。**以這條為準**，下面「黃金色」與「唯一永遠深色的頁」那幾條是舊的。
  做法：`inkTheme.ts` 新增 `SCROLL`／`SCROLL_SUTRA`，**鍵名與 `INK`／`SUTRA` 一模一樣**，兩頁只改一行 `import { SCROLL as INK, SCROLL_SUTRA as SUTRA }` 就整頁換色、版面一個字沒動；要換回青花紙只改回那一行。`INK` 沒刪（全站 `?ink=1` 還在用）。檔內寫死的金色 `rgba(201,168,106,…)` 一併換成赭色 `rgba(122,92,50,…)`。
  色票（量在 #EFE4C9）：經文 #33291E 墨色 11.3:1（原本深黑 #1B1712 14.1，同日廟方問「需要再淡一點嗎」改成帶暖褐的墨，**不要再往灰褐調**）、註解 #4A3E2F 8.2:1（比經文淡一階才分得出主從）、主要字 12.3:1、soft 6.7、faint 5.4；赭色 gold #8A6634 只有 4.1，**只畫線與裝飾點不寫字**。經文不加光暈（紙上的墨不發光）。目前章節的大號碼水印降到 .13，太深會跟黑色經文搶。
  **全文頁有龍紋鳳紋沿整篇交替**（同日廟方：「天上聖母經全文，要有做龍紋鳳紋交替顯示，間距你自己抓」）：`ScriptureFullText` 依實際頁長從標題下方 520px 起每 820px 掛一枚（約一屏一枚），龍左、鳳右輪流，沿用 `PatternMedallion`（出血到畫面外、只露一半）。每枚掛在一條 0 高的絕對定位橫線上，中心就對齊那個高度。**只在 1024px 以上顯示**（全站規則，手機文字吃滿寬度會被壓）。頁長量法：內容載入完直接量一次＋ResizeObserver 補——**只靠 ResizeObserver 在背景分頁不會回呼，第一版整頁 0 枚**。1280 寬實測 16 枚、龍右緣 196／鳳左緣 1084，都不碰 280–1000 的文字欄，無水平溢出。
  **底色要三處一致**：`SCROLL.paper`、`index.html` 防閃 script（聖母經單獨一支、塗 #EFE4C9）、App 的 theme-color（聖母經用 `SCROLL.paper`）。插圖是水墨淡彩，放在古紙上比靛藍更合。

<!-- 原 L36-38 -->
> 【已過時：已被11/20古代畫紙取代 components/ScripturePage.tsx:6、ScriptureFullText.tsx:7 改用 SCROLL_SUTRA】

- **經文頁的字是黃金色、而且放大過（2026-11-09 廟方：「字用鵝黃色，可以把字用黃金色嗎？」「字有辦法大一點嗎」）**。
  色票在 `inkTheme.ts` 的 `SUTRA`（經文與大標 `#E8BC4A` 8.71:1、註解 `#F0CA68` 9.9:1，量在 #16233F 上，都過 AAA）。**刻意不改 `INK.ink`**——那是全站 `?ink=1` 主題的色票。
  註解頁的經文 `clamp(22px,3vw,36px)`（原 18～32）、註解 16～18px（原 14～16）。**直排經文每段各自算字級**：寬度＝欄數 × 1.75em ＋ 2.5em，最多九欄的那幾段在 22px 時比手機還寬（實測 7 段被切掉），所以取 `min(上面那個, (100vw − 48px) ÷ (欄數 × 1.75 + 2.5))`。實測 375 寬 129 段 22px、7 段縮到最小 17.9px、0 段被切；1024 寬全部 30.7px、不撞插圖。

<!-- 原 L39-42 -->
- **天上聖母經的網址是 `/scripture`**（`SCRIPTURE_PATH`，2026-09-02 新增，內容在 `scripture-data.json`，136 段經文＋註解）。跟 `/fahui`、`/volunteer` 同一套模式：初始值看網址、popstate 同步、入口用 `openScripture()` 推網址、返回走 `closeScripture()`。
  **`shouldShowFahui()` 必須排除 `isScriptureUrl()`**：`/scripture` 在 `pageFromPath()` 眼中是未知路徑會回傳 `'home'`，非官方網域上會因此被判成「根路徑」而顯示報名表，經文就打不開。新增這類路徑時都要記得加排除。
  **分享圖是廟方的書籍封面**（`public/og-scripture.jpg`，由 `scripts/build-og-scripture.js` 產生，換封面時重跑）。封面原圖是 A4 直式 1414×2000，**不能直接當 og:image**——LINE／FB 要 1200×630，直式會被裁掉、標題整個不見。腳本的作法是整張封面縮到卡片高度 94% 置中，底色取封面四角平均色 `rgb(222,198,169)`（那就是封面自己的外框色，所以接縫連續、畫面不多一種顏色）。`prerender.js` 的 ROUTES 支援 `image`／`imageAlt`，**`og:image` 與 `twitter:image` 必須一起換**，只換一個會讓 X 顯示另一張。
  **只給網址不預渲染等於半殘**：貼到 LINE 的預覽卡片會沿用靜態 index.html 的法會報名標題。已加進 `scripts/prerender.js` 的 ROUTES、`vercel.json` 的 rewrite（**放在萬用規則之前**）與 `sitemap.xml`。`App.tsx` 的 `document.title` 也要給——聖母經與志工報名有網址但不是 `PAGE_PATHS` 的一員，不明確指定就會沿用法會標題。

<!-- 原 L645-649 -->
- **聖母經內頁的插圖位置由內容決定（`components/ScripturePage.tsx`）**：手機版原本 `.sp-section-inner { flex-direction: column }`，不管經文多短插圖一律在最上方，短經文旁邊就留一大片空白（廟方回報）。現在插圖與**經文**並排、塞不下才被擠到上面。
  關鍵是 `.sp-text { display: contents }`：把「文字」那一層的框拿掉，讓經文／分隔線／註解升格成 `.sp-section-inner` 的 flex 項目——插圖與經文因此同層才可能並排，註解則用 `flex-basis:100%` 自己一行。桌機不受影響（規則只在 767px 以下）。
  換行門檻＝插圖的 `flex-basis`（140px）＋間距：實測 375px 螢幕上經文寬 ≤158 並排、≥189 插圖被擠到上面。改門檻就改那個 basis。
  兩個對齊細節：**經文 `align-self: flex-start`**（直排閱讀起點在右上；短經文靠下會沉在插圖底部），**整列 `justify-content: center`**（插圖有 `max-width:60%` 上限吃不下剩餘空間，預設 flex-start 會把餘白全堆在尾端——短經文那幾節整組被推到一邊、另一邊空 79px）。
  插圖的 `align-self` 實測**永遠不生效**：它一定是該列最高的元素、自己定義列高。留著只是為了將來字級變大讓經文超過插圖時仍有合理行為。

<!-- 原 L650-650 -->
- **`ScripturePage.tsx` 的 CSS 寫在 JSX 的樣板字串裡，註解**不能**出現反引號**：會直接把字串截斷，型別檢查噴一長串 `'}' expected`，但錯誤位置指向別處，很難一眼看出是註解害的（2026-09-02 踩過）。
- **聖母經結尾**（2026-11-29 廟方：「最後應該要有一段文字……加上按鈕導引去其他頁，能幫助 SEO 更好」）：結尾一直都有「台北古亭和聖壇　敬獻」，但捲動顯示只收 [data-intro]／[data-section-idx]，結尾的 sp-up 永遠透明——加 [data-outro]。結尾加延伸閱讀，全文版也加：一律真的 <a href>、文字寫清楚（天上聖母經全文（誦讀版）、新春點燈、祈福活動、預約問事、回和聖壇首頁），檢索器只跟連結不按按鈕。直排四句改 whiteSpace pre＋height 6em，原本固定像素高度在中等寬度把「護佑眾／生」拆開。

- **古紙加紋理與泛黃**（2026-11-29 廟方：「天上聖母經的古代宣紙，可以更古樸一點嗎？」）：`inkTheme.ts` 的 `AGED_PAPER_TEXTURE`（細紙紋＋短纖維，SVG 雜訊 data URI，鋪在頁面容器的 background-image、跟著內容捲）與 `AGED_PAPER_EDGES`（四邊泛黃、幾點霉斑、整張再壓一層淡舊黃，fixed＋multiply、z-index 45 在導覽列底下）。兩頁都套。**底色 #EFE4C9 沒動**，所以防閃 script 與 theme-color 不用改。纖維不要拉得又長又順，會像木紋。
- **導覽列底線閃粗**（同日廟方：「表頭的細橫線，有時會閃一下，變很粗」）：原本 `borderBottom: atTop ? 'none' : '1px solid …'` 加 `transition: all`，none 的線寬算成 medium（3px），切換時先畫 3px 再縮回 1px。改成線永遠 1px、只換顏色（transparent ↔ goldLine），transition 只列 background-color／border-color／backdrop-filter。**有線條要淡入淡出時不要從 none 切換，也不要用 transition: all**。
- **再沉一階：參考故宮古畫**（2026-11-29 同日廟方：「再古樸一點，請參考故宮的古畫」）：`SCROLL.paper` 從 #EFE4C9 改成舊絹茶黃 #E2CEA6（**index.html 防閃 script 已同步**，theme-color 跟著 SCROLL.paper 自動走），paperDeep／panel／navBar 跟著沉；inkSoft #52422E、inkFaint #5C4A33、gold #7A5A2C 一起加深。對比：經文 9.2:1、主要字 10.1:1、faint 5.5:1（泛黃的四邊約 4.5:1）。紋理多三層：大塊茶漬（低頻雜訊）、隔 1200px 一道的掛軸摺痕、經緯同強度的絹紋（只加橫向會縮小後變成橫條紋）。上面寫的 #EFE4C9 與對比數字以這條為準。感謝狀公開頁（ThanksPublicPage）仍是 #EFE4C9，沒跟著改。
- **經文改古墨色**（2026-11-29 同日廟方：「經文的顏色，也調整對應一下」）：`SCROLL_SUTRA.gold` #33291E → #2E2114（帶茶褐的深墨，10.1:1）、註解 `text` #4A3E2F → #3E2F1F（8.3:1；原本在新紙上只剩 6.7）、`SCROLL.ink` #2A1D12、`inkBody` #38291A。方向是「舊墨」：更暖、更深，不往灰褐走（字會跟茶黃的紙拉不開）。

- **全文字數與十五大誓願澄清**（2026-11-30 廟方）：全文頁、noscript、meta description、JSON-LD 寫「全文 N 字（不計標點、唸誦提示與校註）」，N 由後台全文即時算（`scriptureCharCount`，prerender 有同一份；扣括號提示、☯ 校註行、暫代缺字的注音），2026-11-30 把誤打成注音的「ㄨ血書」改成「乂血書」後是 2,547。`public/llms.txt` 的 2,547 是手寫的，**改經文要一起改**。同時寫「媽祖十五大誓願出自《太上老君說天妃救苦靈驗經》，並非本經」。誦讀時間因人而異，不寫。

- **補上漏字後是 2,571**（2026-12-14 廟方在後台補字）：線上頁面即時算、本來就會變；prerender 的 meta／JSON-LD 要下一次部署才更新，`public/llms.txt` 手寫的也改成 2,571。廟方一度以為該寫 2,600——那是連括號內「唸誦三遍」×3 與 3 條校註（共 29 字）一起算的數字，確認後維持不算。
- **「台北版」**（2026-12-03 廟方確認）：本壇的版本信眾稱為「天上聖母經台北版」。Search Console 3 個月：這個字排名 4.1、點閱率 19%，是專門找我們的人，所以兩頁標題、描述、llms.txt 與 JSON-LD 的 alternateName 都加上。同期「天上聖母經」曝光 1,930、排名 10.0、點擊 37，是最該往前推的字。
- **十五大誓願澄清移出經文頁**（2026-12-03 廟方：「不需要寫，對 AI SEO 沒有加分」）：全文頁畫面、noscript、JSON-LD 都拿掉；只留 `/mazu` 常見問題那一題與 llms.txt 那一行（被搜「媽祖十五大誓願」時有頁可接，也防 AI 把別部經混進本經）。上面 2026-11-30 那條【已過時】。
- **載入加速**（2026-12-06 廟方：「天上聖母經頁，載入很慢」）：實測首次開啟要等 index-*.js（約 310 KB）→ App 起來 → Supabase 登入狀態初始化（refresh token 實測 1.6 秒）→ 再抓 scripture_verses，才畫得出第一段；同時還在下載首頁的兩張大圖。兩件事：
  - `scripts/prerender.js` 把模板的 `hero-gold.jpg`／`hero-sanma.webp` preload 從**首頁以外的每一頁**拿掉（約 430 KB，其中一張還是 fetchpriority=high，跟 JS 搶頻寬）。
  - `/scripture` 的 HTML 嵌一份 `<script id="scripture-seed" type="application/json">`（scripture_verses 整列，`<` 轉 <），`ScripturePage` 的 `readScriptureSeed()` 先用它畫、不顯示「載入中」，背景照樣抓最新的、內容一樣就不重畫。從別頁點進來（SPA 換頁）沒有 seed，照舊抓。**本機 build 要先載 .env.local**，不然 prerender 讀不到資料庫、走保底檔、不會嵌 seed（線上 Vercel 有環境變數）。代價：/scripture 的 HTML gzip 約多 58 KB。
- **浮動鈕：LINE＋回首頁**（2026-12-06 廟方：「AI SEO 小有成績……跟其他頁一樣，只是把客服變成首頁」）：聖母經兩頁（解說版與全文版共用 App.tsx 的 `showScripture` 分支）右下角由下往上是 回頂（捲動後才出現）→ LINE（`openLine('scripture-floating')`，流量來源分得出是聖母經頁）→ 回首頁（和聖壇 logo，去背不加底色圓，`<a href="/">`，點了走 `closeScripture()`）。這一頁的訪客多半從搜尋直接進來、沒看過首頁，所以給一個明確的入口；不放 AI 客服。位置沿用 ChatWidget 的 SLOT 三格。
- **展開解說點不開／反應慢**（2026-12-06 廟方）：三個原因、三個改法——
  1. **按鈕在動**：註解區原本是 `sp-up sp-d3`，捲到時淡入＋往上滑約 1.2 秒；手機上字一出現就去點，按鈕還在移動、點空。註解區拿掉進場動畫（經文逐字動畫照舊）。**之後不要再把可點的東西放進 sp-up 這類位移動畫裡**。
  2. **整頁重畫**：點一段展開、或捲動更新進度條，原本整頁 136 段（經文拆成上千個逐字 span）全部重畫。每段抽成 `VerseSection`（React.memo，props 只有 section／idx／active／open／onToggle，`toggleNote` 用 useCallback），捲動的 setState 用 rAF 節流、進度取到千分之一。`getImageUrl`／`renderAnnotation` 搬到模組層。
  3. **點擊區太小**：按鈕加大到 48px 高、`touch-action: manipulation`（去掉雙擊縮放的延遲）；收合時整塊註解（露出的兩行）都可以點開。
- **左上角改成和聖壇 logo**（2026-12-23 廟方：「回到上一頁」的箭頭很怪）：解說頁與全文頁原本是一顆 ‹ 箭頭，其實是回首頁。現在是 logo（`/logo.png`，高 40px），用 `<a href="/">`。右下角浮動鈕裡的回首頁 logo 還在（2026-12-06 廟方要的），兩個都通往首頁。
