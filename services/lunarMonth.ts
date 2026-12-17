/**
 * 今天是農曆幾月（1–12，閏月回傳同一個數字）。導覽列判斷「是不是點燈季」用。
 *
 * **用瀏覽器內建的農曆，不 import lunar-javascript**（2026-12-17）：導覽列每一頁都要，
 * 為了一個月份會讓整個農曆函式庫跟著首頁下載。
 * 與 lunar-javascript 逐日比對 2026–2049 共 8766 天，只差 2 天（2027-02-06、2030-02-02，
 * 都是臘月／正月交界，兩個月都在點燈季內，不影響結果）。
 * **要精確日期的地方（生日、歲時節慶）仍要用 services/lunarCalendar.ts。**
 *
 * 很舊的瀏覽器沒有農曆曆法時，用國曆 11 月到 2 月近似。
 */
export function currentLunarMonth(date: Date = new Date()): number {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric' });
    const m = parseInt(f.format(date), 10);
    if (f.resolvedOptions().calendar === 'chinese' && m >= 1 && m <= 12) return m;
  } catch { /* 走下面的近似 */ }
  // 國曆 1 月→臘月、2 月→正月，其餘約差一個月
  return date.getMonth() || 12;
}
