/**
 * 廟方代墊款：一張支出憑證底下，誰還了、誰還沒還（2026-12-22）。
 * 資料表與權限見 supabase/migrations/voucher_advances.sql。經手人由資料庫的觸發器記。
 */
import { supabase } from './supabase';

export interface Advance {
  id: string; voucherId: string; seq: number;
  name: string; amount: number;
  /** YYYY-MM-DD；null＝還沒還 */
  paidOn: string | null;
  receivedName: string;
}
/** 收支管理用。會計組拿到的 name 是空字串 */
export interface AdvanceRepayment { id: string; voucherId: string; name: string; amount: number; paidOn: string }
export interface AdvanceDraft { name: string; qty: number; amount: number }

/** SQL 還沒跑：表或函式不存在。這時整個代墊功能收起來，支出照常能用 */
const notReady = (e: any) => ['42P01', 'PGRST205', 'PGRST202', '42883'].includes(String(e?.code));

/** null＝還沒執行 SQL */
export const getAdvances = async (): Promise<Advance[] | null> => {
  const out: Advance[] = [];
  // 一次最多回 1000 列，漏掉的話會變成「沒有人欠錢」，所以分頁抓完
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('voucher_advances').select('*').order('id').range(from, from + 999);
    if (error) { if (notReady(error)) return null; console.error('讀取代墊名單失敗:', error); throw error; }
    out.push(...(data ?? []).map((r: any) => ({
      id: r.id, voucherId: r.voucher_id, seq: Number(r.seq) || 0, name: String(r.name ?? ''),
      amount: Number(r.amount) || 0, paidOn: r.paid_on ?? null, receivedName: String(r.received_name ?? ''),
    })));
    if ((data ?? []).length < 1000) break;
  }
  return out.sort((a, b) => a.seq - b.seq);
};

export const getAdvanceRepayments = async (): Promise<AdvanceRepayment[]> => {
  const { data, error } = await supabase.rpc('list_advance_repayments');
  if (error) { if (notReady(error)) return []; console.error('讀取收回代墊款失敗:', error); throw error; }
  return ((data ?? []) as any[]).map(r => ({
    id: r.id, voucherId: r.voucher_id, name: String(r.name ?? ''), amount: Number(r.amount) || 0, paidOn: String(r.paid_on),
  }));
};

export const addAdvances = async (voucherId: string, rows: { name: string; amount: number }[], startSeq = 1): Promise<void> => {
  if (!rows.length) return;
  const { error } = await supabase.from('voucher_advances').insert(
    rows.map((r, i) => ({ voucher_id: voucherId, seq: startSeq + i, name: r.name.trim(), amount: r.amount })));
  if (error) { console.error('新增代墊名單失敗:', error); throw error; }
};

/** RLS 擋下時不會報錯、只會改到 0 列，所以要看回傳有沒有東西 */
const mustChange = (data: unknown[] | null, error: any) => {
  if (error) { console.error('更新代墊名單失敗:', error); throw error; }
  if (!data?.length) throw new Error('沒有更新到資料，可能已被別人修改');
};
export const setAdvancePaid = async (ids: string[], paidOn: string | null): Promise<void> => {
  const { data, error } = await supabase.from('voucher_advances').update({ paid_on: paidOn }).in('id', ids).select('id');
  mustChange(data, error);
};
export const updateAdvance = async (id: string, d: { name: string; amount: number }): Promise<void> => {
  const { data, error } = await supabase.from('voucher_advances').update({ name: d.name.trim(), amount: d.amount }).eq('id', id).select('id');
  mustChange(data, error);
};
export const deleteAdvance = async (id: string): Promise<void> => {
  const { data, error } = await supabase.from('voucher_advances').delete().eq('id', id).select('id');
  mustChange(data, error);
};

// ─── 名單解析與分攤 ───────────────────────────────────────────────────────

/** 從 LINE 群組貼上的接龍：「1. 陳大明 2本」「林小華x2」「王美玲+1」，沒寫數量算 1 */
export const parseNames = (text: string): { name: string; qty: number }[] =>
  // 行首的「3、」要先拿掉，不然「、」會把編號切成一個人
  text.replace(/^\s*[(（]?\d{1,3}\s*[.．、)）:：]\s*/gm, '').split(/[\n、,，;；]+/).map(line => {
    const s = line.trim().replace(/^[(（]?\d{1,3}\s*[.．、)）:：]\s*/, '').trim();
    const m = s.match(/^(.*?\D)\s*(?:[x×X*＊+＋]\s*(\d{1,3})\s*(?:本|份|件|個|套|盒|箱|組)?|(\d{1,3})\s*(?:本|份|件|個|套|盒|箱|組))$/);
    return m ? { name: m[1].trim(), qty: Number(m[2] ?? m[3]) || 1 } : { name: s, qty: 1 };
  }).filter(r => r.name && !/^\d+$/.test(r.name));

/** 依數量分攤。除不盡的零頭一元一元加給前面的人，加起來一定等於總額 */
export const splitAmount = (total: number, people: { name: string; qty: number }[]): AdvanceDraft[] => {
  const units = people.reduce((s, p) => s + p.qty, 0);
  if (!units || total <= 0) return people.map(p => ({ ...p, amount: 0 }));
  const out = people.map(p => ({ ...p, amount: Math.floor(total * p.qty / units) }));
  let left = total - out.reduce((s, p) => s + p.amount, 0);
  for (let i = 0; left > 0; i++, left--) out[i % out.length].amount += 1;
  return out;
};

/** 哪幾張支出有代墊名單：人數、總額、還沒收回。會計組也讀得到（沒有姓名） */
export interface AdvanceSummary { voucherId: string; people: number; total: number; owed: number }
export const getAdvanceSummaries = async (): Promise<AdvanceSummary[]> => {
  const { data, error } = await supabase.rpc('list_advance_vouchers');
  if (error) { if (notReady(error)) return []; console.error('讀取代墊摘要失敗:', error); throw error; }
  return ((data ?? []) as any[]).map(r => ({
    voucherId: r.voucher_id, people: Number(r.people) || 0, total: Number(r.total) || 0, owed: Number(r.owed) || 0,
  }));
};
