/**
 * 會計傳票（借貸分錄）與廠商名單的資料存取。資料表見 supabase/migrations/journal_entries.sql。
 * 與收支管理的憑證（services/vouchers.ts）是兩套：憑證記一筆收或支，傳票記借貸兩邊。
 * 只有會計組與管理組讀寫得到（RLS，2026-12-19 起財務組收回，見 admin_roles_finance_2026_12.sql）。
 */
import { supabase } from './supabase';

export type JournalSide = 'debit' | 'credit';
export interface Vendor { id: string; name: string; contact: string; taxId: string; phone: string; note: string; isActive: boolean }
export interface JournalLine { accountId: string; vendorId: string; summary: string; side: JournalSide; amount: number }
/** event＝活動名稱（空字串＝沒有）；isOpening＝開帳傳票（前期數字），有效的只會有一張 */
export interface JournalEntry { id: string; entryNo: string; date: string; isVoid: boolean; event: string; isOpening: boolean; lines: JournalLine[] }

/** SQL 還沒跑：表或函式不存在 */
export const isJournalSchemaMissing = (e: any): boolean =>
  ['42P01', 'PGRST205', 'PGRST202', 'PGRST200'].includes(e?.code);

export const JOURNAL_SQL_HINT = '資料庫還沒更新，請先到 Supabase 的 SQL Editor 執行 journal_events_opening.sql。';

/** PostgREST 一次最多回 1000 列，傳票會一直累積，所以分頁抓完——少抓的話總計會默默算錯 */
const PAGE = 1000;
export const getJournalEntries = async (): Promise<JournalEntry[]> => {
  const out: JournalEntry[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('journal_entries').select('*, journal_lines(*)')
      .order('entry_date', { ascending: false }).order('entry_no', { ascending: false }).range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []).map((r: any): JournalEntry => ({
      id: r.id, entryNo: r.entry_no, date: r.entry_date, isVoid: r.status === 'void',
      event: r.event_name ?? '', isOpening: r.is_opening === true,
      lines: [...(r.journal_lines ?? [])].sort((a: any, b: any) => a.seq - b.seq).map((l: any): JournalLine => ({
        accountId: l.account_id, vendorId: l.vendor_id ?? '', summary: l.summary ?? '', side: l.side, amount: Number(l.amount) || 0,
      })),
    })));
    if ((data ?? []).length < PAGE) return out;
  }
};

/** id 為 null＝新增。號碼由資料庫配，單頭與分錄同一個交易。回傳傳票號碼。opening 只在新增時有作用 */
export const saveJournalEntry = async (
  id: string | null, date: string, lines: JournalLine[], opt: { event: string; opening?: boolean },
): Promise<string> => {
  const { data, error } = await supabase.rpc('save_journal_entry', {
    p_id: id, p_date: date, p_event: opt.event.trim() || null, p_opening: opt.opening ?? false,
    p_lines: lines.map(l => ({ account_id: l.accountId, vendor_id: l.vendorId, summary: l.summary, side: l.side, amount: l.amount })),
  });
  if (error) throw error;
  return String((data as any)?.[0]?.entry_no ?? '');
};

/** 真的刪掉（2026-12-23 廟方：「需要能夠刪除」）：只有管理組、會計組，分錄一起刪，救不回來。
 *  要先跑 finance_items_delete_2026_12.sql。回傳被刪的號碼 */
export const deleteJournalEntry = async (id: string): Promise<string> => {
  const { data, error } = await supabase.rpc('delete_journal_entry', { p_id: id });
  if (error) throw error;
  return String(data ?? '');
};

/** 作廢：留紀錄、號碼保留、不計入總計 */
export const voidJournalEntry = async (id: string): Promise<void> => {
  const { error } = await supabase.from('journal_entries').update({ status: 'void', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
};

export const getVendors = async (): Promise<Vendor[]> => {
  const { data, error } = await supabase.from('vendors').select('*').order('name');
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id, name: r.name, contact: r.contact ?? '', taxId: r.tax_id ?? '', phone: r.phone ?? '', note: r.note ?? '', isActive: r.is_active !== false,
  }));
};

export const saveVendor = async (id: string | null, v: Omit<Vendor, 'id'>): Promise<string> => {
  const row = { name: v.name.trim(), contact: v.contact.trim() || null, tax_id: v.taxId.trim() || null, phone: v.phone.trim() || null, note: v.note.trim() || null, is_active: v.isActive };
  const q = id ? supabase.from('vendors').update(row).eq('id', id) : supabase.from('vendors').insert(row);
  const { data, error } = await q.select('id').single();
  if (error) throw error;
  return data.id as string;
};

export const sumSide = (lines: JournalLine[], side: JournalSide): number =>
  lines.reduce((s, l) => s + (l.side === side ? l.amount : 0), 0);
