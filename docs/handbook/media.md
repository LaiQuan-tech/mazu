# 照片、影片、素材

> 2026-11-26 自 CLAUDE.md 原文搬來，未改寫。「上一條／下面」等字眼依原順序；`原 L` 是搬移前行號。

<!-- 原 L72-112 -->
- **首頁 Hero 正下方有一支影片，2026-11-09 起由後台「多媒體管理」設定**（原本叫「照片管理」，同一個分頁改名）。
  存在 `site_settings` 的 `home_video_id`／`_heading`／`_title`／`_author`／`_cover`，不用 migration。
  讀寫在 `services/supabase.ts` 的 `getHomeVideo()`／`saveHomeVideo()`，後台元件是 `components/AdminHomeVideoSection.tsx`。
  資料庫沒有 `home_video_id` 時整組退回 `DEFAULT_HOME_VIDEO`（下面那支進香回顧），所以沒設定過的話首頁跟以前一模一樣。
  **封面在後台存檔那一刻從 i.ytimg.com 抓進 `site-images/home-video/`**，信眾載首頁時不向 Google 要任何東西（VideoFacade 的原則）；
  抓不到才退回直連 i.ytimg.com，後台會提示廟方重存一次。保底那一支仍用 public/ 預先做好的封面（`homeVideoCover()` 決定走哪一條）。
  標題與拍攝者用 YouTube oEmbed 自動帶入（有開 CORS）。**刻意沒有「隱藏影片」開關**：拿掉影片區，Hero 的收邊色 `HERO_FADE_RGB` 就對不上下一區（見下面那條）。
  **已知限制：Shorts（直式）也貼得進去，但首頁的框是 16:9**，封面會被裁成中間一條，播放器也是橫的。
  **影片下方是 IG 最新四則**（2026-11-09，`components/InstagramStrip.tsx` ＋ `api/ig.ts`）。清單與縮圖都經 `api/ig` 從我們的網域送出，信眾瀏覽器不連 IG；縮圖只收貼文 id、不收網址（防 SSRF，同 `api/si.ts`）。
  **權杖**：第一次放 Vercel 的 `IG_ACCESS_TOKEN`（不加 VITE_），之後 `api/ig` 每 7 天自己續期、寫進 Supabase 的 `app_secrets`（`supabase/migrations/app_secrets.sql`，RLS 開、零政策，只有 service role 讀得到；**不可以放 site_settings，那張 anon 讀得到**）。表沒建也能跑，但 60 天後權杖過期。
  沒權杖／過期／IG 掛了 → 回空清單 → 整排連同「追蹤」鈕都不畫。帳號網址用後台「社群」的 IG 那一欄，清空也整排不畫。**本機 `vite dev` 不跑 `api/`，一定看不到這一排**；驗法是 esbuild 打包後 stub fetch 跑（同 notify-confirm）。
  抓 8 則、過濾掉 permalink 不是 instagram.com 的、取 4 則（少於 4 則就取偶數，手機 2×2 不空格）。
  以下是 2026-10-24 那支影片當初的紀錄（`HOME_VIDEO` 常數已移除，改叫 `DEFAULT_HOME_VIDEO`）。
  **刻意不放進 Hero**——廟方問的是「hero 左邊的空間可不可以放」，桌機確實空著（量過：
  字標右緣 100px 到最左那尊濟公的 547px 之間有 447×550 的空白），但**手機上沒有那個空間**：
  三尊神尊橫跨整個寬度（x −6 到 381），字標下緣 151 到神尊頂端 372 之間只剩一條 221px 的橫帶，
  而 16:9 的影片在 375px 寬就是 193px 高，等於整個卡死在主神的冠帽上面。
  何況 Hero 換過三輪才定在「不動」，放一顆播放鈕上去是往反方向走。
  放在 Hero 正下方是「首頁最上面」的誠實版本：捲一下就看到，也不必動 Hero 那層疊放順序。
  **代價量過**：手機整區 442px（0.54 屏），首頁 7,605 → 8,075px（9.4 → 9.9 屏）。
  **插進來的同時要改 `HERO_FADE_RGB`，這件事當時漏了**（廟方 2026-10-25 回報「hero 跟影片的漸層切到很突兀」）：
  Hero 底部那道收邊淡進的顏色必須等於**它下一個區塊的底色**，而影片區一插進來，
  下一區就從公佈欄（`bg-white`）變成影片區（`bg-temple-bg` #F5F0E8）。沒改的結果是
  Hero 收邊淡進純白、底下卻是米色，交界多出一條白帶——金箔與米色本來銜接得很好，
  那條白帶才是「突兀」的來源，不是漸層長度的問題（128px／手機 88px 都沒動過）。
  **這個相依靠註解提醒已經失敗兩次**（第一次是公佈欄改白底），所以 2026-10-25 加了
  一支只在開發模式跑的檢查：比對 Hero 收邊色與下一區實際算出來的底色，不一致就在
  console 印一行指名要改哪個常數。正式站不跑、只讀樣式不動畫面。
  **所以動首頁區塊順序或底色時，開著 `npm run dev` 看一眼 console 就知道有沒有踩到。**
  **影片一律走 `components/VideoFacade.tsx`**（2026-10-24 從 ShowerPage 抽出來共用）：
  預設只畫封面、按下去才載 iframe，網域用 `youtube-nocookie`。首頁與 /shower 共用這一支，
  各頁自己的只有配色與圖說。封面自己存 `public/`，由
  `scripts/build-shower-covers.js --prefix=home-video- --width=1280 <id>` 產生，
  **檔名要加進 `vite.config.ts` 的 `HERO_FILES`**。
  **播放鈕的兩個顏色都要用方括號寫死**：青花紙主題會把 `.bg-white` 壓成
  `rgba(255,255,255,.07)`（鈕直接消失），也會把 `text-temple-red` 映成泥金——
  泥金壓在米白的鈕上實測只有 **2.17:1**，三角形幾乎看不見。現在是
  `bg-[#FDFBF7]` ＋ `text-[#6B4A14]`，兩個都不在 inkTheme 的名單上，量到 7.77:1。
  **區塊大標與封面上的字刻意不同**：封面印的是片頭設計「薪火相傳　承前啟後」，
  大標寫「2025 進香回顧」——前者是美術，後者是這一區的名字（同 ShowerPage 那條）。
  拍攝者（拾九影像創作）要標出來，不是我們自己拍的。

