/**
 * 「這兩位可能是同一個人」的提醒（2026-12-21 廟方：「電話、email、生日以高度重複，就可以提醒合併」）。
 * 信眾資訊（不同姓名的兩列）與會員資訊（兩個登入帳號）共用。**只提醒，一定要人按了才合併。**
 *
 * 門檻（一家人常共用電話與信箱，所以光是電話＋信箱相同不提醒）：
 *  - 姓名不同：生日相同，而且電話／信箱／LINE 至少一項相同
 *  - 姓名只是字序不同（王順文／王文順）：電話／信箱／LINE／生日 任一項相同
 *  - 姓名相同（只有會員帳號會遇到）：任一項相同；或其中一個沒留電話、又沒有互相矛盾的生日
 *
 * 規則存在 devotee_overrides，用既有的 kind，不必改資料表：
 *  - 兩個帳號算同一人：alias，name_key 是 `uid:<帳號>`（名冊用姓名當 key，不會撞到）
 *  - 不是同一人：confirm_same，name_key 是 `diff:<甲>|<乙>`
 */
import { DevoteeOverride, toBirthKey, toNameKey } from './devoteeRoster';

export interface DupSubject { id: string; name: string; phones: string[]; emails: string[]; births: string[]; lineIds: string[] }
export interface DupHint { a: string; b: string; reason: string }

const phoneKey = (s: string) => s.replace(/\D/g, '').replace(/^886/, '0');
const textKey = (s: string) => s.trim().toLowerCase();
const uniq = (xs: string[], min: number) => [...new Set(xs)].filter(x => x.length >= min);
const overlap = (a: string[], b: string[]) => a.some(x => b.includes(x));

const DIFF = 'diff:';
const UID = 'uid:';
const diffKey = (a: string, b: string) => DIFF + [a, b].sort().join('|');
export const isDiffRule = (o: DevoteeOverride) => o.nameKey.startsWith(DIFF);
export const isAccountRule = (o: DevoteeOverride) => o.kind === 'alias' && o.nameKey.startsWith(UID);
export const notSameRule = (h: DupHint, note: string): DevoteeOverride => ({ kind: 'confirm_same', nameKey: diffKey(h.a, h.b), note });
export const sameAccountRule = (from: string, to: string, note: string): DevoteeOverride => ({ kind: 'alias', nameKey: UID + from, targetKey: UID + to, note });

/** 帳號 → 同一個人的代表 key。baseKey 是原本的分組（姓名＋電話），再接上後台按過「是同一人」的 */
export function accountGrouper(rules: DevoteeOverride[], accounts: { userId: string; base: string }[]): (userId: string) => string {
  const parent = new Map<string, string>();
  const find = (k: string): string => { let c = k; while (parent.has(c)) c = parent.get(c)!; return c; };
  const join = (x: string, y: string) => { const a = find(x), b = find(y); if (a !== b) parent.set(a, b); };
  const known = new Set(accounts.map(a => UID + a.userId));
  accounts.forEach(a => { if (a.base !== UID + a.userId) join(UID + a.userId, a.base); });
  rules.filter(isAccountRule).forEach(o => { if (o.targetKey && known.has(o.nameKey) && known.has(o.targetKey)) join(o.nameKey, o.targetKey); });
  return userId => find(UID + userId);
}

export function findDuplicates(subjects: DupSubject[], rules: DevoteeOverride[]): DupHint[] {
  const dismissed = new Set(rules.filter(isDiffRule).map(o => o.nameKey));
  const list = subjects.map(s => {
    const name = toNameKey(s.name);
    return {
      id: s.id, name, letters: [...name].sort().join(''),
      phones: uniq(s.phones.map(phoneKey), 8), emails: uniq(s.emails.map(textKey), 5), lines: uniq(s.lineIds.map(textKey), 3),
      births: uniq(s.births.map(toBirthKey), 4),
    };
  });
  // 先用「有任何一項相同」分桶，只比同一桶的，人多也不必兩兩全比
  const buckets = new Map<string, number[]>();
  list.forEach((s, i) => {
    const keys = [...s.births.map(x => `b${x}`), ...(s.name ? [`n${s.letters}`] : [])];
    keys.forEach(k => buckets.set(k, [...(buckets.get(k) ?? []), i]));
  });
  const seen = new Set<string>();
  const out: (DupHint & { score: number })[] = [];
  buckets.forEach(idx => {
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) {
      const a = list[idx[x]], b = list[idx[y]];
      const key = diffKey(a.id, b.id);
      if (seen.has(key) || dismissed.has(key)) continue;
      seen.add(key);
      const contact = [
        overlap(a.phones, b.phones) && '電話', overlap(a.emails, b.emails) && '信箱', overlap(a.lines, b.lines) && 'LINE',
      ].filter((v): v is string => !!v);
      const birth = overlap(a.births, b.births);
      const same = [...contact, ...(birth ? ['生日'] : [])];
      const sameName = !!a.name && a.name === b.name;
      const swapped = !sameName && a.name.length > 1 && a.letters === b.letters;
      const birthClash = !birth && a.births.length > 0 && b.births.length > 0;
      let reason = '';
      if (sameName && same.length) reason = `姓名、${same.join('、')}相同`;
      else if (sameName && !birthClash && (!a.phones.length || !b.phones.length)) reason = '姓名相同，其中一個沒留電話';
      else if (swapped && same.length) reason = `姓名字序不同，${same.join('、')}相同`;
      else if (birth && contact.length) reason = `${same.join('、')}相同`;
      if (reason) out.push({ a: a.id, b: b.id, reason, score: same.length + (sameName || swapped ? 1 : 0) });
    }
  });
  return out.sort((p, q) => q.score - p.score).map(({ a, b, reason }) => ({ a, b, reason }));
}
