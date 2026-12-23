import React from 'react';

/**
 * 木夾子（曬衣夾）的正面。「媽祖身邊的日子」與首頁環島的合照共用。照廟方給的兩張參考照片畫（2026-12-06：「木頭小夾子，應該長這樣比較自然」
 * ＋「木頭小夾子的正面照給你看」）：
 * 正面是一整條淺色原木（不是兩根細條），中間偏下一道橫向接縫；
 * 彈簧是**銀色**鐵絲，從右側凸出一個方形的ㄈ字，不是正面的黑色彈簧圈。寬:高約 1:4。
 */
/** short：短 15%（首頁環島合照，2026-12-23 廟方：「短一點點」），整支等比例壓扁，鐵絲與接縫跟著移 */
const Clothespin: React.FC<{ className?: string; style?: React.CSSProperties; short?: boolean }> = ({ className, style, short }) => (
  <svg viewBox={`0 0 22 ${short ? 68 : 80}`} className={className} style={{ filter: 'drop-shadow(1px 3px 2px rgba(60,35,10,.28))', ...style }} aria-hidden="true">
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
    <g transform={short ? 'scale(1 .85)' : undefined}>
    {/* 銀色鐵絲：右側凸出的ㄈ字，先畫才會被木頭壓在後面 */}
    <path d="M15 30 L20.5 31 L20.5 50 L15 51" fill="none" stroke="url(#cp-wire)" strokeWidth="1.6" strokeLinejoin="round" />
    {/* 木身 */}
    <rect x="2" y="1" width="15" height="78" rx="1.4" fill="url(#cp-wood)" />
    {/* 淡淡的直木紋 */}
    <path d="M6 3 Q6.5 40 5.8 77 M10 2 Q9.4 35 10.3 78 M13.6 4 Q14 45 13.3 76" stroke="#C9A468" strokeWidth=".4" fill="none" opacity=".5" />
    {/* 中間偏下的橫向接縫 */}
    <path d="M2 47.5 L17 47.5" stroke="#B48C55" strokeWidth=".9" />
    <path d="M2 48.4 L17 48.4" stroke="#F6E3BC" strokeWidth=".5" opacity=".8" />
    </g>
  </svg>
);

/** 細麻繩：自然黃麻色、斜向撚股＋細雜毛（「媽祖身邊的日子」與首頁環島合照共用，給高 3px 的 div 當 style） */
export const JUTE_ROPE: React.CSSProperties = {
  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='8'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.6 1.4' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .1  0 0 0 1.8 -.7'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`)}"), repeating-linear-gradient(118deg, #B8975F 0 1.5px, #D7BC86 1.5px 3px, #A07E4A 3px 4px, #CDAF77 4px 5.5px)`,
  boxShadow: '0 2px 2px rgba(70,50,20,.2)',
};

export default Clothespin;
