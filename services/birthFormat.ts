/**
 * 後台 Excel 的生日格式：**農曆在前、西元在括號**（廟方 2026-11-29：
 * 「所有的後台輸出 excel 表單欄位中，生日都要以農曆生日優先顯示，在括號西元生日」）。
 *
 *   民國72年6月20日（農曆五月初十）子時   →  民國72年農曆五月初十子時（西元1983年6月20日）
 *   民國68年1月5日（農曆67年臘月初八）    →  民國67年農曆臘月初八（西元1979年1月5日）
 *   民國72年農曆五月初十（舊的純農曆）     →  換算補上西元
 *   民國72年6月20日、1983-06-20（純國曆） →  換算補上農曆
 *   農曆五月初十、民國72年（不完整）       →  原樣（缺年份或日子算不出另一邊）
 *
 * 只用在匯出。畫面上的顯示與資料庫存的格式不動（存法見 BirthDatePicker 的 applySolar）。
 * 年份用「民國」是沿用全站寫法；農曆年在春節前出生的人會比國曆年少一年，所以農曆那段用農曆年。
 */
import { Lunar, Solar } from 'lunar-javascript';
import { LUNAR_MONTH_VALUES, LUNAR_DAYS } from './lunarCalendar';

const west = (y: number, m: number, d: number) => `西元${y}年${m}月${d}日`;

const lunarText = (lunarYear: number, month: number, day: number): string | null => {
  const leap = month < 0;
  const mi = Math.abs(month);
  const mn = LUNAR_MONTH_VALUES[mi - 1];
  const dn = LUNAR_DAYS[day - 1];
  if (!mn || !dn) return null;
  return `民國${lunarYear - 1911}年農曆${leap ? '閏' : ''}${mn}月${dn}`;
};

/** 國曆年月日 → 「民國X年農曆…（西元…）」；換算失敗回 null */
const fromSolar = (y: number, m: number, d: number, hour: string): string | null => {
  try {
    const l = Solar.fromYmd(y, m, d).getLunar();
    const t = lunarText(l.getYear(), l.getMonth(), l.getDay());
    return t ? `${t}${hour}（${west(y, m, d)}）` : null;
  } catch { return null; }
};

export const birthLunarFirst = (raw?: string | null): string => {
  const s = (raw ?? '').trim();
  if (!s) return '';
  const hm = s.match(/([子丑寅卯辰巳午未申酉戌亥]時)$/);
  const hour = hm ? hm[1] : '';
  const d = hour ? s.slice(0, -2).trim() : s;

  // 本站標準：民國72年6月20日（農曆五月初十）；跨年時括號內帶農曆年（農曆67年臘月初八）
  const merged = d.match(/^民國(\d+)年(\d+)月(\d+)日（農曆(?:(\d+)年)?(閏?)(.+?)月(.+?)）$/);
  if (merged) {
    const lunarRoc = merged[4] ?? merged[1];
    return `民國${lunarRoc}年農曆${merged[5]}${merged[6]}月${merged[7]}${hour}（${west(Number(merged[1]) + 1911, Number(merged[2]), Number(merged[3]))}）`;
  }

  // 舊的純農曆：民國72年農曆五月初十
  const lunarOnly = d.match(/^民國(\d+)年農曆(閏?)(.+)月(.+)$/);
  if (lunarOnly) {
    const mi = LUNAR_MONTH_VALUES.indexOf(lunarOnly[3]) + 1;
    const di = LUNAR_DAYS.indexOf(lunarOnly[4]) + 1;
    if (mi > 0 && di > 0) {
      try {
        const sol = Lunar.fromYmd(Number(lunarOnly[1]) + 1911, lunarOnly[2] ? -mi : mi, di).getSolar();
        return `${d}${hour}（${west(sol.getYear(), sol.getMonth(), sol.getDay())}）`;
      } catch { /* 日子不存在（例如那年沒有三十）就原樣 */ }
    }
    return s;
  }

  // 純國曆：民國72年6月20日、1983-06-20、1983/6/20
  const roc = d.match(/^民國(\d+)年(\d+)月(\d+)日$/);
  if (roc) return fromSolar(Number(roc[1]) + 1911, Number(roc[2]), Number(roc[3]), hour) ?? s;
  const iso = d.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) return fromSolar(Number(iso[1]), Number(iso[2]), Number(iso[3]), hour) ?? s;

  return s;
};