<!-- 原 L400-400 -->
- **神尊去背（`scripts/build-hero-assets.cjs`＋`scripts/cutout-lib.cjs`）**：廟方給新照片時跑這支就好，用法寫在檔頭（sharp 裝在暫存資料夾，別寫進 package.json）。**輸出目錄可用第一個參數指定，驗證改動時務必指到暫存目錄**——預設會直接覆蓋 `public/`，而現在那三張是廟方給的去背圖、不是這支產的。作法是「顏色判定＋從四邊長進來的連通元件＋斷細頸」，不是單純的色鍵。兩個踩過的坑：(1) **sharp 對單通道 raw 做 `blur()` 會自動升成 3 通道**，沒接 `.toColourspace('b-w')` 拿回來的 buffer 長度是 3 倍，alpha 會整片錯位；(2) 不要用 sharp 的 `trim()` 裁透明邊界——它比的是 RGB，而透明處的 RGB 還留著原始背景，會裁到莫名其妙的範圍，自己算 bbox 再 `extract()`。原則：**寧可留一點背景也不要咬掉神尊**（Hero 底是金色，殘留的黃牆幾乎看不出來，缺一塊袍子很明顯）。實際咬過頭的兩個原因：(1) **形態學開運算（fgOpen）會刪掉細長突出物**——濟公手上的法器、帽尖、冠帽流蘇都是這樣消失的，已經拿掉不再使用；(2) **顏色門檻抓太鬆**：白背板實測 s 只有 0.03–0.04，用 s<0.18 會把神尊身上的銀線繡、珍珠、淺色布一起判成背景。灰背板改用色相切（背板偏藍 h≈205，神尊是暖色 h≈42）比用亮度安全得多。驗收要用 `-tmp-mask.png` 這種**未裁切的全幅遮罩**疊回原圖看，拿裁切後的 PNG 去對位會因為 bbox 不對稱產生假的「被咬掉」。

