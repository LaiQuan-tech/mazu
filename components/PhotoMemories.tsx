/**
 * 和聖壇的足跡：照片回顧（2026-12-06 廟方試作）。前台大標 2026-12-07 改「媽祖身邊的日子」（小標「承願而行」），後台分頁名稱仍叫「和聖壇的足跡」。
 *
 * **曬衣繩版**：一條麻繩橫過畫面，照片用木夾子夾在繩上，不分類（不標主題）
 * （廟方：「不要放在關於我們圖文的下面，然後又分三個分類，這樣會看不到」）。
 * 放在首頁「關於我們」摘要之後，只佔一張照片的高度；手機左右滑、也會慢慢自己來回飄（每張只出現一次），
 * 只有手指或滑鼠在拖的時候停，放開 1.5 秒後繼續；開了「減少動態效果」的裝置也照樣動（廟方要求）。
 * 照片與說明來自後台「和聖壇的足跡」（photo_memories 表，AdminMemoriesTab）；表還沒建或讀不到時用下面內建的 PHOTOS。
 *
 * 照片已縮到最長邊 1200px、去掉 EXIF（手機照片帶 GPS 定位），放在 public/memories/。
 * 說明文字全部是廟方小編寫的正式文字（2026-12-06），一字不改、換行照原文。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getPhotoMemories, memoryImageUrl } from '../services/supabase';

interface Memory { src: string; caption: string }

/**
 * 15 張照片，不分類（2026-12-06 廟方：「同資料夾的照片放在一起即可，不分類」）。
 * 順序照廟方同日給的「由左至右」（公益 → 過去 → 環島 → 活動）。正式來源是後台 photo_memories，這份只是讀不到時的保底。檔名的 past／charity／island／more 只是來源資料夾，畫面上不顯示。
 * caption：全部是廟方給的正式文字（2026-12-06），**一字不改、換行照原文**（畫面用 whitespace-pre，不自動折行）。
 * 廟方是「從左到右第幾張」在講，就是這個陣列的順序——**不要再調換順序**，不然對不上。
 */
const PHOTOS: Memory[] = [
  { src: '/memories/charity-3.jpg', caption: '2026年亞特盃心智障礙運動會\n熱血的一天　在這場運動會並肩一起\n將愛與溫暖傳遞給每位天使勇者' },
  { src: '/memories/charity-1.jpg', caption: '幹部們凝聚每一份善念將愛化作實際行動\n大家一起到社區發愛心物資　齊心做公益' },
  { src: '/memories/charity-4.jpg', caption: '感謝書子老師無私分享ESG 環保課題\n從認識到實踐　讓環保不只是口號\n而是生活中的每一份用心' },
  { src: '/memories/charity-2.jpg', caption: '送物資到毛小孩之家\n將每一份善心大德的愛分享出去讓善循環' },
  { src: '/memories/past-1.jpg', caption: '照片裡的人慢慢老去\n守護的信念卻一代一代留下' },
  { src: '/memories/past-4.jpg', caption: '願初心不變善緣相傳\n兩代守護\n讓這份信念與香火延續不息' },
  { src: '/memories/past-3.jpg', caption: '信仰教會我們慈悲\n而慈悲　是願意溫柔地靠近每一個人' },
  { src: '/memories/past-2.jpg', caption: '民國73年創立　前身聖鳳壇\n主祀開基天上二聖母\n慈悲濟世　護佑地方' },
  { src: '/memories/island-3.jpg', caption: '2025年環島\n我們與二媽在武嶺' },
  { src: '/memories/island-2.jpg', caption: '副壇主抱著二媽初次渡海\n迎風笑看浪花在乘風破浪中感受守護彼此的安穩力量' },
  { src: '/memories/island-1.jpg', caption: '揹著媽祖環島\n扛起的不是重量而是信仰\n每一步都是對土地最溫柔的守護' },
  { src: '/memories/more-1.jpg', caption: '傳承的不只是科儀\n更是一份敬天惜福的心' },
  { src: '/memories/more-2.jpg', caption: '一雙溫暖的手承接了歲月的虔誠\n讓信仰的香火在笑容裡代代相傳' },
  { src: '/memories/more-3.jpg', caption: '相同的信仰牽起彼此　義子女齊聚\n讓這份福氣與愛長存' },
  { src: '/memories/more-4.jpg', caption: '濟公師父\n笑看紅塵煩惱散\n一扇清風拂心安　隨緣自在皆歡喜' },
];

