/**
 * 和聖壇的足跡：照片回顧（2026-12-06 廟方試作）。
 *
 * **曬衣繩版**：一條麻繩橫過畫面，照片用木夾子夾在繩上，不分類（不標主題）
 * （廟方：「不要放在關於我們圖文的下面，然後又分三個分類，這樣會看不到」）。
 * 放在首頁「關於我們」摘要之後，只佔一張照片的高度；手機左右滑、桌機會慢慢自己往左飄，
 * 手指或滑鼠一碰就停，放開幾秒後再繼續。開了「減少動態效果」的裝置不會自己動。
 *
 * 照片已縮到最長邊 1200px、去掉 EXIF（手機照片帶 GPS 定位），放在 public/memories/。
 * 說明文字全部是廟方小編寫的正式文字（2026-12-06），一字不改、換行照原文。
 */
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface Memory { src: string; caption: string }

/**
 * 15 張照片，不分類（2026-12-06 廟方：「同資料夾的照片放在一起即可，不分類」）。
 * 雲端資料夾原本分過去／公益／環島三個子資料夾＋根目錄 4 張；這裡把老照片、公益、環島、活動穿插排，
 * 繩上相鄰的兩張不會是同一類。檔名的 past／charity／island／more 只是來源資料夾，畫面上不顯示。
 * caption：全部是廟方給的正式文字（2026-12-06），**一字不改、換行照原文**（畫面用 whitespace-pre，不自動折行）。
 * 廟方是「從左到右第幾張」在講，就是這個陣列的順序——**不要再調換順序**，不然對不上。
 */
