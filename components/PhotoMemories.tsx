/**
 * 和聖壇的足跡：照片回顧（2026-12-06 廟方試作）。
 *
 * **曬衣繩版**：一條麻繩橫過畫面，照片用木夾子夾在繩上，不分類（不標主題）
 * （廟方：「不要放在關於我們圖文的下面，然後又分三個分類，這樣會看不到」）。
 * 放在首頁「關於我們」摘要之後，只佔一張照片的高度；手機左右滑、桌機會慢慢自己往左飄，
 * 手指或滑鼠一碰就停，放開幾秒後再繼續。開了「減少動態效果」的裝置不會自己動。
 *
 * 照片已縮到最長邊 1200px、去掉 EXIF（手機照片帶 GPS 定位），放在 public/memories/。
 * **說明文字是暫代的**：廟方說每張都有說明，但存在雲端硬碟的檔案說明欄、未登入讀不到；
 * 暫代文字只寫照片上看得到的（布條、日期戳記），不寫人名、不猜年份。給了正式文字直接換 caption。
 */
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface Memory { src: string; caption: string }

/**
 * 15 張照片，不分類（2026-12-06 廟方：「同資料夾的照片放在一起即可，不分類」）。
 * 雲端資料夾原本分過去／公益／環島三個子資料夾＋根目錄 4 張；這裡把老照片、公益、環島、活動穿插排，
 * 繩上相鄰的兩張不會是同一類。檔名的 past／charity／island／more 只是來源資料夾，畫面上不顯示。
 * caption：廟方給了正式文字的照原文（換行照原文，畫面用 whitespace-pre-line 保留），其餘仍是暫代（見檔頭）。
 * 廟方是「從左到右第幾張」在講，就是這個陣列的順序——**不要再調換順序**，不然對不上。
 */