/**
 * 木夾子（曬衣夾）的正面。照廟方給的兩張參考照片畫（2026-12-06：「木頭小夾子，應該長這樣比較自然」
 * ＋「木頭小夾子的正面照給你看」）：
 * 正面是一整條淺色原木（不是兩根細條），中間偏下一道橫向接縫；
 * 彈簧是**銀色**鐵絲，從右側凸出一個方形的ㄈ字，不是正面的黑色彈簧圈。寬:高約 1:4。
 */
const Clothespin: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg viewBox="0 0 22 80" className={className} style={{ filter: 'drop-shadow(1px 3px 2px rgba(60,35,10,.28))', ...style }} aria-hidden="true">
    <defs>
      <linearGradient id="cp-wood" x1="0" x2="1">
        <stop offset="0" stopColor="#D8B77E" />
        <stop offset=".25" stopColor="#EED6A4" />
        <stop offset=".75" stopColor="#E9CE97" />
        <stop offset="1" stopColor="#D3AF74" />
      </linearGradient>
      <linearGradient id="cp-wire" x1="0" x2="1">
        <stop offset="0" stopColor="#8E9399" />
        <stop offset=".5" stopColor="#E4E7EA" />
        <stop offset="1" stopColor="#9EA3A8" />
      </linearGradient>
    </defs>
    {/* 銀色鐵絲：右側凸出的ㄈ字，先畫才會被木頭壓在後面 */}
    <path d="M15 30 L20.5 31 L20.5 50 L15 51" fill="none" stroke="url(#cp-wire)" strokeWidth="1.6" strokeLinejoin="round" />
    {/* 木身 */}
    <rect x="2" y="1" width="15" height="78" rx="1.4" fill="url(#cp-wood)" />
    {/* 淡淡的直木紋 */}
    <path d="M6 3 Q6.5 40 5.8 77 M10 2 Q9.4 35 10.3 78 M13.6 4 Q14 45 13.3 76" stroke="#C9A468" strokeWidth=".4" fill="none" opacity=".5" />
    {/* 中間偏下的橫向接縫 */}
    <path d="M2 47.5 L17 47.5" stroke="#B48C55" strokeWidth=".9" />
    <path d="M2 48.4 L17 48.4" stroke="#F6E3BC" strokeWidth=".5" opacity=".8" />
  </svg>
);

const svgUrl = (x: string) => `url("data:image/svg+xml,${encodeURIComponent(x)}")`;
/** 亞麻底的淡紙紋 */
const LINEN = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .45  0 0 0 0 .36  0 0 0 0 .24  0 0 0 .07 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`);
/** 麻繩的細雜毛：高頻雜訊只留深色的點 */
const JUTE_FUZZ = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='8'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.6 1.4' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .1  0 0 0 1.8 -.7'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`);

/**
 * 說明文字的手寫字：**苦累蛙圓體 TC**（Kurewa Gothic CJK TC，2026-12-07 廟方在四種裡選的；
 * 要求是「手寫體、文青、繁體、不要有漏字」）。OFL 授權、沒有保留字名，可以裁切後放在網站上；授權檔在 public/fonts/。
 *
 * 原檔 31MB 不能直接用，裁成兩個檔：
 * - `kurewa-tc-captions.woff2`（約 60KB）：目前說明用到的字＋英數標點。下面的 unicode-range 就是這些字，
 *   瀏覽器只有遇到範圍內的字才會用它。
 * - `kurewa-tc-common.woff2`（約 1.5MB）：Big5 常用字 5,401 字。**只有說明出現小檔沒有的字時瀏覽器才會下載**
 *   （例如後台新寫的說明），平常不會載。常用字以外的冷僻字退回全站的 Noto Serif TC，不會變成空白方框。
 * 說明換了很多字之後，可以照 docs/handbook/media.md 的指令重裁小檔，讓多數人不必載大檔。
 */
