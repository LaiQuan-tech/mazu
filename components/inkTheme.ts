import type { CSSProperties } from 'react';
/**
 * 青花紙配色（廟方 2026-10-17 指定，參考泥金寫經本：靛藍紙、泥金字、金欄線）
 *
 * 2026-10-17 從 ScripturePage 抽出來共用——廟方要把這個風格推到其他頁，
 * 複製一份色票到第二個檔案的那一刻，「兩頁的藍不一樣」就只是時間問題。
 *
 * ── 深底不是把色相換掉就好，透明度要一起調 ──
 * 米黃底上的深色字用 50% 透明還讀得到；靛藍底上的金字用 50% 會直接糊進背景。
 * 這裡每一個 rgba 的 alpha 都是在瀏覽器裡量過對比之後定的，不是只換色相。
 *
 * 實測（WCAG，量的不是估的）：`ink` 對 `paper` 11.27:1、`inkBody` 8.61:1，
 * 遠高於 4.5:1 的門檻。**深底配金比淺底配金好讀**，這不是直覺的結果——
 * 改版前那些金色小字壓在米黃上才是真正吃力的。
 *
 * ── 改這個檔之前 ──
 * `INK_PAPER_CSS` 是一個樣板字串，**註解裡不能出現反引號**——一個就把字串截斷，
 * 型別檢查會噴一長串位置看起來無關的錯。2026-10-20 在這裡踩過一次
 * （CLAUDE.md 記的是 ScripturePage 的同一個坑，這個檔是第二個）。
 *
 * 選擇器裡的方括號要寫 `\\[`（兩個反斜線）：樣板字串會吃掉一層，
 * 寫一個的話輸出的 CSS 是 `[`，選擇器就不成立了。
 *
 * ── 要加新色之前 ──
 * 先問這個色是不是已經有了。這張表刻意只有十幾個值：值一多就會開始出現
 * 「差一點點」的兩個金色，而那正是色票存在要避免的事。
 */
export const INK = {
  paper:     '#16233F',                    // 靛藍紙
  paperDeep: '#0F1A2E',                    // 漸層的深處
  panel:     '#213152',                    // 彈窗面板。**一定要不透明**，理由見 INK_PAPER_CSS 的彈窗那段
  navBar:    'rgba(18,28,50,0.97)',        // 導覽列實心時的底
  ink:       '#F0D9A4',                    // 大標與主要文字：全頁最亮
  // 實測：.88 時整站的長段內文量到 4.31:1，差 4.5 一點點；.95 之後過線。
  // 「差一點點」比「差很多」危險——畫面上看起來沒問題，但就是不合格。
  inkBody:   'rgba(236,212,156,.95)',      // 長段內文。要比裝飾性文字亮
  // .78 時匯款說明那種小字量到 3.64:1。小字沒有放寬標準，一樣要 4.5。
  inkSoft:   'rgba(216,186,124,.92)',      // 次要說明
  // 標籤、頁碼、表單提示。**不要再調低**：12px 的小字，.62 時量到只有 3.5:1。
  // 底色也換過一次：原本的 (201,168,106) 在純紙上量 5.09 看似過關，但卡片底
  // （白疊色 .045～.135）一疊上去就掉到 3.58——法會報名表那堆「（選填）」就是
  // 這樣掉到 4.01。那個底太暗，alpha 拉到 1.0 也只有 4.54，只能換亮一階的底。
  inkFaint:  'rgba(228,200,142,.86)',
  gold:      '#C9A86A',
  goldLine:  'rgba(201,168,106,.35)',      // 分隔線
  rule:      'rgba(201,168,106,.20)',      // 欄線
  frame:     'rgba(201,168,106,.28)',      // 框線
  /**
   * 輸入框的底。**不要用純色、要用白色的低透明度**：純色一旦與 paper 差太少就看
   * 不出哪裡可以打字，差太多又像貼了一塊補丁；用白色疊上去，深淺跟著紙色走，
   * 之後換紙色也不必重調。
   */
  fieldFace: 'rgba(255,255,255,.06)',
  btnFace:   'rgba(201,168,106,.12)',
  btnEdge:   'rgba(201,168,106,.35)',
  glow:      'rgba(201,168,106,.10)',
  shadow:    'rgba(0,0,0,.45)',
} as const;

