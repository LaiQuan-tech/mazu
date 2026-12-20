/** 首頁環島專區出現的期間（台灣日期）。12/21＝首頁灰階結束那天；1/24 是環島最後一天 */
const FROM = '2026-12-21';
const TO = '2027-01-24';

/** 環島專區的海色（地圖底圖的海 #90ccb8）。Hero 收邊在環島期間直接淡進這個顏色 */
export const TOUR_SEA_RGB = '144 204 184';

/**
 * 海（首頁環島）淡進下一區「媽祖身邊的日子」的亞麻底（2026-12-21 廟方：「漸層還是不太自然」「可以近一點」）。
 * **一整片漸層橫跨兩區的交界**，畫在 PhotoMemories（`afterSea`）裡、標題的下面：交界處不透明，上下兩端完全透明。
 * 兩區各畫半截試過：高度有小數時，交界會透出一條 1px 的亮線。顏色用 smoothstep，起點和終點看不出邊。
 * 交界在整片的 SPLIT 處：手機 80＋128、桌機 110＋176，改高度要維持這個比例。
 */
const SPLIT = 80 / 208;
export const SHORE = (() => {
  const sea = TOUR_SEA_RGB.split(' ').map(Number), linen = [242, 236, 225], n = 26;
  return `linear-gradient(${Array.from({ length: n + 1 }, (_, k) => {
    // 正好有一個分段落在交界（10/26＝SPLIT），那裡是不透明的
    const t = k / n, s = t * t * (3 - 2 * t), above = t <= SPLIT + 1e-9;
    // 不透明度：往上淡得快（不蓋住台灣的尾端），往下淡得慢；疊在海或亞麻上都剛好是 s 的混色
    const a = above ? Math.max(s, (t / SPLIT) ** 3) : Math.max(1 - s, (1 - t) / (1 - SPLIT));
    const mix = a < 1e-6 ? (above ? 0 : 1) : above ? s / a : 1 - (1 - s) / a;
    return `rgb(${sea.map((v, i) => (v + (linen[i] - v) * mix).toFixed(1)).join(' ')} / ${a.toFixed(3)}) ${(t * 100).toFixed(2)}%`;
  }).join(', ')})`;
})();

export const ymdTaipei = (d: Date | string = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

/**
 * 首頁要不要放環島專區：要就回「今天」，不要回 null。
 * 先看畫面用 `/?day=2026-12-25`（正式站也可以，與環島頁的 ?day= 同一個參數）。
 * 這支很小、主程式直接載；行程資料在 HomeTour 裡，期間外不會下載。
 */
export const homeTourDay = (): string | null => {
  const t = new URLSearchParams(window.location.search).get('day');
  const d = t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : ymdTaipei();
  return d >= FROM && d <= TO ? d : null;
};