const CAPTION_FONT = "'Kurewa Captions', 'Kurewa Common', 'Noto Serif TC', serif";
const CAPTION_RANGE = 'U+20-7e,U+2014,U+2026,U+3000-3002,U+300c-300f,U+30fb,U+4e00,U+4e0a-4e0b,U+4e0d,U+4e16,U+4e26,U+4e2d,U+4e3b,U+4e4b,U+4e58,U+4e86,U+4e8c,U+4e9e,U+4eab,U+4eba,U+4ee3,U+4ef0,U+4efd,U+4f4d,U+4f51,U+4f5c,U+4f7f,U+4fdd,U+4fe1,U+500b,U+5011,U+505a,U+50b3,U+5100,U+5169,U+516c,U+51dd,U+51fa,U+5206,U+521d,U+5230,U+524d,U+526f,U+5275,U+529b,U+52c7,U+52d5,U+5316,U+5340,U+537b,U+53bb,U+53d7,U+53e3,U+53ea,U+540c,U+5584,U+559c,U+570b,U+571f,U+5728,U+5730,U+57fa,U+5834,U+5875,U+58c7,U+5927,U+5929,U+5973,U+5abd,U+5b50,U+5b58,U+5b69,U+5b88-5b89,U+5bb6,U+5bb9,U+5be6,U+5c07,U+5c0d,U+5c0f,U+5cf6,U+5dba,U+5e2b,U+5e74,U+5e79,U+5ef6,U+5f7c,U+5f9e,U+5faa,U+5fb7,U+5fc3,U+5ff5,U+606f,U+60b2,U+60dc,U+60f1,U+610f,U+611b,U+611f,U+6148,U+6162,U+6211,U+6247,U+624b,U+625b,U+627f,U+62b1,U+62c2,U+63a5,U+63f9,U+6559,U+6563,U+656c,U+65b9,U+662f,U+667a,U+6696,U+66f4,U+66f8,U+6700,U+6703,U+6708,U+67d4,U+6b21,U+6b61,U+6b64-6b66,U+6b72,U+6bcd,U+6bcf,U+6bdb,U+6c11,U+6c23,U+6d3b,U+6d6a,U+6d77,U+6e05,U+6e21,U+6eab,U+6fdf,U+706b,U+7121,U+7167,U+7169,U+71b1,U+7236,U+7247,U+7269,U+7279,U+727d,U+74b0,U+751f,U+7528,U+7559,U+767c,U+7684,U+7686,U+76c3,U+76ca,U+76f8,U+770b,U+7834,U+7919,U+793e,U+7940,U+7956,U+798f,U+79c1,U+79d1,U+7a69,U+7acb,U+7b11,U+7d05,U+7d66,U+7de3,U+7e8c,U+7fa9,U+8001,U+8005,U+800c,U+8056,U+805a,U+80a9,U+81ea,U+8207,U+82b1,U+8457,U+8654,U+865f,U+8840,U+884c,U+88e1,U+8a8d,U+8aa0,U+8ab2,U+8b1d,U+8b58,U+8b77,U+8b8a,U+8b93,U+8cc7,U+8d77,U+8e10,U+8eab,U+8fce,U+8fd1,U+9001,U+9019,U+904b,U+905e,U+90e8,U+90fd,U+91cd,U+91cf,U+9577,U+958b,U+969b-969c,U+96a8,U+96d9,U+9760,U+984c,U+9858,U+98a8,U+9999,U+9cf3,U+9f4a,U+ff01,U+ff05,U+ff08-ff09,U+ff0b-ff0d,U+ff0f,U+ff1a-ff1b,U+ff1d,U+ff1f,U+ff5e';
const useCaptionFont = () => useEffect(() => {
  if (document.getElementById('kurewa-caption-font')) return;
  const st = document.createElement('style'); st.id = 'kurewa-caption-font';
  st.textContent =
    `@font-face{font-family:'Kurewa Captions';src:url(/fonts/kurewa-tc-captions.woff2) format('woff2');font-display:swap;unicode-range:${CAPTION_RANGE}}` +
    `@font-face{font-family:'Kurewa Common';src:url(/fonts/kurewa-tc-common.woff2) format('woff2');font-display:swap}`;
  document.head.appendChild(st);
}, []);