<!-- 原 L414-416 -->
- **`public/` 的圖換了，信眾會看到舊圖（`vite.config.ts` 的 `__HERO_V__`）**：Vite 只幫 `import` 進來的資產加指紋，`public/` 底下的檔名永遠一樣。線上回應本來就是 `cache-control: public, max-age=0, must-revalidate`，**但那是請求不是保證**——只要瀏覽器記憶體快取／CDN／公司 proxy 有一層沒照做就餵舊圖。最難察覺的是**混搭**：2026-09-02 首頁同時出現舊的二媽與新的三媽，而那兩版剛好是同一尊，看起來就是兩尊一模一樣的神像並排。
  作法是建置時算內容雜湊注入 `__HERO_V__`，網址變成 `/hero-sanma.webp?v=2651625a`，內容一改雜湊就變＝換了網址。**換圖不需要手動改版號**（會忘記的東西不要交給人記）。新增會替換的 `public/` 圖檔時，把檔名加進 `vite.config.ts` 的 `HERO_FILES`，前端用 `heroSrc('檔名')` 取網址。
  `index.html` 的 preload 由 `transformIndexHtml` plugin 補同一個版號——**兩邊不一致等於預載了另一個網址，白預載一次**。

<!-- 原 L575-577 -->
- **EXIF 方向（`shrinkImage`，`services/supabase.ts`）**：`createImageBitmap(file)` 沒有傳 `{ imageOrientation: 'from-image' }`，方向完全交給瀏覽器預設值。2026-09-26 拿一張 `Orientation=6` 的手機直拍照（儲存 3088×2316、應顯示 2316×3088）實測，現行 Chromium **三種寫法都回 2316×3088**（連 `'none'` 都無效），`uploadBulletinImage` 輸出 1200×1600 是正的——所以**現代瀏覽器上沒有壞**。但這是靠瀏覽器預設值，不是靠程式；真要保險就把那個參數補上。
  另外注意 `shrinkImage` 有四條早退路徑會**原檔直傳、EXIF 原封不動**（GIF、`createImageBitmap` 失敗、縮放比為 1 且 ≤800KB、壓完比原檔大），那些檔案的方向是靠瀏覽器渲染 `<img>` 時處理的。
  **還有五支上傳完全沒走 `shrinkImage`**（`uploadSiteImage`／`uploadHeroSlide`／`uploadScriptureImage`／`uploadBlessingImage`／`uploadLampImage`），改 `shrinkImage` 只會影響公佈欄、神尊、修復專案、關於我們這四支。

