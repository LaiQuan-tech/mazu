/**
 * 開帳：一次填入各會計項目的前期數字，存成一張開帳傳票（廟方 2026-12-16）。
 * - 每個項目只填一個數字，借貸由類別決定：資產、費用在借方，負債、權益、收入在貸方。負數就記到另一邊。
 * - 有效的開帳傳票只有一張（資料庫擋），再按「開帳」就是修改它。
 * - 報表把開帳傳票當成「期初」，不算進本期發生額（journalReports.ts）。
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { isJournalSchemaMissing, JOURNAL_SQL_HINT, saveJournalEntry, sumSide, voidJournalEntry, type JournalEntry, type JournalLine } from '../services/journal';
import { hasChildren, todayLocal } from '../services/vouchers';
import { ACCOUNT_CLASSES, classOf, type AccountClass } from '../services/journalReports';
import { AccountingAccount } from '../types';

const inputCls = 'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red bg-white';
const DEBIT_SIDE: AccountClass[] = ['asset', 'expense'];
const nt = (v: number) => `NT$ ${v.toLocaleString()}`;

const JournalOpeningDialog: React.FC<{
  entry: JournalEntry | null;
  entries: JournalEntry[];
  accounts: AccountingAccount[];
  onClose: () => void;
  onSaved: () => void;
}> = ({ entry, entries, accounts, onClose, onSaved }) => {
  const [date, setDate] = useState(entry?.date ?? `${todayLocal().slice(0, 4)}-01-01`);
  const signOf = (id: string) => {
    const cls = classOf(accounts.find(a => a.id === id)?.code ?? '');
    return cls && DEBIT_SIDE.includes(cls) ? 1 : -1;
  };
  const [amounts, setAmounts] = useState<Record<string, string>>(() => {
    const net: Record<string, number> = {};
    entry?.lines.forEach(l => { net[l.accountId] = (net[l.accountId] ?? 0) + (l.side === 'debit' ? l.amount : -l.amount) * signOf(l.accountId); });
    return Object.fromEntries(Object.entries(net).map(([k, v]) => [k, String(v)]));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 不能記帳（有子目）或停用的不列；但開帳傳票裡已經有數字的要留著，不然一存就不見了
  const usable = accounts.filter(a => amounts[a.id] || (a.isActive && !hasChildren(accounts, a.id)))
    .sort((a, b) => a.code.localeCompare(b.code));
  const lines: JournalLine[] = usable.flatMap(a => {
    const v = Number(amounts[a.id] || 0) * signOf(a.id);
    return v ? [{ accountId: a.id, vendorId: '', summary: '開帳', side: v > 0 ? 'debit' as const : 'credit' as const, amount: Math.abs(v) }] : [];
  });
  const debit = sumSide(lines, 'debit'), credit = sumSide(lines, 'credit'), diff = Math.abs(debit - credit);

  /** 開帳日之前的傳票，金額已經含在開帳數字裡，兩邊都算就重複了 */
  const early = entries.filter(e => !e.isVoid && !e.isOpening && date && e.date < date).length;

  const save = async () => {
    if (!date) { setError('請選開帳日期'); return; }
    if (lines.some(l => !Number.isInteger(l.amount))) { setError('金額要是整數'); return; }
    if (!lines.length) { setError('請至少填一個項目'); return; }
    if (diff && !confirm(`借貸差異 ${nt(diff)}，資產負債表會不平衡。還是要儲存嗎？`)) return;
    setBusy(true); setError('');
    try { await saveJournalEntry(entry?.id ?? null, date, lines, { event: '', opening: true }); onSaved(); onClose(); }
    catch (e: any) {
      console.error(e);
      setError(isJournalSchemaMissing(e) ? JOURNAL_SQL_HINT : e?.code === '23505' ? '已經有一張開帳傳票了，請重新整理後再修改。' : '儲存失敗，請稍後再試。');
      setBusy(false);
    }
  };
  const doVoid = async () => {
    if (!entry || !confirm('確定作廢開帳傳票？\n\n作廢後不能復原，可以再按「開帳」重新填。')) return;
    setBusy(true);
    try { await voidJournalEntry(entry.id); onSaved(); onClose(); }
    catch (e) { console.error(e); setError('作廢失敗，請稍後再試。'); setBusy(false); }
  };

  const section = (cls: AccountClass) => {
    const list = usable.filter(a => classOf(a.code) === cls);
    return (
      <section key={cls} className="mb-5">
        <h4 className="text-sm font-bold text-gray-800 mb-1">{ACCOUNT_CLASSES[cls].label}</h4>
        {!list.length && <p className="text-sm text-gray-400">還沒有這一類的會計項目，請先到「會計項目」新增（{ACCOUNT_CLASSES[cls].hint}）。</p>}
        {list.map(a => (
          <label key={a.id} className="flex items-center gap-3 py-1">
            <span className="flex-1 min-w-0 text-sm text-gray-700"><span className="font-mono mr-2">{a.code}</span>{a.name}</span>
            <input type="number" step={1} inputMode="numeric" aria-label={`${a.code} ${a.name} 前期金額`} placeholder="0" value={amounts[a.id] ?? ''}
              onChange={e => setAmounts(p => ({ ...p, [a.id]: e.target.value }))} className={`${inputCls} w-36 sm:w-44 text-right`} />
          </label>
        ))}
      </section>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="開帳">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[94vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-800">開帳{entry && <span className="ml-2 text-sm font-normal text-gray-500">{entry.entryNo}</span>}</h3>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <div className="overflow-y-auto flex-1 px-5 py-4">
          <label className="inline-block mb-2"><span className="block text-sm text-gray-600 mb-1">開帳日期</span>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} /></label>
          <p className="text-sm text-gray-500 mb-4">填這一天開始之前，各項目原本的餘額。沒有的留空。</p>
          {early > 0 && <p role="alert" className="-mt-2 mb-4 text-sm text-red-600">這一天之前已經有 {early} 張傳票，會跟開帳數字重複計算。請改開帳日期，或把那些傳票作廢。</p>}
          {(['asset', 'liability', 'equity'] as AccountClass[]).map(section)}
          <details open={lines.some(l => ['income', 'expense'].includes(classOf(accounts.find(a => a.id === l.accountId)?.code ?? '') ?? ''))}>
            <summary className="cursor-pointer text-sm text-temple-red mb-3">年中才開帳：填今年到開帳日之前的收入與費用</summary>
            {(['income', 'expense'] as AccountClass[]).map(section)}
          </details>
        </div>
        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/60 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm" aria-live="polite">
          <span className="text-gray-600">借方 <strong className="text-gray-900">{nt(debit)}</strong></span>
          <span className="text-gray-600">貸方 <strong className="text-gray-900">{nt(credit)}</strong></span>
          <span className={diff ? 'text-red-600 font-bold' : 'text-gray-600'}>差異 {nt(diff)}</span>
          {diff > 0 && <span className="w-full text-right text-xs text-gray-500">差額通常是以前累積下來的餘絀，請填到權益的項目。</span>}
        </div>
        <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
          {entry && <button type="button" onClick={doVoid} disabled={busy} className="text-sm text-gray-400 hover:text-red-600">作廢開帳</button>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50">取消</button>
            <button type="button" onClick={save} disabled={busy} className="px-6 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">{busy ? '儲存中…' : '儲存'}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
};

export default JournalOpeningDialog;
