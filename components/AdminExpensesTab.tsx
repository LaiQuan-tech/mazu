/**
 * 後台「支出管理」（廟方 2026-12-15）：收入管理的另一半。
 *
 * **不另存一份資料**：支出就是支出憑證（vouchers.direction = 'expense'），這裡一筆明細一列，
 * 與收支管理頁是同一份。憑證「草稿」＝待付款、「已確認」＝已付款、作廢的不列。
 * 不分科目（廟方 2026-12-16）。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { getVouchers, updateVoucher } from '../services/vouchers';
import { VoucherRecord, NO_PROOF, isNoProof } from '../types';
import { ManualEntryDialog } from './AdminIncomeLink';
import { AdvanceDialog, UnpaidPanel, type UnpaidRow } from './AdvanceList';
import { getAdvances, type Advance } from '../services/advances';
import { rocDate } from '../lib/roc';
import VoucherEditor from './VoucherEditor';
import VoucherPrint from './VoucherPrint';

const nt = (n: number) => `NT$ ${n.toLocaleString()}`;
const dateCls = 'px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-700 outline-none focus:border-temple-red';

/** refreshKey 一變就重抓：上方的「重新整理」只管報名資料，憑證是這一頁自己抓的 */
const AdminExpensesTab: React.FC<{ refreshKey: unknown }> = ({ refreshKey }) => {
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [pay, setPay] = useState<'pending' | 'paid' | 'all' | 'owed'>('all');
  /** 代墊名單。null＝資料庫還沒開通，整個功能不顯示 */
  const [advances, setAdvances] = useState<Advance[] | null>(null);
  const [listOf, setListOf] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<VoucherRecord | null>(null);
  const [printing, setPrinting] = useState<VoucherRecord | null>(null);

  const load = useCallback(async () => {
    try {
      const [vs, as] = await Promise.all([getVouchers(), getAdvances()]);
      setVouchers(vs); setAdvances(as); setState('ok');
    } catch { setState('error'); }
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const rows = useMemo(() =>
    vouchers.filter(v => v.direction === 'expense' && v.status !== 'void').flatMap(v => v.items.map(it => ({
      id: it.id, voucher: v, date: v.voucherDate, name: it.applicant,
      summary: it.summary || v.summary, amount: it.amount, paid: v.status === 'confirmed',
    }))), [vouchers]);
  /** 日期與搜尋先套，卡片跟著這個範圍；付款狀態只影響下面的清單 */
  const scoped = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r => (!from || r.date >= from) && (!to || r.date <= to)
      && (!q || [r.name, r.summary, r.voucher.voucherNo].some(t => t.toLowerCase().includes(q))));
  }, [rows, from, to, search]);
  const advOf = useMemo(() => {
    const m = new Map<string, Advance[]>();
    for (const a of advances ?? []) m.set(a.voucherId, [...(m.get(a.voucherId) ?? []), a]);
    return m;
  }, [advances]);
  /** 還沒還的人。搜尋也找得到欠款人的名字；作廢的支出不算 */
  const owed = useMemo<UnpaidRow[]>(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter(v => v.direction === 'expense' && v.status !== 'void'
      && (!from || v.voucherDate >= from) && (!to || v.voucherDate <= to))
      .flatMap(v => (advOf.get(v.id) ?? []).filter(a => !a.paidOn)
        .map(a => ({ ...a, item: v.summary || v.items[0]?.summary || v.voucherNo, date: v.voucherDate })))
      .filter(a => !q || [a.name, a.item].some(t => t.toLowerCase().includes(q)));
  }, [vouchers, advOf, from, to, search]);
  const listVoucher = vouchers.find(v => v.id === listOf);
  const shown = scoped.filter(r => pay === 'all' || r.paid === (pay === 'paid'));
  const sum = (xs: typeof rows) => xs.reduce((s, r) => s + r.amount, 0);
  const pending = scoped.filter(r => !r.paid);
  const toggle = async (r: (typeof rows)[number]) => {
    const n = r.voucher.items.length;
    if (n > 1 && !confirm(`這張憑證有 ${n} 筆明細，會一起改成${r.paid ? '待付款' : '已付款'}，確定嗎？`)) return;
    setBusy(r.voucher.id);
    try { await updateVoucher(r.voucher.id, { ...r.voucher, status: r.paid ? 'draft' : 'confirmed' }); await load(); }
    catch { alert('更新付款狀態失敗'); } finally { setBusy(''); }
  };

  if (state === 'loading') return <p className="text-center text-gray-400 py-20">讀取中…</p>;
  if (state === 'error') return <p role="alert" className="px-4 py-3 rounded-lg bg-red-50 text-red-700 text-sm">支出讀取失敗，請重新整理。若持續發生，請確認這個帳號是管理組或財務組。</p>;

  return (
    <div className="space-y-6">
      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${advances ? 'lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {[
          { label: '待付款', value: nt(sum(pending)), note: `${pending.length} 筆`, cls: 'text-yellow-700' },
          { label: '已付款', value: nt(sum(scoped) - sum(pending)), note: '', cls: 'text-green-600' },
          { label: '全部支出', value: nt(sum(scoped)), note: '含待付款', cls: 'text-temple-red' },
          ...(advances ? [{ label: '代墊未收', value: nt(owed.reduce((s, a) => s + a.amount, 0)), note: `${new Set(owed.map(a => a.name.trim())).size} 人還沒還`, cls: 'text-red-700' }] : []),
        ].map(c => (
          <div key={c.label} className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
            <p className="text-sm text-gray-500 mb-1">{c.label}</p>
            <p className={`text-lg sm:text-2xl font-bold whitespace-nowrap ${c.cls}`}>{c.value}</p>
            {c.note && <p className="text-[11px] text-gray-400 mt-0.5">{c.note}</p>}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1">
            {([['all', '全部'], ['pending', `待付款 ${pending.length}`], ['paid', '已付款'],
              ...(advances ? [['owed', `代墊未收 ${owed.length}`] as const] : [])] as const).map(([k, label]) => (
              <button key={k} onClick={() => setPay(k)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${pay === k ? 'bg-temple-red text-white' : 'text-gray-500 hover:bg-gray-100'}`}>{label}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={dateCls} aria-label="起始日期" />
            <span className="text-gray-400">～</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className={dateCls} aria-label="結束日期" />
            {(from || to) && <button onClick={() => { setFrom(''); setTo(''); }} className="text-xs text-gray-400 hover:text-gray-700 underline">清除</button>}
          </div>
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={pay === 'owed' ? '搜尋姓名、項目' : '搜尋項目、申請人、單號'}
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-temple-red" />
          </div>
          <button onClick={() => setAdding(true)}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-temple-red text-white hover:bg-[#5C4310] whitespace-nowrap inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" aria-hidden="true" />新增支出
          </button>
        </div>
        {pay === 'owed' ? <UnpaidPanel rows={owed} onOpen={setListOf} onChanged={load} /> : <>
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead><tr className="border-b border-gray-100 bg-gray-50 text-left">
              {['日期', '項目', '申請人', '金額', '狀態', '操作'].map(h => (
                <th key={h} className={`px-5 py-3 font-medium text-gray-500 ${h === '金額' ? 'text-right' : ''}`}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={6} className="text-center text-gray-400 py-16">{rows.length ? '沒有符合條件的支出' : '還沒有支出，按「新增支出」登記第一筆'}</td></tr>
              )}
              {shown.map(r => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td data-label="日期" className="px-5 py-3 text-gray-400 whitespace-nowrap text-xs">{rocDate(r.date)}</td>
                  <td data-label="項目" className="px-5 py-3 text-gray-800 font-medium">{r.summary || <span className="admin-empty text-gray-300" aria-label="無">—</span>}</td>
                  <td data-label="申請人" className="px-5 py-3 text-gray-600 whitespace-nowrap">{r.name || <span className="admin-empty text-gray-300" aria-label="無">—</span>}</td>
                  <td data-label="金額" className="px-5 py-3 text-right font-semibold text-gray-800 whitespace-nowrap">{nt(r.amount)}</td>
                  <td data-label="狀態" className="px-5 py-3 whitespace-nowrap">{r.paid && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">已付款</span>}
                    {(() => {
                      const left = (advOf.get(r.voucher.id) ?? []).filter(a => !a.paidOn);
                      return left.length > 0 && <span className="block mt-1 text-xs text-red-700">{left.length} 人未還 {nt(left.reduce((s, a) => s + a.amount, 0))}</span>;
                    })()}</td>
                  <td data-label="操作" className="px-5 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => toggle(r)} disabled={busy === r.voucher.id}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50 ${r.paid ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-temple-red text-white hover:bg-[#5C4310]'}`}>
                        {r.paid ? '改回待付款' : '標記已付款'}
                      </button>
                      <button onClick={() => setEditing(r.voucher)} title="開啟這張支出憑證（修改、上傳發票、列印、作廢）"
                        className="px-2.5 py-1.5 rounded-lg text-xs border border-gray-200 text-gray-600 hover:bg-gray-50 font-mono inline-flex items-center gap-1">
                        {r.voucher.voucherNo}
                        {r.voucher.attachments.length > 0 && <><FileText className="w-3.5 h-3.5" aria-hidden="true" />{r.voucher.attachments.length}</>}
                      </button>
                      {advances && (
                        <button onClick={() => setListOf(r.voucher.id)} title="廟方代墊：要跟誰收、誰還了"
                          className="px-2.5 py-1.5 rounded-lg text-xs border border-gray-200 text-gray-600 hover:bg-gray-50">
                          {advOf.has(r.voucher.id) ? `代墊 ${advOf.get(r.voucher.id)!.filter(a => a.paidOn).length}/${advOf.get(r.voucher.id)!.length} 已還` : '加代墊名單'}
                        </button>
                      )}
                      {isNoProof(r.voucher.note) && <span className="text-xs text-gray-500">{NO_PROOF}</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-sm text-gray-400">共 {shown.length} 筆</p>
            <p className="text-sm font-semibold text-gray-700">篩選合計：{nt(sum(shown))}</p>
          </div>
        )}
        </>}
      </div>
      <p className="text-xs text-gray-400">點單號可以修改、上傳發票、列印傳票或作廢。</p>

      {adding && <ManualEntryDialog direction="expense" canAdvance={!!advances} onClose={() => setAdding(false)} onSaved={load} />}
      {listVoucher && <AdvanceDialog key={listVoucher.id} voucher={listVoucher} rows={advOf.get(listVoucher.id) ?? []} onClose={() => setListOf('')} onChanged={load} />}
      {editing && <VoucherEditor voucher={editing} onClose={() => setEditing(null)} onSaved={load}
        onPrint={v => { setEditing(null); setPrinting(v); }} />}
      {printing && <VoucherPrint voucher={printing} onDone={() => setPrinting(null)} />}
    </div>
  );
};

export default AdminExpensesTab;
