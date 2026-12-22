/**
 * 後台「會計傳票」（廟方 2026-12-16）：新增傳票 → 日期、自動號碼、會計項目、廠商、摘要、借／貸方、金額；
 * 表格最下方借方總計、貸方總計與差異，有差異用紅字。
 *
 * - 一張傳票多筆分錄。不平衡**只提醒不擋**，廟方要的是看得到差多少。
 * - 清單的總計跟著篩選，但一律以「整張傳票」為單位篩：只留符合的那幾筆分錄，借貸一定對不起來。
 * - 已作廢的不算進總計。
 * - 可以刪除（2026-12-23 廟方：「需要能夠刪除」）：管理組、會計組才能刪，資料庫擋；作廢的也能刪。作廢＝留紀錄，刪除＝救不回來。
 */
import { rocDate, rocYear } from '../lib/roc';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Search, Trash2, X } from 'lucide-react';
import {
  getJournalEntries, getVendors, isJournalSchemaMissing, JOURNAL_SQL_HINT, saveJournalEntry, sumSide, voidJournalEntry, deleteJournalEntry,
  type JournalEntry, type JournalLine, type Vendor,
} from '../services/journal';
import { getAccountingAccounts, hasChildren, sortAccountTree, todayLocal } from '../services/vouchers';
import { AccountingAccount } from '../types';
import AdminAccountsDialog from './AdminAccountsDialog';
import JournalOpeningDialog from './JournalOpeningDialog';
import AdminVendorsDialog from './AdminVendorsDialog';

const nt = (n: number) => `NT$ ${n.toLocaleString()}`;
const inputCls = 'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red bg-white';
const NEW_VENDOR = '__new';
const NEW_ACCOUNT = '__new';

/** 借貸總計與差異，清單與編輯視窗共用 */
const Totals: React.FC<{ lines: JournalLine[] }> = ({ lines }) => {
  const debit = sumSide(lines, 'debit'), credit = sumSide(lines, 'credit'), diff = Math.abs(debit - credit);
  return (
    <div className="px-5 py-4 border-t border-gray-200 bg-gray-50/60 flex flex-wrap justify-end gap-x-8 gap-y-2 text-sm" aria-live="polite">
      <span className="text-gray-600">借方總計 <strong className="ml-1 text-base text-gray-900">{nt(debit)}</strong></span>
      <span className="text-gray-600">貸方總計 <strong className="ml-1 text-base text-gray-900">{nt(credit)}</strong></span>
      {diff === 0
        ? <span className="text-gray-600">差異 <strong className="ml-1 text-base text-gray-900">{nt(0)}</strong></span>
        : <span className="text-red-600 font-bold">差異 <span className="ml-1 text-base">{nt(diff)}</span>（{debit > credit ? '借方' : '貸方'}較多）</span>}
    </div>
  );
};

const blank = (side: JournalLine['side']): JournalLine => ({ accountId: '', vendorId: '', summary: '', side, amount: 0 });
const isBlank = (l: JournalLine) => !l.accountId && !l.vendorId && !l.summary.trim() && !l.amount;