/**
 * ── 做過但收回來的：深底表單（2026-10-17）──
 *
 * 曾經把 /urgent 整頁改成青花紙當試作，當天廟方決定**只有聖母經用這個風格**，
 * 所以那一版收回去了。程式碼不留（沒有人引用的 CSS 會爛掉），但那一趟學到的
 * 三件事留在這裡——哪天再要把深底推到別的頁，這三件就是會卡住的地方：
 *
 * 1. **`color-scheme: dark` 是最關鍵的一行。** 少了它，`<select>` 展開的那張清單
 *    與日期欄位的原生圖示會沿用作業系統的淺色外觀——畫面上是靛藍的表單，點下去
 *    跳出一張白底清單，而且那是原生 UI、CSS 碰不到。
 * 2. **placeholder 與 focus 光環一定要自己給。** inline style 做不到這兩件事，
 *    而深底上正好最需要它們：看不出哪裡可以打字、打了也不知道焦點在哪。
 *    輸入框的底用白色低透明度（不要用純色），深淺會跟著紙色走。
 * 3. **共用元件的淺色外觀從外面蓋掉，不要去改元件本身。** BirthDatePicker 是六個
 *    表單共用的，為了一頁改它會動到另外五個還在米黃底上的表單。正解是給容器一個
 *    scope class，用後代選擇器壓掉 `.text-gray-*`／`.bg-white` 那幾個 Tailwind 類。
 *
 * 另外導覽列也要跟著變深，否則米黃的 bar 壓在靛藍紙上像兩個網站拼起來；
 * 頁尾不必動（#2E2A22 近黑色，接在靛藍下面沒有違和）。
 */

/**
 * 首頁的青花紙試裝（`?ink=1`，2026-10-17 廟方「測試看看」）
 *
 * ── 為什麼是一層覆蓋而不是逐個元件改 ──
 * 首頁有上千行 JSX、四十幾種顏色類別散在各處。逐個改要一整天，而這是**要給廟方
 * 看了才決定的東西**——看完說不要，那一天就白花了。覆蓋層十分鐘寫完、十秒鐘移除，
 * 而且正式站一個像素都不會動（預設關閉，要加 ?ink=1 才看得到）。
 * 這沿用站上既有的比稿機制（`?hero=blue`／`?hero=porcelain`），廟方已經熟悉。
 *
 * **這不是上線用的寫法。** 決定要採用的話，要改成每個元件自己帶顏色；
 * `!important` 疊在 Tailwind 上只適合拿來看，長期維護會變成兩套顏色在打架。
 *
 * ── 已知的妥協 ──
 * 白卡上的陰影（shadow-lg）在深底上幾乎看不到，所以卡片的層次會比米黃版弱；
 * 真要上線得把陰影換成邊框或內發光。
 */
/** 給 index.html 的 body 與手機網址列用（App.tsx 的 theme-color effect）。 */
export const INK_PAPER_BG = INK.paper;

/**
 * 天上聖母經兩頁（/scripture、/scripture/full）的經文字色（廟方 2026-11-09：
 * 「字用鵝黃色，可以把字用黃金色嗎？對比凸顯、漂亮也好閱讀」）。
 *
 * **刻意不改 `INK.ink`**：那一組同時是全站 `?ink=1` 青花紙主題的色票，
 * 改它等於連整站的深色主題一起換色。經文頁自己用這一組。
 * 對比都是量在 `INK.paper`（#16233F）上：gold 8.71:1、text 9.9:1，兩個都過 AAA（7:1）。
 * text 比 gold 亮一階：註解是一整段的長文，用跟經文一樣飽和的金讀久了眼睛累。
 */
export const SUTRA = {
  gold: '#E8BC4A',                      // 經文與大標
  text: '#F0CA68',                      // 註解內文
  glow: 'rgba(232,188,74,.28)',         // 經文的微光，讓金色有「泛著光」的感覺而不是平塗
} as const;