const PHOTOS: Memory[] = [
  { src: '/memories/past-1.jpg',    caption: '早年身著黃衣的信眾，手持令旗隨香爐出巡' },
  { src: '/memories/charity-1.jpg', caption: '幹部們凝聚每一份善念將愛化作實際行動\n大家一起到社區發愛心物資，齊心做公益' },
  { src: '/memories/more-3.jpg',    caption: '信眾與志工在壇前的大合照' },
  { src: '/memories/island-1.jpg',  caption: '揹著神轎徒步前行，一步一腳印' },
  { src: '/memories/past-2.jpg',    caption: '民國 90 年 2 月，和聖壇的前身「聖鳳壇」' },
  { src: '/memories/more-1.jpg',    caption: '壇內的濟公扮相' },
  { src: '/memories/charity-2.jpg', caption: '送物資到毛小孩之家\n將每一份善心大德的愛分享出去讓善循環' },
  { src: '/memories/island-2.jpg',  caption: '捧著媽祖搭船出海' },
  { src: '/memories/past-3.jpg',    caption: '壇內長輩，一桌家常菜的溫暖' },
  { src: '/memories/more-2.jpg',    caption: '活動現場，長輩開心比個 YA' },
  { src: '/memories/charity-3.jpg', caption: '2026年亞特盃心智障礙運動會\n熱血的一天！在這場運動會並肩一起\n將愛與溫暖傳遞給每位天使勇者' },
  { src: '/memories/island-3.jpg',  caption: '環島途中，與媽祖在山頂合影' },
  { src: '/memories/past-4.jpg',    caption: '長輩與孩子，信仰在家人之間傳承' },
  { src: '/memories/more-4.jpg',    caption: '濟公與信眾' },
  { src: '/memories/charity-4.jpg', caption: '感謝書子老師無私分享ESG 環保課題\n從認識到實踐，讓環保不只是口號\n而是生活中的每一份用心' },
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

/** 掛在繩上的節奏：擺動角度、照片寬度、往下垂的距離、夾子角度與位置，依序號輪替（固定，不隨機） */
const SWINGS = [-4, 3, -2, 5, -3, 2, -5, 4];
// 2026-12-06 廟方：「照片大一點」→ 手機約 2/3 螢幕寬、桌機 240～300px
const WIDTHS = ['w-56 sm:w-72', 'w-52 sm:w-64', 'w-60 sm:w-[300px]', 'w-52 sm:w-[260px]', 'w-56 sm:w-72'];
const DROPS = [6, 16, 2, 12, 20, 8];
const CLIP_TILTS = [-10, 8, -5, 12, -8, 4, 10];
const CLIP_X = ['44%', '56%', '40%', '52%', '60%', '47%', '54%'];

const ALL = PHOTOS;

const PhotoClothesline: React.FC = () => {
  const [zoom, setZoom] = useState<Memory | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);

  // 慢慢往左飄：每幀捲 0.35px；照片排兩輪，捲過第一輪就跳回開頭，看起來是一條沒有盡頭的繩子
  useEffect(() => {
    const el = trackRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0; let acc = 0;
    const step = () => {
      if (performance.now() > pausedUntil.current) {
        acc += 0.35;
        if (acc >= 1) { el.scrollLeft += Math.floor(acc); acc -= Math.floor(acc); }
        const half = el.scrollWidth / 2;
        if (el.scrollLeft >= half) el.scrollLeft -= half;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  const pause = (ms = 4000) => { pausedUntil.current = performance.now() + ms; };

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const loop = [...ALL, ...ALL];
  return (
    // 文青感（2026-12-06 廟方：「繩子用麻繩，都用文青的感覺」）：亞麻底色＋淡淡紙紋、英文小標、細的中文標題、
    // 偏米白的相紙、主題做成牛皮紙小標籤
    <section aria-labelledby="memories-h" className="py-12 sm:py-16 relative overflow-hidden"
      style={{ backgroundColor: '#F2ECE1', backgroundImage: LINEN }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
        <p className="text-[11px] sm:text-xs tracking-[.45em] text-[#8A7458] uppercase pl-[.45em]">Memories</p>
        <h2 id="memories-h" className="mt-2 text-2xl sm:text-3xl font-medium text-[#3E3226] font-serif tracking-[.2em] pl-[.2em]">和聖壇的足跡</h2>
        <p className="mt-3 text-sm sm:text-base text-[#7A6A55] tracking-wider">過去的歲月・公益的腳步・隨媽祖環島</p>
      </div>

      <div className="relative mt-8">
        {/* 細麻繩（廟方：「繩子細細的就好」）：自然黃麻色、斜向撚股＋細雜毛。固定在畫面上、不跟著捲 */}
        <div aria-hidden="true" className="absolute left-0 right-0 top-[19px] h-[3px] rounded-full z-0 mourning-keep"
          style={{ backgroundImage: `${JUTE_FUZZ}, repeating-linear-gradient(118deg, #B8975F 0 1.5px, #D7BC86 1.5px 3px, #A07E4A 3px 4px, #CDAF77 4px 5.5px)`,
            boxShadow: '0 2px 2px rgba(70,50,20,.2)' }} />
        <div ref={trackRef}
          onPointerDown={() => pause(6000)} onWheel={() => pause()} onTouchStart={() => pause(6000)}
          onMouseEnter={() => pause(86_400_000)} onMouseLeave={() => pause(1500)} onFocus={() => pause(86_400_000)}
          className="relative z-10 flex items-start gap-5 sm:gap-8 overflow-x-auto pb-6 px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitMaskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)', maskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)' }}>
          {loop.map((m, i) => {
            const k = i % ALL.length;
            const dup = i >= ALL.length;
            return (
              <figure key={i} aria-hidden={dup || undefined}
                className={`hang-photo relative shrink-0 ${WIDTHS[k % WIDTHS.length]}`}
                style={{ marginTop: 22 + DROPS[k % DROPS.length], transform: `rotate(${SWINGS[k % SWINGS.length]}deg)`, transformOrigin: '50% 0' }}>
                {/* 夾子只夾住相紙上方的白邊（2026-12-06 廟方：「木頭夾子小一點，不要遮到照片中的人物」）：
                    寬 14／16px（高約 51／58px），往上推到下緣只吃進白邊 8px 左右 */}
                <Clothespin className="absolute -top-[47px] sm:-top-[54px] z-10 w-3.5 sm:w-4 h-auto mourning-keep"
                  style={{ left: CLIP_X[k % CLIP_X.length], transform: `translateX(-50%) rotate(${CLIP_TILTS[k % CLIP_TILTS.length]}deg)` }} />
                <button type="button" onClick={() => setZoom(m)} tabIndex={dup ? -1 : 0} aria-label={`放大看：${m.caption}`}
                  className="block w-full text-left bg-[#FBF8F1] p-2 pt-3 pb-2 rounded-[2px] shadow-[0_6px_16px_rgba(70,50,20,.18)]">
                  {/* 第二輪的 alt 也要有字：喪期灰階把 alt="" 當裝飾圖轉灰，會變成半條繩子是灰的（整個 figure 已經 aria-hidden，讀屏不會念兩次） */}
                  <img src={m.src} alt={m.caption} loading="lazy" draggable={false} className="w-full block" />
                  <span className="block mt-2 text-[13px] sm:text-sm text-[#4A3F33] leading-relaxed font-serif tracking-wide whitespace-pre-line">{m.caption}</span>
                </button>
              </figure>
            );
          })}
        </div>
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={zoom.caption}
          className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center p-4" onClick={() => setZoom(null)}>
          <button type="button" aria-label="關閉" onClick={() => setZoom(null)}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25">
            <X className="w-6 h-6" />
          </button>
          <img src={zoom.src} alt={zoom.caption} className="max-w-full max-h-[78vh] rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
          <p className="mt-4 text-white/90 text-center max-w-xl whitespace-pre-line leading-relaxed">{zoom.caption}</p>
        </div>
      )}
    </section>
  );
};

export default PhotoClothesline;