- **和聖壇的足跡（照片回顧，2026-12-06 試作）**：`components/PhotoMemories.tsx`（default export 是 `PhotoClothesline`）。**現況是首頁「關於我們」摘要之後的一條曬衣繩**：**不分類、不標主題**（廟方：「同資料夾的照片放在一起即可，不分類」；15 張＝三個子資料夾 11 張＋根目錄 4 張 more-1～4，穿插排），手機左右滑、會慢慢自己往左飄（rAF 每幀 0.35px，照片排兩輪、捲過一輪跳回，碰到就停幾秒；減少動態效果的裝置不動）。過程：先放 /about 段落後加三分頁 → 廟方「這樣會看不到」→ 改曬衣繩。第二輪的照片 alt 也要有字，不然喪期灰階會把它們轉灰。風格是文青（廟方：「繩子用麻繩，都用文青的感覺」）：亞麻底 #F2ECE1＋淡紙紋、英文小標 MEMORIES、細中文標題、細的黃麻撚股繩（3px，廟方：「繩子細細的就好」；斜向條紋＋細雜毛雜訊）、米白相紙 #FBF8F1；繩與標籤 mourning-keep。以下是較早的版本紀錄：廟方的 Google 雲端資料夾分「過去／公益／環島」三個子資料夾，照片用 sharp（裝在暫存資料夾，同 build-og-hero.js 的作法）縮到最長邊 1200px、**去掉 EXIF（手機照片帶 GPS）**，存 `public/memories/{past,charity,island}-N.jpg`。版面是「釘在牆上的照片」（同日廟方：「活潑一點，像手動圖釘照片，歪歪斜斜，大大小小」）：白邊拍立得＋木夾子（同日再改：「如果改用 wooden clamp 木夾子呢」；`Clothespin` 是內嵌 SVG，mourning-keep 保留木頭色；廟方：「夾子也會歪歪斜斜，人沒辦法做出都是筆直的」→ 每個夾子自己的角度與左右位置 CLIP_TILTS／CLIP_X，不跟照片同步）。夾子造型照廟方給的參考照片重畫（「木頭小夾子，應該長這樣比較自然」＋正面照）：**正面是一整條淺色原木、中間偏下一道橫向接縫、銀色鐵絲從右側凸出ㄈ字**；**夾子只夾相紙上方白邊、不可遮到照片**（廟方：「木頭夾子小一點，不要遮到照片中的人物」）：寬 14／16px、top -47／-54px、相紙上白邊 pt-3，實測夾子下緣都在照片上緣之上。**夾子上半截要完整**（廟方：「木頭小夾子上半部要完整顯示」）：橫向捲動的容器會切掉上緣以外的東西，所以捲動軌道 pt-10、繩子跟著放在 top 59px（第一版畫成正面黑色彈簧圈，是側面的樣子，不對），角度／寬度／上下錯位依序號輪替（TILTS／SIZES／OFFSETS，**固定不隨機**，重畫才不會跳），滑過轉正浮起（index.css 的 .pin-photo）。照片不裁切，點了放大。
  - **正式說明陸續換上**（2026-12-06 起廟方「從左到右第幾張」口述）：15 張已全部換成正式說明（廟方說的「18」是第 3 張大合照的筆誤：其他號碼都對上了，只剩第 3 張，內容「義子女齊聚」也對得上），換行照原文。**說明只在小編打的換行處換行、絕不自動折行**（廟方：「文字已經有小編精心排版，不要擅自換行，變更排版，不然小編會很生氣」）：caption 用 whitespace-pre，相紙 w-max＋min-w（一行比照片寬就是相紙變寬、照片跟著放大），照片 w-0 min-w-full 不參與量寬（不然 1200px 原圖會撐爆）。燈箱說明同樣 whitespace-pre。**PHOTOS 陣列的順序就是廟方講的編號，不要調換**。照片同日加大（手機 208～240px、桌機 256～300px）。
  - （已過時：全部換成正式文字了）原本的暫代說明：廟方說每張都有說明，但在雲端硬碟的檔案說明欄、未登入讀不到；暫代文字只寫照片上看得到的（布條、日期戳記），不寫人名、不猜年份。給了正式文字直接改 THEMES 裡的 caption。
  - 「過去」第 2 張照片拍到「聖鳳壇」匾額＝和聖壇前身（關於我們的沿革有寫），日期戳記 90 2 13。
  - 照片有 alt，喪期灰階會自動保留原色。之後照片多了，可以考慮改由後台上傳（同神尊、關於我們）。