/**
 * 天上聖母經兩頁的「古代畫紙」色票（2026-11-20 廟方：「為了要讓整體的風格一致，天上聖母經改成
 * 古代畫紙風格，經文顏色用深黑色的字」）。原本兩頁用上面那組青花紙（`INK`／`SUTRA`），全站其他頁
 * 早已換回米色金箔（2026-10-24），只剩聖母經是深色——進去像換了一個網站。
 *
 * **鍵名刻意與 `INK` 一模一樣**：兩頁 `import { SCROLL as INK, SCROLL_SUTRA as SUTRA }` 就整頁換色，
 * 版面、字級、動畫一個字都不必動；哪天要換回青花紙也只是把 import 改回來。
 * `INK`／`SUTRA` 沒有刪：全站 `?ink=1` 主題還在用。
 *
 * 對比原本量在 #EFE4C9；2026-11-29 底色沉到 #E2CEA6 後：經文 9.2:1、主要字 10.1:1、faint 5.5:1；
 * soft 6.7、faint 5.4（過 AA 4.5）。gold（赭色）只有 4.1，**只拿來畫線與裝飾點，不要拿來寫字**。
 */
export const SCROLL = {
  // 2026-11-29 廟方「再古樸一點，請參考故宮的古畫」：從 #EFE4C9 沉到 #E2CEA6（舊絹的茶黃）。
  // **改這個要同步 index.html 的聖母經防閃 script**；經文 9.2:1、最淡的 faint 5.5:1（泛黃的四邊約 4.5）
  paper:     '#E2CEA6',                    // 古紙
  paperDeep: '#D4BC8E',                    // 漸層的深處（紙邊泛黃）
  panel:     '#EADBB9',
  navBar:    'rgba(226,206,166,0.96)',
  ink:       '#2A1D12',                    // 大標、按鈕字（同經文的古墨，2026-11-29）
  inkBody:   '#38291A',                    // 長段內文
  inkSoft:   '#52422E',
  inkFaint:  '#5C4A33',                    // 紙變深後跟著加深，泛黃的邊上仍有 4.5:1
  gold:      '#7A5A2C',                    // 赭：線條、裝飾點
  goldLine:  'rgba(122,92,50,.35)',
  rule:      'rgba(122,92,50,.16)',
  frame:     'rgba(122,92,50,.30)',
  fieldFace: 'rgba(255,255,255,.45)',
  btnFace:   'rgba(122,92,50,.08)',
  btnEdge:   'rgba(122,92,50,.42)',
  glow:      'rgba(250,238,210,.40)',      // 淺色的光暈：紙上要的是「亮一塊」不是金光
  shadow:    'rgba(70,45,15,.16)',
} as const;

/**
 * 經文是墨色（帶一點暖褐的黑，像毛筆寫在古紙上）。廟方先指定「深黑色」（#1B1712，14.1:1），
 * 2026-11-20 看過後問「需要再淡一點嗎」，改成這一版（11.3:1，仍遠超 AAA 的 7）——
 * **不要再往灰褐調**：字會跟紙色拉不開，長者與手機戶外強光下吃力。
 * 註解比經文淡一階（8.4:1 左右），兩者才分得出主從；不加光暈，紙上的墨字不發光。
 */
export const SCROLL_SUTRA = {
  // 2026-11-29 紙沉成舊絹茶黃後，廟方：「經文的顏色，也調整對應一下」→ 改成古墨：
  // 帶茶褐的深墨（不是純黑，也不往灰褐），在 #E2CEA6 上 10.1:1；註解 8.3:1（原本 #4A3E2F 只剩 6.7）
  gold: '#2E2114',
  text: '#3E2F1F',
  glow: 'transparent',
} as const;

