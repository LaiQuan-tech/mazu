/** 首頁環島專區出現的期間（台灣日期）。12/21＝首頁灰階結束那天；1/24 是環島最後一天 */
const FROM = '2026-12-21';
const TO = '2027-01-24';

/** 環島專區的海色（地圖底圖的海 #90ccb8）。Hero 收邊在環島期間直接淡進這個顏色 */
export const TOUR_SEA_RGB = '144 204 184';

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