- **和聖壇的足跡：後台管理＋去標點＋不重複**（2026-12-06 廟方：「照片都不要標點符號，重複的照片移除」「後台幫我建上這些照片與文字的功能」）：
  - 資料表 `photo_memories`（supabase/migrations/photo_memories.sql，帶入現有 15 張、說明已去標點；還原檔 photo_memories_rollback.sql）。`image_path` 以 `/` 開頭＝網站內建（public/memories），否則是 site-images bucket 的 `memories/…`（前台走 /si/）。RLS：anon 只讀 is_visible、管理員 is_admin() 全權。
  - 後台「網站內容 → 和聖壇的足跡」（`AdminMemoriesTab`）：上傳（多張）、說明（離開欄位存、換行照打）、上下移（＝繩上左右順序）、顯示／隱藏、刪除（上傳的連 storage 檔一起刪）。**新上傳的先隱藏**，寫好說明再打開。上傳一定重新編碼（`addPhotoMemory`：shrinkImage 遇到小檔會原檔上傳、帶著 GPS，這裡強制再轉一次 JPEG）。
  - 前台 `stripCaptionPunct()` 一律拿掉標點：句中換全形空白、括號引號刪掉、行尾不留，**換行不動**。後台照樣可以打標點。
  - 不再排兩輪做無限循環（看起來每張重複出現）：改成飄到底停 2.5 秒再往回飄。
  - **SQL 已執行**（2026-12-06，以 anon 讀回 15 筆確認）。同日廟方給了新的「由左至右」順序（公益 → 過去 → 環島 → 活動），內建保底的 PHOTOS 已同步；資料庫那邊用一段 UPDATE sort_order（依 image_path 對應，先斷言 15 張）調整，之後改順序請直接在後台用上下箭頭。
  - **放大看時按 Android 的上一頁會離開網站**（同日廟方回報）：開燈箱時 `history.pushState({memoryZoom:true})` 同網址，popstate 就只關燈箱；X、點背景、Esc 也走 history.back() 收回那一筆（X 要 stopPropagation，不然連背景一起觸發、退兩次）。**本機測不了**：localhost 不是正式網域，popstate 時 App 會把根路徑判成法會報名頁；要在 heshengtan.tw 上測。
  - **後台分頁一開始沒人看得到**（同日廟方問「後台有管理介面嗎」才發現）：新增 Tab 除了 AdminDashboard 的 Tab 型別、allNavItems、分組、render，**還要加進 types.ts 的 ROLE_ALLOWED_TABS**，不然選單過濾掉、任何角色都看不到。已補 admin、staff。
  - **一直由左往右移動、不停**（2026-12-06 廟方：「手機、桌機都要慢慢從左向右移動，點大圖回來後，要繼續移動，輪播不要停」）：照片視覺上往右走（scrollLeft 遞減，每幀 0.35px），不回頭。**無限輪播但每張只出現一次**：最左邊碰到時把最後一張搬到最前面（`start` 轉動順序），useLayoutEffect 同一刻補 scrollLeft＝那張寬＋gap，看不出跳動；使用者手動滑到最右邊則反向搬。每張的大小、角度、夾子照「原本的序號」k 取，不跟著轉。只有拖曳中暫停（pointerdown／touchstart，放開 1.5 秒後繼續）；滑鼠移上去、點照片放大都不停。**不看 prefers-reduced-motion**：Android 的「移除動畫」、省電模式都會開它，原本一開整條不動（內建瀏覽器面板也開著它，所以本機看起來一直不動）。
  - **照片高度上限**（2026-12-07 廟方：「和聖壇的足跡感覺不需要這麼高」）：整條繩的高度由最高那張決定，一張直式照片就撐到 430px。img 加 max-h-[190px] sm:max-h-[230px]＋object-contain，超過的縮進框內置中、兩側露相紙底色，不裁切。手機整區 708→607px、桌機 810→724px。
  - **小標改「承願而行」**（2026-12-07 廟方，原「照片回顧」）。
  - **手機一甩會連跳好幾張**（2026-12-07 廟方：「反應延遲產生的鈍感與快速彌補」）：原本「碰到邊就搬一張」不受暫停限制，慣性把捲軸推到邊時每幀都搬、程式改 scrollLeft 又打斷慣性。改成每幀比對 scrollLeft 與上一幀留下的位置，差超過 1.5px 就當作有人在捲（慣性沒有 touch 事件）、延後 800ms，暫停中不搬照片也不動 scrollLeft。`pause` 只延長不縮短，放手用 `release`。
  - **標題跟首頁其他區塊一致**（2026-12-06 廟方：「首頁的標題風格要一致」）：拿掉英文 MEMORIES，改成「照片回顧」紅色小標＋兩條金槓、大標「和聖壇的足跡」（text-4xl bold）、金線菱形，抄 App.tsx「祀奉神尊」那段。
  - 本機看後台上傳的照片會破圖：vite dev 的 /si 代理讀 process.env.VITE_SUPABASE_URL，dev server 沒載入就指到 localhost。正式站正常（實測 /si/memories/… 200）。
  - **照片一律撐滿相紙寬、左右只留細白邊**（2026-12-07 廟方：「直式照片的左右留白，可以跟橫式照片一樣細細的嗎？這樣直式照片可能會變大，是可以接受的」）：同日稍早（另一台）為了讓區塊變矮加了 max-h＋object-contain，直式照片縮成窄條、兩側露出大片相紙底色，拿掉。直式照片（載入時 naturalHeight > naturalWidth 判斷）相紙基準寬改窄的 PORTRAIT_W（10／12rem），實際寬通常是說明那一行。實測每張照片與相紙內緣距離 0；最高的直式（揹著媽祖環島）約 357px，區塊比加高度上限前高一些，廟方說可以接受。
  - **左右滑動要循環、不要滑到底跳回上一頁**（2026-12-07 廟方：「左右滑動可以循環嗎？因為很容易倒底跳出回上一頁」）：① 沒人在捲時把位置維持在中段，兩側各留 `edge`＝max(1.5×可視寬, 600px)（不超過 max/2−40）的照片當緩衝，用力甩一次撞不到邊；在捲的時候照舊不搬照片（另一台同日修的「甩動不連跳」保留）。② 捲動軌道加 `overscroll-behavior-x: contain`（行內 style），就算碰到邊，多出來的滑動也不會被 Chrome 當成上一頁手勢。實測甩到最右／最左後 2 秒內自動回到中段。
  - **滑到最後一張接著第一張、左右都循環**（2026-12-07 廟方：「滑到最後一張時，要自動又變第一張」「左右滑都是」）：前一版「碰到邊才把照片搬到另一頭、而且捲動中不搬」，連續快滑幾下還是會滑到底。改成**三份照片排一列、人在中間那份**（取代 start 輪轉），左右各一整份當緩衝（手機一份約 3,800px）；停下來時跳回中間那份的同一處（內容一樣看不出跳），真的捲到最邊緣 5% 內才不等停下立刻跳。左右兩份 aria-hidden、tabIndex -1，alt 照留（喪期灰階）。實測連續往右滑 22,000px（五輪以上）0 次卡在底，畫面上不會同時出現兩張一樣的。
  - **說明文字改手寫風字型「苦累蛙圓體 TC」**（2026-12-07 廟方：「照片下面的說明文字，可以用手寫體，要文青風格，繁體字，不要有漏字」，比較霞鶩小賴／辰宇落雁體／苦累蛙圓體後選 C）。來源 github.com/max32002/kurewa-gothic（OFL，授權檔 `public/fonts/Kurewa-Gothic-OFL.txt`）。**日文字型不要用**：部分漢字會變成日本字形。
    原檔 9～31MB 不能直接放，切成兩份：`public/fonts/kurewa-tc-captions.woff2`（約 59KB，現有說明用到的字＋ASCII＋標點）與 `kurewa-tc-common.woff2`（約 1.5MB，Big5 常用字 A440–C67E＋說明用字）。`PhotoMemories.tsx` 的 `@font-face` 把小檔標上 `unicode-range`（`CAPTION_RANGE`），瀏覽器平常只下載小檔；**後台新打的說明有小檔沒有的字，就自動多抓大檔**，不會缺字（實測新增「歲」「平」時大檔自動載入）。大檔也沒有的罕用字退回 Noto Serif TC。
    **說明大改後重切小檔**（不重切也不會漏字，只是多載 1.5MB）：把所有說明的字存成 chars.txt，然後
    `pyftsubset KurewaGothicCjkTc-Regular.ttf --text-file=chars.txt --unicodes=U+0020-007E,U+3000-303F,U+FF00-FFEF --flavor=woff2 --no-hinting --layout-features='*' --output-file=public/fonts/kurewa-tc-captions.woff2`
    （pyftsubset 在 fonttools，woff2 要 `pip install fonttools brotli`），**再把 `CAPTION_RANGE` 換成同一組字的 unicode-range**，兩邊不一致會讓小檔有的字也去抓大檔。

- **換新版 logo**（2026-12-12 廟方：「換 logo 跟 favicon」）：新檔（上方珠簾 8 串，原本 7 串；透明底 681×706）覆蓋 `public/logo.png`，再跑 `scripts/build-icons.js` 重產 favicon.ico／favicon-32／icon-96／apple-touch-icon／icon-192／icon-512（@napi-rs/canvas 裝在暫存資料夾、把 node_modules 路徑當參數，用法在檔頭）。檔名都沒變，所以程式、index.html、結構化資料的 logo 網址都不用改。Google 搜尋結果的小圖示要等它重新抓，通常幾天到幾週。