export const INK_PAPER_CSS = `
  .ink-paper { background: ${INK.paper}; color-scheme: dark; }


  /* 版面底：米黃的區塊讓紙色透出來，白卡改成極淡的白疊色（深淺跟著紙色走） */
  .ink-paper .bg-temple-bg { background: transparent !important; }
  /**
   * 淺色的底。**灰階要一路蓋到 gray-300，不是只有 white 與 gray-50。**
   * 原本只轉那兩個，於是 bg-gray-100 的區塊（公佈欄的分類鈕、遷址的表格）
   * 底還是淺灰、字卻已經被轉成泥金——實測 1.30:1 與 1.45:1，等於看不見。
   * 深淺跟著階層走，原本的層次感才留得住：越深的灰在紙上就疊得越亮一點。
   */
  .ink-paper .bg-white,
  .ink-paper .bg-gray-50    { background: rgba(255,255,255,.045) !important; }
  .ink-paper .bg-gray-100   { background: rgba(255,255,255,.075) !important; }
  .ink-paper .bg-gray-200   { background: rgba(255,255,255,.105) !important; }
  .ink-paper .bg-gray-300   { background: rgba(255,255,255,.135) !important; }

  /**
   * **帶透明度修飾的淺色底也要蓋**（bg-temple-bg/50、bg-gray-50/60⋯）。
   * 上面那些規則比對的是完整的類別名，而 Tailwind 的 /50 是另一個類別，
   * 整批從這一層底下溜過去。實測 /relocation 的表格隔行底色是 bg-temple-bg/50
   * （五成米白），泥金的打勾壓上去只有 1.45:1——而且**只有隔行**，
   * 隨手抽一格量很可能抽到好的那一行，看起來沒問題。
   * 用 [class*=] 比對前綴就一次蓋完，不必追著每一個透明度值跑。
   */
  .ink-paper [class*="bg-temple-bg/"],
  .ink-paper [class*="bg-temple-cream/"] { background: rgba(255,255,255,.05) !important; }
  .ink-paper [class*="bg-white/"],
  .ink-paper [class*="bg-gray-50/"],
  .ink-paper [class*="bg-gray-100/"],
  .ink-paper [class*="bg-amber-50/"] { background: rgba(255,255,255,.07) !important; }
  .ink-paper .hover\:bg-gray-200:hover { background: rgba(255,255,255,.16) !important; }
  /* 「跳至主要內容」是 a.bg-white＋寫死的 text-[#7C5C1E]，上一條會把它的白底
     換掉、而寫死的那個色沒有類別可以蓋，結果深褐字壓在深底上（量到 2.53:1）。
     這顆是給鍵盤使用者的唯一捷徑，不能讓它看不見——直接給金底深字。 */
  .ink-paper a.bg-white { background: ${INK.gold} !important; color: ${INK.paper} !important; }

  /**
   * **彈窗的面板一定要不透明。**（廟方 2026-10-20 回報「這一頁重疊了」）
   *
   * 卡片可以是半透的疊色，因為它底下是版面；但彈窗底下是**另一頁的內容**，
   * 透出來就是兩層字疊在一起——祈福報名那頁同時有活動說明與報名表，
   * 面板一透就變成三層字糊在一起，完全沒辦法讀。
   * 全站每一個彈窗面板用的都是 .bg-white（查過 App、MemberPortal、VoucherEditor），
   * 所以限定在整頁覆蓋層底下的那些就蓋得乾淨，不會波及一般卡片。
   *
   * 面板裡面的 bg-gray-50／bg-white/xx 這類子卡片**不要一起改**：
   * 它們疊在這層不透明的面板上，本來就合成得出正確的層次。
   */
  .ink-paper .fixed.inset-0 .bg-white { background: ${INK.panel} !important; }

  /* bg-temple-red 身兼兩職：整片的區塊底，以及按鈕。用標籤名分開——
     區塊變成更深的紙（不要變成一大塊金），按鈕才變金底深字 */
  .ink-paper section.bg-temple-red { background: ${INK.paperDeep} !important; }
  /**
   * 預約問事是全站**唯一**底色是深紅的區塊，所以當初配的是白字
   * （text-white 掛在 section 上被繼承）、粉紅的說明（text-red-100），
   * 小標也特地用 text-temple-gold 才看得見（CLAUDE.md 記著這個例外）。
   *
   * 青花紙把那個底換成靛藍之後，這三個就是舊設計的殘留——**而且不是看不見**：
   * 白字在深底上對比很高，所以對比稽核一個都掃不出來。它壞的是一致性：
   * 其他每一頁的標題都是泥金，只有這一頁是純白（廟方 2026-10-22 回報「標題顏色」）。
   * 那個「唯一例外」的理由（底是紅的）在這一層底下已經不成立了。
   *
   * 範圍限定在這一個 section：實測那一區只有標題與說明兩處還是舊色，
   * 其餘的字早就吃到泥金了，不必也不該整批改。
   *
   * **註解裡不可以有反引號**——這是模板字串，一個反引號就把它截斷，
   * 而噴出來的型別錯誤會指到別的地方。這個坑 CLAUDE.md 記過，我又踩了一次。
   */
  .ink-paper section.bg-temple-red h1 { color: ${INK.ink} !important; }
  .ink-paper section.bg-temple-red h2 { color: ${INK.gold} !important; }
  .ink-paper section.bg-temple-red .text-red-100 { color: ${INK.inkBody} !important; }
  .ink-paper button.bg-temple-red,
  .ink-paper a.bg-temple-red { background: ${INK.gold} !important; color: ${INK.paper} !important; }

  /* 文字。alpha 都是量過對比才定的，見本檔開頭 */
  .ink-paper .text-temple-dark { color: ${INK.ink} !important; }
  /* gray-800／900 是深色標題，全站 130 多處；在深紙上會黑掉，量到 1.06:1 */
  .ink-paper .text-gray-900,
  .ink-paper .text-gray-800    { color: ${INK.ink} !important; }
  .ink-paper .text-gray-700,
  .ink-paper .text-gray-600,
  .ink-paper .text-amber-900   { color: ${INK.inkBody} !important; }
  .ink-paper .text-gray-500    { color: ${INK.inkSoft} !important; }
  .ink-paper .text-gray-400,
  .ink-paper .text-gray-300    { color: ${INK.inkFaint} !important; }
  .ink-paper .text-temple-red  { color: ${INK.gold} !important; }
  /**
   * **金色淡底的卡片上要再亮一階。** temple-red 平常映到 INK.gold，那在紙色上
   * 沒問題；但祈福報名的加購／隨喜／供品是金色淡底（bg-temple-gold/5~/20），
   * 底一亮，12px 的金字就掉到 4.07:1。而那幾個位置放的正是**金額**——
   * 跟法會報名表那次的結論一樣，金額是整張表最不能看錯的字。
   */
  .ink-paper [class*="bg-temple-gold/"] .text-temple-red { color: ${INK.ink} !important; }
  /* 同一個理由往下延伸：金底卡是這個主題裡**最亮的背景**，淡的那兩階在上面
     都不夠（實測勾選後的供品卡上，「剩餘 3 份」只有 4.15:1）。
     在這種卡片上把 faint／soft 都提到 inkBody。 */
  .ink-paper [class*="bg-temple-gold/"] .text-gray-400,
  .ink-paper [class*="bg-temple-gold/"] .text-gray-500 { color: ${INK.inkBody} !important; }
  .ink-paper .text-temple-red\\/70 { color: ${INK.inkSoft} !important; }

  /* 框線。灰框在深底上會消失，一律換成金的細框 */
  .ink-paper .border-gray-100,
  .ink-paper .border-gray-200,
  .ink-paper .border-gray-300,
  .ink-paper .border-temple-red\\/30 { border-color: ${INK.frame} !important; }

  /* 常見問題用的是原生 <details>，樣式寫在 index.css 的 .faq-item，
     不是 Tailwind 類別——所以上面那一串後代選擇器碰不到它，要另外指名。
     不補的話整個問答區是深褐字壓在靛藍上，量到 1.12:1（等於看不見）。 */
  .ink-paper .faq-item > summary { color: ${INK.ink} !important; }
  .ink-paper .faq-item > summary:hover { color: ${INK.gold} !important; }
  .ink-paper .faq-item .faq-answer,
  .ink-paper .faq-item > div { color: ${INK.inkBody} !important; }

  /* 匯款資訊那一塊是琥珀色系（bg-amber-50 ＋ text-amber-*）。
     **底色一定要跟著換**：只換文字的話會變成金字壓在米黃底上，量到 1.34:1
     ——那是整頁最不能看不清楚的一塊（銀行代碼與帳號）。 */
  .ink-paper .bg-amber-50     { background: ${INK.btnFace} !important; }
  .ink-paper .border-amber-200 { border-color: ${INK.btnEdge} !important; }
  .ink-paper .text-amber-800  { color: ${INK.ink} !important; }
  .ink-paper .text-amber-700  { color: ${INK.inkSoft} !important; }

  /*
    導覽列的」更多」下拉與手機選單。這兩塊的字色是寫死的任意值
    （text-[#3D2800]），沒有語意類別可以蓋，上面那串後代選擇器碰不到——
    量到 1.39:1，打開就是一片看不見的字。用屬性選擇器指名。
    它們平常是收起來的，所以光看畫面不會發現；是掃全頁對比才抓到的。
  */
  .ink-paper nav [class*="text-[#3D2800]"] { color: ${INK.ink} !important; }
  .ink-paper nav [class*="bg-[#3D2800]"]   { background: ${INK.goldLine} !important; }
  .ink-paper nav [class*="bg-[#F0E9CE]"]   { background: ${INK.paperDeep} !important; }
  /* 導覽列裡的 text-temple-red 會落在金色的「目前頁」底上，用 gold 量到 4.44:1
     ——差 0.06 就過不了 AA。導覽列裡一律用最亮的那一階。 */
  .ink-paper nav .text-temple-red { color: ${INK.ink} !important; }

  /**
   * ── 寫死的色（」text-[#…]「 / 」bg-[#…]「）──
   *
   * **這是這一層最大的漏洞。** 上面那些規則對的是 Tailwind 的具名色
   * （text-gray-700、bg-white⋯），而全站有一百多處用的是方括號的任意色，
   * 它們完全繞過這一層。實測 」/urgent「 的」本服務不收取任何費用」是
   * 「text-[#5C4310]」（深褐），壓在靛藍紙上量到 **1.46:1**——等於看不見，
   * 而畫面上它只是「有點暗」，不盯著看不會發現。
   *
   * 下面只列**溫暖色系那幾個深色**（宮廟的褐與金）。刻意不寫成
   * 」[class*="text-["]「 那種萬用比對，因為會把下面兩種也一起吃掉：
   *   沐浴車的桃紅 #B01350 / #D6246B —— 那是另一個單位的品牌色。
   *   LINE 綠 #06C755、FB 藍 #1877F2 —— 社群按鈕照它們的規範走。
   * （沐浴車頁本來就在 ink-paper 之外，但規則寫窄一點，日後搬動版面才不會誤傷。）
   */
  .ink-paper .text-\\[\\#2E2A22\\],
  .ink-paper .text-\\[\\#3D2800\\],
  .ink-paper .text-\\[\\#5C1A04\\] { color: ${INK.ink} !important; }
  .ink-paper .text-\\[\\#7C5C1E\\],
  .ink-paper .text-\\[\\#5C4310\\] { color: ${INK.inkBody} !important; }
  /* #C49820 是品牌金本身。當底色時沒問題，當文字壓在卡片上只有 4.38:1——
     而法會報名表拿它寫金額（$1,200、$800），那是整張表最不能看錯的字。
     給最亮的一階 */
  .ink-paper .text-\\[\\#C49820\\] { color: ${INK.ink} !important; }

  /* 米色的區塊底：變成白色的低透明度，深淺自己跟著紙色走 */
  .ink-paper .bg-\\[\\#F5F0E8\\],
  .ink-paper .bg-\\[\\#F0E9CE\\] { background: rgba(255,255,255,.055) !important; }
  /* 帶透明度的那一版（法會報名的 sticky 表頭是 bg-[#F5F0E8]/95）。
     上面比對完整類別名，/95 是另一個類別會整個溜過去——用前綴比對一次蓋完。
     引號裡的 # 與方括號是字串內容，不用轉義 */
  .ink-paper [class*="bg-[#F5F0E8]/"],
  .ink-paper [class*="bg-[#F0E9CE]/"] { background: ${INK.paperDeep} !important; }
  /* 深褐／深金的實心塊：直接用紙的深處，才不會變成一塊突兀的咖啡色 */
  .ink-paper .bg-\\[\\#5C4310\\],
  .ink-paper .bg-\\[\\#5C441A\\],
  .ink-paper .bg-\\[\\#5C1A04\\],
  .ink-paper .bg-\\[\\#7C5C1E\\] { background: ${INK.paperDeep} !important; }

  /**
   * **金底的東西，字一定要翻成深色。**
   * 金填底（bg-[#C49820]、bg-temple-gold⋯）在米色站上配的是白字或金字，
   * 搬到青花紙上底色沒變、字也沒變，就成了金底金字。
   * 實測」登入」1.63:1、「建立共享報名表（揪團）」1.09:1、公佈欄的分類鈕 1.28:1
   * ——那是三顆**看不見的按鈕**，不是不好看而已。
   */
  .ink-paper .bg-\\[\\#C49820\\],
  .ink-paper .bg-\\[\\#A87F16\\],
  .ink-paper [class*="bg-temple-gold"]:not([class*="bg-temple-gold/"]) {
    background: ${INK.ink} !important;
    color: ${INK.paper} !important;
  }
  .ink-paper .bg-\\[\\#C49820\\] *,
  .ink-paper [class*="bg-temple-gold"]:not([class*="bg-temple-gold/"]) * { color: inherit !important; }

  /**
   * 表格（遷址方案的對照表）。原本整張表沒有任何 ink 規則，
   * 實測表頭 2.36:1、打勾 1.45:1——那張表是拿來比較各級差異的，看不見就沒用了。
   */
  .ink-paper table { color: ${INK.inkBody} !important; }
  .ink-paper th { color: ${INK.ink} !important; background: rgba(255,255,255,.05) !important; }
  .ink-paper td { border-color: ${INK.rule} !important; }

  /* 頁尾本來是 #2E2A22 的暖黑，接在靛藍下面偏棕，換成紙色的深處 */
  .ink-paper footer { background: ${INK.paperDeep} !important; }

  /* 團紋在深底上要更濃一點才看得到（同 PatternMedallion 的 onDark） */
  .ink-paper .pattern-phoenix { opacity: .26; }
  .ink-paper .pattern-dragon  { opacity: .20; }

  /*
    ── 讓青花＋泥金讀起來是」現在」而不是「廟宇網站」（廟方 2026-10-17）──

    現在這個版面會顯得舊，不是顏色的問題，是**金用得太多**：每一條框、每一顆
    圖示、每一個標題、每一節下面的菱形飾都是金的。當代的奢侈品視覺剛好相反——
    金屬色是**稀有的重音**，一個畫面只出現一兩次，其餘靠留白與線的粗細說話。

    所以這一段做四件事，每一件都是」拿掉」不是「加上」：
      1. 金框 → 極細的冷色線。框線不該是裝飾，它只是界線。
      2. 圓角與陰影 → 幾乎拉平。浮起來的圓角卡片是上一個十年的語言，
         當代編輯式版面是貼齊的平面。
      3. 每節標題下面的菱形分隔飾 → 收起來。那個符號重複了八次，
         重複的裝飾不會變高級，只會變壁紙。
      4. 小標 → 更小、更細、字距拉到 0.5em，和巨大的襯線主標形成反差。
         字級的落差才是時尚感的來源，不是多加一個圖案。

    **金沒有被拿掉，是被省下來**：留給宮壇名、主標與按鈕——那幾個地方金才有份量。
  */
  .ink-paper [class*="border-temple-gold"],
  .ink-paper [class*="border-temple-red"] { border-color: rgba(214,228,255,.14) !important; }
  .ink-paper .rounded-xl, .ink-paper .rounded-2xl, .ink-paper .rounded-lg { border-radius: 3px !important; }
  .ink-paper .shadow-sm, .ink-paper .shadow-md, .ink-paper .shadow-lg,
  .ink-paper .shadow-xl, .ink-paper .shadow-2xl { box-shadow: none !important; }
  /* 菱形分隔飾（span.w-2.h-2.rotate-45）與它兩側的短線 */
  .ink-paper section span.rotate-45 { display: none !important; }
  .ink-paper section span.w-12.h-px { width: 84px !important; opacity: .45; }
  /* 小標兩側那兩根粗短棒 → 一條細長線 */
  .ink-paper section span.w-8.h-1 { height: 1px !important; width: 56px !important; opacity: .5; }
  .ink-paper section h2.tracking-widest {
    font-weight: 400 !important;
    font-size: 11px !important;
    letter-spacing: .5em !important;
  }

  /* 表單控制項：同 /urgent 試作學到的那三件事 */
  .ink-paper input, .ink-paper textarea, .ink-paper select {
    background: ${INK.fieldFace} !important;
    border-color: ${INK.btnEdge} !important;
    color: ${INK.ink} !important;
  }
  /* placeholder 原本是 .55，在表單卡片上量到 2.31:1。法會報名的提示寫的是
     「請填國曆自動換算農曆」這種要照著填的格式，不是純裝飾，跟著提示文字走 */
  .ink-paper input::placeholder, .ink-paper textarea::placeholder { color: ${INK.inkFaint} !important; }
  .ink-paper option { background: ${INK.paperDeep}; color: ${INK.ink}; }
`;