/** 掛在繩上的節奏：擺動角度、照片寬度、往下垂的距離、夾子角度與位置，依序號輪替（固定，不隨機） */
const SWINGS = [-4, 3, -2, 5, -3, 2, -5, 4];
// 2026-12-06 廟方：「照片大一點」→ 手機約 2/3 螢幕寬、桌機 240～300px
// 這是「最小」寬度：說明某一行比照片寬時，相紙跟著變寬、照片也跟著放大，**文字絕不自動換行**（見 caption 那段）
/** 直式照片的相紙基準寬：比橫式窄，照片撐滿寬時才不會太高（實際寬通常由說明那一行決定） */
const PORTRAIT_W = 'min-w-[10rem] sm:min-w-[12rem]';
const WIDTHS = ['min-w-[14rem] sm:min-w-[18rem]', 'min-w-[13rem] sm:min-w-[16rem]', 'min-w-[15rem] sm:min-w-[300px]', 'min-w-[13rem] sm:min-w-[260px]', 'min-w-[14rem] sm:min-w-[18rem]'];
const DROPS = [6, 16, 2, 12, 20, 8];
const CLIP_TILTS = [-10, 8, -5, 12, -8, 4, 10];
const CLIP_X = ['44%', '56%', '40%', '52%', '60%', '47%', '54%'];

/**
 * 說明不顯示標點（2026-12-06 廟方：「照片都不要標點符號」）。後台照樣可以打標點，這裡統一拿掉：
 * 句中的換成全形空白（留住停頓），括號引號直接拿掉，行尾的不留。**換行一個都不動**（小編排的版）。
 */
export const stripCaptionPunct = (t: string): string => t.split('\n').map(line =>
  line.replace(/[「」『』（）()]/g, '').replace(/\s*[，、；：！？。,;:!?]+\s*/g, '　').replace(/　+/g, '　').replace(/^[　 ]+|[　 ]+$/g, ''),
).join('\n');

