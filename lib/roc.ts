/** 民國日期（2026-12-23 廟方的需求表：單號與傳票都用民國年）。輸入一律是 YYYY-MM-DD */
const parts = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? { y: Number(m[1]) - 1911, mm: m[2], dd: m[3] } : null;
};
/** 115/12/09；不是日期就原樣回傳 */
export const rocDate = (iso: string): string => { const p = parts(iso); return p ? `${p.y}/${p.mm}/${p.dd}` : iso; };
/** 1151209（單號用） */
export const rocCompact = (iso: string): string => { const p = parts(iso); return p ? `${p.y}${p.mm}${p.dd}` : ''; };
/** 西元年 → 民國年 */
export const rocYear = (y: number): number => y - 1911;