/**
 * 古紙的紋理（2026-11-29 廟方：「天上聖母經的古代宣紙，可以更古樸一點嗎？」，
 * 同日再要求「再古樸一點，請參考故宮的古畫」→ 加了茶漬、摺痕、絹紋，底色也沉到舊絹的茶黃）。
 * 原本整頁是一塊平的 #EFE4C9，看起來像新的米色卡紙。這裡疊紋理（底色另外在 SCROLL.paper 沉成 #E2CEA6）；**底色**
 * （SCROLL.paper 與 index.html 防閃、theme-color 三處要一致，見 docs/handbook/scripture.md）：
 *
 * 1. `AGED_PAPER_TEXTURE`：細紙紋＋短而亂的纖維（太長太順會像木紋）（SVG feTurbulence，一張 360px 的圖重複鋪）。
 *    鋪在頁面容器的 background-image，**跟著內容捲動**——紋路是紙的一部分，不是貼在螢幕上。
 * 2. `AGED_PAPER_EDGES`：四邊泛黃＋幾點淡淡的霉斑（foxing），固定在螢幕上、pointer-events:none。
 *    用 multiply 疊，只會讓底下變深一點、不會蓋掉字；不透明度壓得很低，經文對比度幾乎不變。
 *
 * 都是 data URI／CSS 漸層，沒有多載任何檔案；不做動畫，手機上就是兩張靜態圖層。
 */