const PhotoClothesline: React.FC = () => {
  useCaptionFont();
  const [zoom, setZoom] = useState<Memory | null>(null);
  // 後台的照片（photo_memories）；讀不到（表還沒建、斷線）就用內建的 PHOTOS
  const [photos, setPhotos] = useState<Memory[]>(PHOTOS);
  useEffect(() => {
    let alive = true;
    getPhotoMemories().then(rows => {
      if (alive && rows && rows.length > 0) setPhotos(rows.map(r => ({ src: memoryImageUrl(r.imagePath), caption: r.caption })));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  /** 只會延長、不會縮短：拖曳中設了一天，慣性偵測的 800ms 不能把它蓋短 */
  const pause = (ms = 4000) => { pausedUntil.current = Math.max(pausedUntil.current, performance.now() + ms); };
  /** 放開手：從現在起算，蓋掉拖曳中的那一天 */
  const release = (ms = 1500) => { pausedUntil.current = performance.now() + ms; };

  /**
   * 一直慢慢「由左往右」移動、不停（2026-12-06）；左右滑都要無限循環——滑到最後一張接著就是第一張
   * （2026-12-07 廟方：「滑到最後一張時，要自動又變第一張」「左右滑都是」）。
   *
   * **三份照片排成一列，人永遠在中間那份**。前一版是「每張只排一次、碰到邊再把照片搬到另一頭」，但為了
   * 不打斷手機的慣性（同日另一台修的「甩一下連跳好幾張」），只在沒人捲的時候搬——結果連續快速滑幾下就滑到底。
   * 現在左右各多一整份當緩衝（手機上一份約 3,400px），怎麼滑都還有照片；停下來時把位置跳回中間那份的同一處，
   * 內容一模一樣，看不出跳。真的捲到最邊緣（< 1 份的 5%）才不等停下、立刻跳回。
   * 同一張照片的三個分身相隔一整份寬，畫面上不會同時出現兩張一樣的。左右兩份 aria-hidden、不能 Tab 到。
   */
  const COPIES = 3;
  const [portrait, setPortrait] = useState<Set<string>>(() => new Set());
  const markPortrait = (src: string) => setPortrait(prev => (prev.has(src) ? prev : new Set(prev).add(src)));
  /** 上一幀結束時 scrollLeft 該在哪；跟實際差太多就是手指或慣性在捲 */
  const lastLeft = useRef(0);
  /** 一份照片的寬（含間距）：第 n 張到第 2n 張的距離 */
  const copyWidth = (el: HTMLElement) => {
    const n = photos.length;
    const a = el.children[0] as HTMLElement | undefined, b = el.children[n] as HTMLElement | undefined;
    return a && b ? b.offsetLeft - a.offsetLeft : 0;
  };
  // 一開始（和照片換了之後）放到中間那份的開頭
  useLayoutEffect(() => {
    const el = trackRef.current; if (!el) return;
    el.scrollLeft = copyWidth(el); lastLeft.current = el.scrollLeft;
  }, [photos]);

  useEffect(() => {
    const el = trackRef.current;
    // **不看「減少動態效果」**：Android 的「移除動畫」、省電模式都會打開它，原本一開就整條不動，
    // 廟方要手機桌機都在動（2026-12-06）。每秒約 21px，比文字捲動還慢，不是會讓人不舒服的那種動畫
    if (!el || photos.length < 2) return;
    let raf = 0; let acc = 0;
    lastLeft.current = el.scrollLeft;
    /**
     * 使用者在捲的時候（含放手後的慣性）不自動移動、也不跳回中間（2026-12-07 另一台修的：程式改 scrollLeft
     * 會打斷瀏覽器的慣性，手感變成卡一下再暴衝）。用「scrollLeft 跟上一幀差多少」判斷有沒有人在捲，有就延後 800ms。
     */
    const step = () => {
      const W = copyWidth(el);
      if (W > 0) {
        if (Math.abs(el.scrollLeft - lastLeft.current) > 1.5) pause(800);
        const idle = performance.now() > pausedUntil.current;
        if (idle) {
          acc += 0.35;
          if (acc >= 1) { el.scrollLeft -= Math.floor(acc); acc -= Math.floor(acc); }
        }
        // 離開中間那份就跳回同一處：停著的時候馬上跳；在捲的時候，只有快碰到最邊緣才跳（不然會撞底）
        const max = el.scrollWidth - el.clientWidth;
        const nearEdge = el.scrollLeft < W * 0.05 || el.scrollLeft > max - W * 0.05;
        if (el.scrollLeft < W * 0.5 && (idle || nearEdge)) el.scrollLeft += W;
        else if (el.scrollLeft > W * 1.5 && (idle || nearEdge)) el.scrollLeft -= W;
        lastLeft.current = el.scrollLeft;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [photos]);

  /**
   * 放大看時按手機的「上一頁」要回到首頁、不是離開網站（2026-12-06 廟方：「android 手機點照片放大後，
   * 按預設瀏覽器回上一頁，會跳出官網」）。打開時推一筆同網址的歷史紀錄，上一頁就只是把它彈掉、關燈箱；
   * 用 X、點背景、Esc 關的時候也走 history.back()，把那一筆收回，不然歷史裡會多一筆、要按兩次才離開。
   */
  const openZoom = (m: Memory) => {
    setZoom(m);
    window.history.pushState({ ...(window.history.state ?? {}), memoryZoom: true }, '', window.location.href);
  };
  const closeZoom = () => {
    if (window.history.state?.memoryZoom) window.history.back(); else setZoom(null);
  };
  useEffect(() => {
    if (!zoom) return;
    const onPop = () => setZoom(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeZoom(); };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); };
  }, [zoom]);

  return (
    // 文青感（2026-12-06 廟方：「繩子用麻繩，都用文青的感覺」）：亞麻底色＋淡淡紙紋、英文小標、細的中文標題、
    // 偏米白的相紙、主題做成牛皮紙小標籤
    <section aria-labelledby="memories-h" className="py-10 sm:py-20 relative overflow-hidden"
      style={{ backgroundColor: '#F2ECE1', backgroundImage: LINEN }}>
      {/* 標題跟首頁其他區塊同一套（2026-12-06 廟方：「首頁的標題風格要一致」）：紅色小標夾兩條金槓 → 大標 → 金線菱形，
          抄的是 App.tsx「祀奉神尊」那段，改那邊要一起改 */}
      <div className="sr sr-up max-w-6xl mx-auto px-4 sm:px-6 text-center">
        <h2 className="text-temple-red font-serif text-lg font-bold tracking-widest mb-2 flex items-center justify-center gap-3">
          <span className="w-8 h-1 bg-temple-gold" />
          承願而行
          <span className="w-8 h-1 bg-temple-gold" />
        </h2>
        <h3 id="memories-h" className="text-4xl font-bold text-temple-dark font-serif">媽祖身邊的日子</h3>
        <div className="flex items-center justify-center gap-3 mt-3 mb-2" aria-hidden="true">
          <span className="w-12 h-px bg-temple-gold/70" />
          <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
          <span className="w-12 h-px bg-temple-gold/70" />
        </div>
        {/* 原本這裡有一行「過去的歲月・公益的腳步・隨媽祖環島」，2026-12-07 廟方要求拿掉（區塊太高） */}
      </div>

      {/* pt-10 留給夾子的上半截（2026-12-06 廟方：「木頭小夾子上半部要完整顯示」）：橫向捲動的容器會把上緣以外的東西切掉，
          夾子是往上凸出相紙的，不留空間就被切頭。繩子跟著下移 40px（19 → 59） */}
      <div className="relative mt-2">
        {/* 細麻繩（廟方：「繩子細細的就好」）：自然黃麻色、斜向撚股＋細雜毛。固定在畫面上、不跟著捲 */}
        <div aria-hidden="true" className="absolute left-0 right-0 top-[59px] h-[3px] rounded-full z-0 mourning-keep"
          style={{ backgroundImage: `${JUTE_FUZZ}, repeating-linear-gradient(118deg, #B8975F 0 1.5px, #D7BC86 1.5px 3px, #A07E4A 3px 4px, #CDAF77 4px 5.5px)`,
            boxShadow: '0 2px 2px rgba(70,50,20,.2)' }} />
        <div ref={trackRef}
          // 只有「手指或滑鼠正在拖」才停，放開 1.5 秒（讓手機慣性滑完）就繼續；滑鼠移上去、點照片放大都不停
          onPointerDown={() => pause(86_400_000)} onPointerUp={() => release()} onPointerCancel={() => release()}
          onTouchStart={() => pause(86_400_000)} onTouchEnd={() => release()} onWheel={() => pause(1500)}
          className="relative z-10 flex items-start gap-5 sm:gap-8 overflow-x-auto pt-10 pb-6 px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ overscrollBehaviorX: 'contain', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)', maskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)' }}>
          {Array.from({ length: photos.length * COPIES }, (_, i) => {
            const k = i % photos.length;   // 原本的序號：大小、角度、夾子都跟著照片走
            const m = photos[k];
            const side = Math.floor(i / photos.length) !== 1;   // 左右兩份是緩衝的分身
            return (
              <figure key={i} aria-hidden={side || undefined}
                className={`hang-photo relative shrink-0 w-max ${portrait.has(m.src) ? PORTRAIT_W : WIDTHS[k % WIDTHS.length]}`}
                style={{ marginTop: 22 + DROPS[k % DROPS.length], transform: `rotate(${SWINGS[k % SWINGS.length]}deg)`, transformOrigin: '50% 0' }}>
                {/* 夾子只夾住相紙上方的白邊（2026-12-06 廟方：「木頭夾子小一點，不要遮到照片中的人物」）：
                    寬 14／16px（高約 51／58px），往上推到下緣只吃進白邊 8px 左右 */}
                <Clothespin className="absolute -top-[47px] sm:-top-[54px] z-10 w-3.5 sm:w-4 h-auto mourning-keep"
                  style={{ left: CLIP_X[k % CLIP_X.length], transform: `translateX(-50%) rotate(${CLIP_TILTS[k % CLIP_TILTS.length]}deg)` }} />
                <button type="button" onClick={() => openZoom(m)} tabIndex={side ? -1 : undefined} aria-label={`放大看：${m.caption}`}
                  className="block w-full text-left bg-[#FBF8F1] p-2 pt-3 pb-2 rounded-[2px] shadow-[0_6px_16px_rgba(70,50,20,.18)]">
                  {/* w-0＋min-w-full：照片不參與量寬（不然 1200px 的原圖會把 w-max 的相紙撐爆），寬度只由 min-w 與說明文字決定 */}
                  {/* **照片一律撐滿相紙寬、左右只留細白邊**（2026-12-07 廟方：「直式照片的左右留白，可以跟橫式照片一樣細細的嗎？
                      這樣直式照片可能會變大，是可以接受的」）。同日稍早為了讓區塊變矮加過高度上限＋object-contain，
                      直式照片因此縮成窄窄一條、兩側露出大片相紙底色，拿掉。高度改由寬度控制：直式照片的相紙基準寬比較窄
                      （PORTRAIT_W），通常就是說明那一行的寬。照片載入時看長寬比判斷直橫（portrait） */}
                  <img src={m.src} alt={m.caption} loading="lazy" draggable={false} className="block w-0 min-w-full"
                    onLoad={e => { const im = e.currentTarget; if (im.naturalHeight > im.naturalWidth) markPortrait(m.src); }} />
                  {/* **只在小編打的換行處換行**（2026-12-06 廟方：「文字已經有小編精心排版，不要擅自換行，變更排版」）：
                      whitespace-pre＝不自動折行；一行比照片寬時，是相紙變寬，不是字被折下去 */}
                  <span className="block mt-2 text-[14px] sm:text-[15px] text-[#4A3F33] leading-relaxed tracking-wide whitespace-pre" style={{ fontFamily: CAPTION_FONT }}>{stripCaptionPunct(m.caption)}</span>
                </button>
              </figure>
            );
          })}
        </div>
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={zoom.caption}
          className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center p-4" onClick={closeZoom}>
          <button type="button" aria-label="關閉" onClick={e => { e.stopPropagation(); closeZoom(); }}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25">
            <X className="w-6 h-6" />
          </button>
          <img src={zoom.src} alt={zoom.caption} className="max-w-full max-h-[78vh] rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
          <p className="mt-4 text-white/90 text-center whitespace-pre leading-relaxed text-base sm:text-lg" style={{ fontFamily: CAPTION_FONT }}>{stripCaptionPunct(zoom.caption)}</p>
        </div>
      )}
    </section>
  );
};

export default PhotoClothesline;
