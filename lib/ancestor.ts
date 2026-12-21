/**
 * 以先人名義護持（遷址募款，2026-12-22 廟方）。前台表單、後台感謝狀、寄信三邊共用。
 * 存在 donations.gender；感謝狀的稱謂用「善靈」、不用「大德」。
 */
export const ANCESTOR_GENDERS = ['先人（男）', '先人（女）'];
export const isAncestor = (gender?: string | null): boolean => (gender ?? '').startsWith('先人');

const SPIRIT = '善靈';
/** 感謝狀快照只有姓名一欄，稱謂直接接在後面：「王大明　善靈」。列印、電子版、LINE 都讀同一份快照 */
export const spiritName = (name: string): string => `${name}　${SPIRIT}`;
/** 快照的姓名拆成「姓名」與「稱謂」 */
export const certName = (name: string): { name: string; honor: string } => {
  const m = name.match(/^(.+?)[\s　]+善靈$/);
  return m ? { name: m[1], honor: SPIRIT } : { name, honor: '大德' };
};