const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
export const AGED_PAPER_TEXTURE = [
  // 細紙紋：高頻雜訊，染成褐色、極低不透明度
  svg(`<svg xmlns='http://www.w3.org/2000/svg' width='360' height='360'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42  0 0 0 0 .30  0 0 0 0 .16  0 0 0 .11 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`),
  // 纖維：橫向拉長的低頻雜訊，像宣紙裡的草料纖維
  svg(`<svg xmlns='http://www.w3.org/2000/svg' width='360' height='360'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.05 .065' numOctaves='4' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .45  0 0 0 0 .33  0 0 0 0 .17  0 0 0 -3 1.55'/></filter><rect width='100%' height='100%' filter='url(#f)' opacity='.09'/></svg>`),
  // 茶漬：很低頻的大塊深淺（古畫的絹與紙不會均勻變黃，是一片一片的）
  svg(`<svg xmlns='http://www.w3.org/2000/svg' width='900' height='900'><filter id='m'><feTurbulence type='fractalNoise' baseFrequency='.0035' numOctaves='3' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .40  0 0 0 0 .27  0 0 0 0 .10  0 0 0 -1.6 .95'/></filter><rect width='100%' height='100%' filter='url(#m)' opacity='.16'/></svg>`),
  // 摺痕：掛軸收捲久了的橫向折線，一深一淺兩條（暗面＋受光面），隔很遠才一道
  `repeating-linear-gradient(to bottom, transparent 0, transparent 1180px, rgba(110,75,30,.10) 1180px, rgba(110,75,30,.10) 1181px, rgba(255,246,225,.22) 1181px, rgba(255,246,225,.22) 1183px, transparent 1183px, transparent 1200px)`,
  // 絹紋：極細的經緯交織，故宮的絹本畫近看就是這個
  // 經緯同強度：只有橫向較深的話，縮小顯示時會變成一條條橫紋
  'repeating-linear-gradient(0deg, rgba(90,62,25,.018) 0 1px, transparent 1px 3px)',
  'repeating-linear-gradient(90deg, rgba(90,62,25,.018) 0 1px, transparent 1px 3px)',
].join(', ');

export const AGED_PAPER_EDGES: CSSProperties = {
  position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 45, mixBlendMode: 'multiply',
  background: [
    // 霉斑：幾點不規則的淡褐，位置刻意避開正中央的經文
    'radial-gradient(circle at 8% 18%, rgba(130,88,38,.14) 0, transparent 8%)',
    'radial-gradient(circle at 93% 72%, rgba(130,88,38,.13) 0, transparent 7%)',
    'radial-gradient(circle at 86% 9%, rgba(140,98,45,.07) 0, transparent 4%)',
    'radial-gradient(circle at 12% 88%, rgba(140,98,45,.08) 0, transparent 5%)',
    // 四邊泛黃：中間留白，越靠邊越深
    'radial-gradient(ellipse 120% 95% at 50% 45%, transparent 48%, rgba(140,95,40,.26) 84%, rgba(105,70,28,.42) 100%)',
    // 整張紙再壓一層很淡的舊黃：新紙偏白，放久的紙整體都會沉一點
    'linear-gradient(rgba(190,150,90,.07), rgba(190,150,90,.07))',
  ].join(', '),
};