const PHOTOS: Memory[] = [
  { src: '/memories/past-1.jpg',    caption: '照片裡的人慢慢老去\n守護的信念卻一代一代留下' },
  { src: '/memories/charity-1.jpg', caption: '幹部們凝聚每一份善念將愛化作實際行動\n大家一起到社區發愛心物資，齊心做公益' },
  { src: '/memories/more-3.jpg',    caption: '相同的信仰牽起彼此，義子女齊聚\n讓這份福氣與愛長存' },
  { src: '/memories/island-1.jpg',  caption: '揹著媽祖環島\n扛起的不是重量而是信仰\n每一步都是對土地最溫柔的守護' },
  { src: '/memories/past-2.jpg',    caption: '民國73年創立，前身聖鳳壇\n主祀開基天上二聖母\n慈悲濟世、護佑地方' },
  { src: '/memories/more-1.jpg',    caption: '傳承的不只是科儀\n更是一份敬天惜福的心' },
  { src: '/memories/charity-2.jpg', caption: '送物資到毛小孩之家\n將每一份善心大德的愛分享出去讓善循環' },
  { src: '/memories/island-2.jpg',  caption: '副壇主抱著二媽初次渡海\n迎風笑看浪花在乘風破浪中感受守護彼此的安穩力量' },
  { src: '/memories/past-3.jpg',    caption: '信仰教會我們慈悲\n而慈悲，是願意溫柔地靠近每一個人' },
  { src: '/memories/more-2.jpg',    caption: '一雙溫暖的手承接了歲月的虔誠\n讓信仰的香火在笑容裡代代相傳' },
  { src: '/memories/charity-3.jpg', caption: '2026年亞特盃心智障礙運動會\n熱血的一天！在這場運動會並肩一起\n將愛與溫暖傳遞給每位天使勇者' },
  { src: '/memories/island-3.jpg',  caption: '2025年環島\n我們與二媽在武嶺' },
  { src: '/memories/past-4.jpg',    caption: '願初心不變善緣相傳\n兩代守護\n讓這份信念與香火延續不息' },
  { src: '/memories/more-4.jpg',    caption: '濟公師父：\n「笑看紅塵煩惱散，\n一扇清風拂心安，隨緣自在皆歡喜。」' },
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
// 這是「最小」寬度：說明某一行比照片寬時，相紙跟著變寬、照片也跟著放大，**文字絕不自動換行**（見 caption 那段）
const WIDTHS = ['min-w-[14rem] sm:min-w-[18rem]', 'min-w-[13rem] sm:min-w-[16rem]', 'min-w-[15rem] sm:min-w-[300px]', 'min-w-[13rem] sm:min-w-[260px]', 'min-w-[14rem] sm:min-w-[18rem]'];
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

      {/* pt-10 留給夾子的上半截（2026-12-06 廟方：「木頭小夾子上半部要完整顯示」）：橫向捲動的容器會把上緣以外的東西切掉，
          夾子是往上凸出相紙的，不留空間就被切頭。繩子跟著下移 40px（19 → 59） */}
      <div className="relative mt-2">
        {/* 細麻繩（廟方：「繩子細細的就好」）：自然黃麻色、斜向撚股＋細雜毛。固定在畫面上、不跟著捲 */}
        <div aria-hidden="true" className="absolute left-0 right-0 top-[59px] h-[3px] rounded-full z-0 mourning-keep"
          style={{ backgroundImage: `${JUTE_FUZZ}, repeating-linear-gradient(118deg, #B8975F 0 1.5px, #D7BC86 1.5px 3px, #A07E4A 3px 4px, #CDAF77 4px 5.5px)`,
            boxShadow: '0 2px 2px rgba(70,50,20,.2)' }} />
        <div ref={trackRef}
          onPointerDown={() => pause(6000)} onWheel={() => pause()} onTouchStart={() => pause(6000)}
          onMouseEnter={() => pause(86_400_000)} onMouseLeave={() => pause(1500)} onFocus={() => pause(86_400_000)}
          className="relative z-10 flex items-start gap-5 sm:gap-8 overflow-x-auto pt-10 pb-6 px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitMaskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)', maskImage: 'linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)' }}>
          {loop.map((m, i) => {
            const k = i % ALL.length;
            const dup = i >= ALL.length;
            return (
              <figure key={i} aria-hidden={dup || undefined}
                className={`hang-photo relative shrink-0 w-max ${WIDTHS[k % WIDTHS.length]}`}
                style={{ marginTop: 22 + DROPS[k % DROPS.length], transform: `rotate(${SWINGS[k % SWINGS.length]}deg)`, transformOrigin: '50% 0' }}>
                {/* 夾子只夾住相紙上方的白邊（2026-12-06 廟方：「木頭夾子小一點，不要遮到照片中的人物」）：
                    寬 14／16px（高約 51／58px），往上推到下緣只吃進白邊 8px 左右 */}
                <Clothespin className="absolute -top-[47px] sm:-top-[54px] z-10 w-3.5 sm:w-4 h-auto mourning-keep"
                  style={{ left: CLIP_X[k % CLIP_X.length], transform: `translateX(-50%) rotate(${CLIP_TILTS[k % CLIP_TILTS.length]}deg)` }} />
                <button type="button" onClick={() => setZoom(m)} tabIndex={dup ? -1 : 0} aria-label={`放大看：${m.caption}`}
                  className="block w-full text-left bg-[#FBF8F1] p-2 pt-3 pb-2 rounded-[2px] shadow-[0_6px_16px_rgba(70,50,20,.18)]">
                  {/* 第二輪的 alt 也要有字：喪期灰階把 alt="" 當裝飾圖轉灰，會變成半條繩子是灰的（整個 figure 已經 aria-hidden，讀屏不會念兩次） */}
                  {/* w-0＋min-w-full：照片不參與量寬（不然 1200px 的原圖會把 w-max 的相紙撐爆），寬度只由 min-w 與說明文字決定 */}
                  <img src={m.src} alt={m.caption} loading="lazy" draggable={false} className="block w-0 min-w-full" />
                  {/* **只在小編打的換行處換行**（2026-12-06 廟方：「文字已經有小編精心排版，不要擅自換行，變更排版」）：
                      whitespace-pre＝不自動折行；一行比照片寬時，是相紙變寬，不是字被折下去 */}
                  <span className="block mt-2 text-[13px] sm:text-sm text-[#4A3F33] leading-relaxed font-serif tracking-wide whitespace-pre">{m.caption}</span>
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
          <p className="mt-4 text-white/90 text-center whitespace-pre leading-relaxed text-[15px] sm:text-base">{zoom.caption}</p>
        </div>
      )}
    </section>
  );
};

export default PhotoClothesline;