const JournalEditor: React.FC<{
  entry: JournalEntry | null;
  entries: JournalEntry[];
  accounts: AccountingAccount[];
  vendors: Vendor[];
  reloadVendors: () => Promise<void>;
  reloadAccounts: () => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
}> = ({ entry, entries, accounts, vendors, reloadVendors, reloadAccounts, onClose, onSaved }) => {
  const [date, setDate] = useState(entry?.date ?? todayLocal());
  const [event, setEvent] = useState(entry?.event ?? '');
  /** 用過的活動名稱給建議：同一個活動打成兩種寫法，活動損益表就會拆成兩個 */
  const eventNames = useMemo(() => [...new Set(entries.filter(e => !e.isVoid).map(e => e.event).filter(Boolean))], [entries]);
  const [lines, setLines] = useState<JournalLine[]>(entry?.lines.length ? entry.lines : [blank('debit'), blank('credit')]);
  const [vendorFor, setVendorFor] = useState<number | null>(null);
  const [accountFor, setAccountFor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const readOnly = !!entry?.isVoid;

  /** 預覽用；真正的號碼在存檔時由資料庫配，兩個人同時開也不會重號。
   *  月日＋三碼（例 1209001，廟方需求表 2026-12-23），每年重新起算 */
  const nextNo = useMemo(() => {
    const prefix = date.slice(5, 7) + date.slice(8, 10);
    const max = Math.max(0, ...entries.filter(e => e.date.slice(0, 4) === date.slice(0, 4) && new RegExp(`^${prefix}\\d{3,}$`).test(e.entryNo))
      .map(e => Number(e.entryNo.slice(4)) || 0));
    return `${prefix}${String(max + 1).padStart(3, '0')}`;
  }, [date, entries]);
  /** 打代碼帶出會計項目（需求表：可用打的或下拉）。只認得能記帳、沒停用的 */
  const byCode = useMemo(() => new Map(accounts.filter(a => a.isActive && !hasChildren(accounts, a.id)).map(a => [a.code, a.id])), [accounts]);
  const codeOf = useMemo(() => new Map(accounts.map(a => [a.id, a.code])), [accounts]);

  // 有子目的只是分類標題，不能記帳；已停用的不給新選，但舊傳票用到的要留著顯示
  const options = useMemo(() => sortAccountTree(accounts).map(({ account: a, depth }) => ({
    id: a.id, active: a.isActive, ok: !hasChildren(accounts, a.id),
    label: `${'　'.repeat(depth)}${a.code} ${a.name}${a.isActive ? '' : '（停用）'}`,
  })), [accounts]);

  const set = (i: number, patch: Partial<JournalLine>) => setLines(p => p.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  /** 選會計項目時帶入它的客戶。只補空的、或換掉上一個項目帶進來的，不蓋掉手動選的 */
  const pickAccount = (i: number, accountId: string) => {
    const clientOf = (id: string) => {
      const vid = accounts.find(a => a.id === id)?.vendorId ?? '';
      return vendors.some(v => v.id === vid && v.isActive) ? vid : '';
    };
    setLines(p => p.map((l, j) => (j !== i ? l : {
      ...l, accountId, vendorId: !l.vendorId || l.vendorId === clientOf(l.accountId) ? clientOf(accountId) : l.vendorId,
    })));
  };

  // 在這裡新增的項目，等清單重抓回來（accounts 更新）才選得到、也才知道要帶哪個客戶
  const [pendingAccount, setPendingAccount] = useState<{ line: number; id: string } | null>(null);
  useEffect(() => {
    if (!pendingAccount || !accounts.some(a => a.id === pendingAccount.id)) return;
    pickAccount(pendingAccount.line, pendingAccount.id);
    setPendingAccount(null);
  }, [pendingAccount, accounts]);

  const save = async () => {
    const used = lines.filter(l => !isBlank(l));
    if (!date) { setError('請填日期'); return; }
    if (!used.length) { setError('請至少填一筆'); return; }
    const bad = lines.findIndex(l => !isBlank(l) && (!l.accountId || !Number.isInteger(l.amount) || l.amount <= 0));
    if (bad >= 0) { setError(`第 ${bad + 1} 筆還沒選會計項目，或金額不是大於 0 的整數`); return; }
    const diff = Math.abs(sumSide(used, 'debit') - sumSide(used, 'credit'));
    if (diff && !confirm(`借貸差異 ${nt(diff)}，還是要儲存嗎？`)) return;
    setBusy(true); setError('');
    try { await saveJournalEntry(entry?.id ?? null, date, used, { event }); onSaved(); onClose(); }
    catch (e: any) {
      console.error(e);
      setError(isJournalSchemaMissing(e) ? JOURNAL_SQL_HINT
        : /作廢/.test(e?.message ?? '') ? '這張傳票已經被作廢，不能修改。' : '儲存失敗，請稍後再試。');
      setBusy(false);
    }
  };
  const doVoid = async () => {
    if (!entry || !confirm(`確定作廢傳票 ${entry.entryNo}？\n\n作廢後不能復原，號碼保留、不計入總計。`)) return;
    setBusy(true);
    try { await voidJournalEntry(entry.id); onSaved(); onClose(); }
    catch (e) { console.error(e); setError('作廢失敗，請稍後再試。'); setBusy(false); }
  };
  const doDelete = async () => {
    if (!entry || !confirm(`確定刪除傳票 ${entry.entryNo}？\n\n刪除後連同所有分錄一起消失，救不回來。\n只是不想算進總計的話，用「作廢」比較安全（會留紀錄）。`)) return;
    setBusy(true);
    try { await deleteJournalEntry(entry.id); onSaved(); onClose(); }
    catch (e: any) {
      console.error(e);
      setError(/function|schema cache/i.test(e?.message ?? '') ? '資料庫還沒開通刪除，請先執行 SQL。'
        : /[\u4e00-\u9fff]/.test(e?.message ?? '') ? e.message : '刪除失敗，請稍後再試。');
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={entry ? '編輯傳票' : '新增傳票'}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl max-h-[94vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-800">{entry ? '編輯傳票' : '新增傳票'}{readOnly && <span className="ml-2 text-sm font-normal text-gray-500">已作廢</span>}</h3>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <div className="overflow-y-auto flex-1">
          <div className="px-5 py-4 flex flex-wrap gap-4">
            <label className="block"><span className="block text-sm text-gray-600 mb-1">日期</span>
              <input type="date" required value={date} disabled={readOnly} onChange={e => setDate(e.target.value)} className={inputCls} />
              <span className="block text-xs text-gray-500 mt-1">民國 {rocDate(date)}</span></label>
            <div><span className="block text-sm text-gray-600 mb-1">傳票號碼{!entry && '（自動產生）'}</span>
              <p className="py-2 font-mono text-sm text-gray-800">{entry?.entryNo ?? nextNo}</p></div>
            <label className="block flex-1 min-w-[12rem]"><span className="block text-sm text-gray-600 mb-1">活動名稱（選填）</span>
              <input list="journal-events" value={event} disabled={readOnly} onChange={e => setEvent(e.target.value)} placeholder="例如：新春點燈" className={`${inputCls} w-full`} />
              <datalist id="journal-events">{eventNames.map(n => <option key={n} value={n} />)}</datalist></label>
          </div>
          <div className="px-5 pb-4 space-y-3 lg:space-y-2">
            <div className="hidden lg:grid lg:grid-cols-[5rem_3fr_2fr_3fr_6rem_8rem_2.25rem] gap-2 text-xs text-gray-500" aria-hidden="true">
              <span>代碼</span><span>會計項目</span><span>廠商</span><span>摘要</span><span>借／貸（1／2）</span><span className="text-right">金額</span><span />
            </div>
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-2 lg:grid-cols-[5rem_3fr_2fr_3fr_6rem_8rem_2.25rem] lg:items-center gap-2 p-3 lg:p-0 rounded-xl border border-gray-200 lg:border-0">
                <input key={`${i}-${l.accountId}`} aria-label={`第 ${i + 1} 筆會計項目代碼`} placeholder="代碼" inputMode="numeric"
                  defaultValue={codeOf.get(l.accountId) ?? ''} disabled={readOnly}
                  onChange={e => { const id = byCode.get(e.target.value.trim()); if (id && id !== l.accountId) pickAccount(i, id); }}
                  className={`${inputCls} col-span-2 lg:col-span-1 min-w-0 font-mono`} />
                <select aria-label={`第 ${i + 1} 筆會計項目`} value={l.accountId} disabled={readOnly} 
                  onChange={e => (e.target.value === NEW_ACCOUNT ? setAccountFor(i) : pickAccount(i, e.target.value))}
                  className={`${inputCls} col-span-2 lg:col-span-1 min-w-0`}>
                  <option value="">選擇會計項目</option>
                  {options.filter(o => o.active || o.id === l.accountId).map(o => <option key={o.id} value={o.id} disabled={!o.ok && o.id !== l.accountId}>{o.label}</option>)}
                  <option value={NEW_ACCOUNT}>＋ 新增或編輯會計項目…</option>
                </select>
                <select aria-label={`第 ${i + 1} 筆廠商`} value={l.vendorId} disabled={readOnly}
                  onChange={e => (e.target.value === NEW_VENDOR ? setVendorFor(i) : set(i, { vendorId: e.target.value }))}
                  className={`${inputCls} col-span-2 lg:col-span-1 min-w-0`}>
                  <option value="">選擇廠商</option>
                  {vendors.filter(v => v.isActive || v.id === l.vendorId).map(v => <option key={v.id} value={v.id}>{v.name}{v.isActive ? '' : '（停用）'}</option>)}
                  <option value={NEW_VENDOR}>＋ 新增或編輯廠商…</option>
                </select>
                <input aria-label={`第 ${i + 1} 筆摘要`} placeholder="摘要" value={l.summary} disabled={readOnly} onChange={e => set(i, { summary: e.target.value })}
                  className={`${inputCls} col-span-2 lg:col-span-1 min-w-0`} />
                <select aria-label={`第 ${i + 1} 筆借貸方`} value={l.side} disabled={readOnly} onChange={e => set(i, { side: e.target.value as JournalLine['side'] })}
                  className={`${inputCls} min-w-0`}>
                  {/* 選單有焦點時打 1 選借、打 2 選貸（需求表：打1是借，打2是貸） */}
                  <option value="debit">1 借方</option><option value="credit">2 貸方</option>
                </select>
                <div className="flex items-center gap-2 lg:contents">
                  <input aria-label={`第 ${i + 1} 筆金額`} type="number" min={1} step={1} inputMode="numeric" placeholder="金額" value={l.amount || ''} disabled={readOnly}
                    onChange={e => set(i, { amount: Number(e.target.value) || 0 })} className={`${inputCls} w-full min-w-0 text-right`} />
                  <button type="button" aria-label={`刪除第 ${i + 1} 筆`} disabled={readOnly || lines.length <= 1} onClick={() => setLines(p => p.filter((_, j) => j !== i))}
                    className="p-2 shrink-0 text-gray-400 hover:text-red-600 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
            {!readOnly && (
              <button type="button" onClick={() => setLines(p => [...p, blank(sumSide(p, 'debit') > sumSide(p, 'credit') ? 'credit' : 'debit')])}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-temple-red/40 text-temple-red text-sm hover:bg-temple-red/5"><Plus className="w-4 h-4" aria-hidden="true" />新增一筆</button>
            )}
          </div>
        </div>
        <Totals lines={lines} />
        <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
          {entry && !readOnly && <button type="button" onClick={doVoid} disabled={busy} className="min-h-[40px] text-sm text-gray-500 hover:text-red-600">作廢這張傳票</button>}
          {entry && <button type="button" onClick={doDelete} disabled={busy} className="inline-flex items-center gap-1 min-h-[40px] text-sm text-red-700 font-bold hover:underline"><Trash2 className="w-4 h-4" aria-hidden="true" />刪除這張傳票</button>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50">{readOnly ? '關閉' : '取消'}</button>
            {!readOnly && <button type="button" onClick={save} disabled={busy} className="px-6 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">{busy ? '儲存中…' : '儲存'}</button>}
          </div>
        </div>
      </div>
      {accountFor !== null && (
        <AdminAccountsDialog accounts={accounts} vendors={vendors} reloadVendors={reloadVendors} onClose={() => setAccountFor(null)}
          onSaved={async id => { await reloadAccounts(); if (id) { setPendingAccount({ line: accountFor, id }); setAccountFor(null); } }} />
      )}
      {vendorFor !== null && (
        <AdminVendorsDialog vendors={vendors} onClose={() => setVendorFor(null)}
          onSaved={async id => { await reloadVendors(); if (id) { set(vendorFor, { vendorId: id }); setVendorFor(null); } }} />
      )}
    </div>, document.body);
};

const LIST_PAGE = 100;

const AdminJournalTab: React.FC = () => {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  /** 年度（西元；畫面顯示民國）。空字串＝全部 */
  const [year, setYear] = useState('');
  const [limit, setLimit] = useState(LIST_PAGE);
  const [editing, setEditing] = useState<JournalEntry | 'new' | null>(null);
  const [vendorsOpen, setVendorsOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [openingOpen, setOpeningOpen] = useState(false);
  const opening = entries.find(e => e.isOpening && !e.isVoid) ?? null;
  const openEntry = (e: JournalEntry) => (e === opening ? setOpeningOpen(true) : setEditing(e));

  const load = useCallback(async () => {
    try {
      const [e, v, a] = await Promise.all([getJournalEntries(), getVendors(), getAccountingAccounts(true)]);
      setEntries(e); setVendors(v); setAccounts(a); setState('ok');
    } catch (err) { console.error(err); setState(isJournalSchemaMissing(err) ? 'missing' : 'error'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const reloadVendors = async () => setVendors(await getVendors());
  const reloadAccounts = async () => setAccounts(await getAccountingAccounts(true));

  const accountName = useMemo(() => new Map(accounts.map(a => [a.id, `${a.code} ${a.name}`])), [accounts]);
  const vendorName = useMemo(() => new Map(vendors.map(v => [v.id, v.name])), [vendors]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(e => (!year || e.date.startsWith(year)) && (!from || e.date >= from) && (!to || e.date <= to)
      && (!q || e.entryNo.includes(q) || e.event.toLowerCase().includes(q) || e.lines.some(l =>
        [l.summary, accountName.get(l.accountId), vendorName.get(l.vendorId)].some(t => t?.toLowerCase().includes(q)))));
  }, [entries, year, from, to, search, accountName, vendorName]);
  useEffect(() => { setLimit(LIST_PAGE); }, [year, from, to, search]);
  const years = useMemo(() => [...new Set([new Date().getFullYear(), ...entries.map(e => Number(e.date.slice(0, 4)))])].filter(Boolean).sort((a, b) => b - a), [entries]);
  const live = useMemo(() => shown.filter(e => !e.isVoid).flatMap(e => e.lines), [shown]);

  if (state === 'loading') return <p className="text-center text-gray-400 py-20">讀取中…</p>;
  if (state !== 'ok') return (
    <p role="alert" className="px-4 py-3 rounded-lg bg-red-50 text-red-700 text-sm">
      {state === 'missing' ? '會計傳票的資料表還沒建立，請先到 Supabase 的 SQL Editor 執行 journal_entries.sql。' : '會計傳票讀取失敗，請重新整理。若持續發生，請確認這個帳號是管理組或財務組。'}
    </p>
  );

  const dash = <span className="admin-empty text-gray-300" aria-label="無">—</span>;
  return (
    <div>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <select value={year} onChange={e => setYear(e.target.value)} aria-label="年度" className={inputCls}>
            <option value="">全部年度</option>
            {years.map(y => <option key={y} value={String(y)}>{rocYear(y)} 年度</option>)}
          </select>
          <div className="flex flex-wrap items-center gap-1.5">
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={inputCls} aria-label="起始日期" />
            <span className="text-gray-400">～</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className={inputCls} aria-label="結束日期" />
            {(from || to) && <button onClick={() => { setFrom(''); setTo(''); }} className="text-xs text-gray-400 hover:text-gray-700 underline">清除</button>}
          </div>
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋號碼、活動、項目、廠商、摘要" className={`${inputCls} w-full pl-9`} />
          </div>
          <button onClick={() => setOpeningOpen(true)} className="px-4 py-2 rounded-lg border border-temple-red/40 text-temple-red text-sm font-medium hover:bg-temple-red/5">開帳</button>
          <button onClick={() => setAccountsOpen(true)} className="px-4 py-2 rounded-lg border border-temple-red/40 text-temple-red text-sm font-medium hover:bg-temple-red/5">會計項目</button>
          <button onClick={() => setVendorsOpen(true)} className="px-4 py-2 rounded-lg border border-temple-red/40 text-temple-red text-sm font-medium hover:bg-temple-red/5">廠商名單</button>
          <button onClick={() => setEditing('new')} className="px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] inline-flex items-center gap-1.5"><Plus className="w-4 h-4" aria-hidden="true" />新增傳票</button>
        </div>
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead><tr className="border-b border-gray-100 bg-gray-50 text-left">
              {['日期', '傳票號碼', '活動', '會計項目', '廠商', '摘要', '借方', '貸方'].map(h => (
                <th key={h} className={`px-4 py-3 font-medium text-gray-500 whitespace-nowrap ${h === '借方' || h === '貸方' ? 'text-right' : ''}`}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {!shown.length && <tr><td colSpan={8} className="text-center text-gray-400 py-16">{entries.length ? '沒有符合條件的傳票' : '還沒有傳票，按「新增傳票」開第一張'}</td></tr>}
              {shown.slice(0, limit).flatMap(e => {
                const diff = Math.abs(sumSide(e.lines, 'debit') - sumSide(e.lines, 'credit'));
                return e.lines.map((l, i) => (
                  <tr key={`${e.id}-${i}`} onClick={() => openEntry(e)}
                    className={`cursor-pointer hover:bg-gray-50/60 ${i === e.lines.length - 1 ? 'border-b border-gray-200' : ''} ${e.isVoid ? 'opacity-50 line-through' : ''}`}>
                    <td data-label="日期" className="px-4 py-2.5 text-xs text-gray-500 whitespace-nowrap">{i === 0 && rocDate(e.date)}</td>
                    <td data-label="傳票號碼" className="px-4 py-2.5 whitespace-nowrap">
                      {i === 0 && <button onClick={ev => { ev.stopPropagation(); openEntry(e); }} className="font-mono text-xs text-gray-800 hover:text-temple-red underline underline-offset-4 decoration-gray-300">{e.entryNo}</button>}
                      {/* 手機版每筆分錄是一張卡片，第二筆起也要看得出是哪張傳票 */}
                      {i > 0 && <span className="lg:hidden font-mono text-xs text-gray-500">{e.entryNo}</span>}
                      {i === 0 && e.isVoid && <span className="ml-1.5 text-xs text-gray-500">已作廢</span>}
                      {i === 0 && !e.isVoid && diff > 0 && <span className="block text-xs text-red-600">差異 {nt(diff)}</span>}
                    </td>
                    <td data-label="活動" className="px-4 py-2.5 text-gray-600">{i === 0 && (e.isOpening ? '開帳' : e.event || dash)}</td>
                    <td data-label="會計項目" className="px-4 py-2.5 text-gray-800">{accountName.get(l.accountId) ?? dash}</td>
                    <td data-label="廠商" className="px-4 py-2.5 text-gray-600">{vendorName.get(l.vendorId) ?? dash}</td>
                    <td data-label="摘要" className="px-4 py-2.5 text-gray-600">{l.summary || dash}</td>
                    <td data-label="借方" className="px-4 py-2.5 text-right font-medium text-gray-800 whitespace-nowrap">{l.side === 'debit' ? nt(l.amount) : dash}</td>
                    <td data-label="貸方" className="px-4 py-2.5 text-right font-medium text-gray-800 whitespace-nowrap">{l.side === 'credit' ? nt(l.amount) : dash}</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
        {shown.length > limit && <button onClick={() => setLimit(n => n + LIST_PAGE)} className="w-full px-4 py-3 text-sm text-temple-red hover:bg-gray-50">再顯示 {Math.min(LIST_PAGE, shown.length - limit)} 張（共 {shown.length} 張，總計已含全部）</button>}
        <Totals lines={live} />
      </div>

      {editing && <JournalEditor entry={editing === 'new' ? null : editing} entries={entries} accounts={accounts} vendors={vendors}
        reloadVendors={reloadVendors} reloadAccounts={reloadAccounts} onClose={() => setEditing(null)} onSaved={load} />}
      {openingOpen && <JournalOpeningDialog entry={opening} entries={entries} accounts={accounts} onClose={() => setOpeningOpen(false)} onSaved={load} />}
      {accountsOpen && <AdminAccountsDialog accounts={accounts} vendors={vendors} reloadVendors={reloadVendors} onClose={() => setAccountsOpen(false)} onSaved={reloadAccounts} />}
      {vendorsOpen && <AdminVendorsDialog vendors={vendors} onClose={() => setVendorsOpen(false)} onSaved={reloadVendors} />}
    </div>
  );
};

export default AdminJournalTab;
