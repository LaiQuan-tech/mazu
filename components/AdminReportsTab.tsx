/**
 * 後台「會計報表」（廟方 2026-12-16）：由會計傳票產生資產負債表、綜合損益表、活動損益表、試算表、分類帳、廠商明細表，可列印。
 * 資產負債表只有資產、負債、權益，綜合損益表只有收入、費用（廟方同日指定）。
 * 計算全在 services/journalReports.ts，這裡只負責畫。
 * 表格刻意不用 .admin-table：那個樣式在窄寬度會變成卡片，A4 列印也算窄寬度。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { getJournalEntries, getVendors, isJournalSchemaMissing, type JournalEntry, type Vendor } from '../services/journal';
import { getAccountingAccounts, todayLocal } from '../services/vouchers';
import {
  ACCOUNT_CLASSES, balanceSheet, classOf, eventSummary, incomeStatement, ledger, toPostings, trialBalance, unbalancedEntries, vendorSummary,
  type AccountAmount, type AccountClass, type ReportAccount,
} from '../services/journalReports';
import { AccountingAccount } from '../types';

type Report = 'balance' | 'income' | 'event' | 'trial' | 'ledger' | 'vendor';
const REPORTS: { key: Report; label: string }[] = [
  { key: 'balance', label: '資產負債表' }, { key: 'income', label: '綜合損益表' }, { key: 'event', label: '活動損益表' },
  { key: 'trial', label: '試算表' }, { key: 'ledger', label: '分類帳' }, { key: 'vendor', label: '廠商明細表' },
];
/** 負數用括號，會計慣例 */
const n = (v: number) => (v < 0 ? `(${(-v).toLocaleString()})` : v.toLocaleString());
/** 借方為正的餘額 → 「1,000 借」 */
const side = (v: number) => (v === 0 ? '0' : `${Math.abs(v).toLocaleString()} ${v > 0 ? '借' : '貸'}`);
const roc = (d: string) => `${Number(d.slice(0, 4)) - 1911} 年 ${Number(d.slice(5, 7))} 月 ${Number(d.slice(8, 10))} 日`;
const inputCls = 'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red bg-white';
const th = 'px-3 py-2 text-left font-medium text-gray-600 whitespace-nowrap border-b border-gray-300';
const td = 'px-3 py-1.5 text-gray-800';
const num = 'text-right tabular-nums whitespace-nowrap';

const Section: React.FC<{ title: string; rows: AccountAmount[]; extra?: [string, number][]; totalLabel: string; total: number }> =
  ({ title, rows, extra = [], totalLabel, total }) => (
    <tbody>
      <tr><th colSpan={2} className="px-3 pt-4 pb-1 text-left font-bold text-gray-900">{title}</th></tr>
      {rows.map(r => <tr key={r.account.id}><td className={`${td} pl-7`}>{r.account.label}</td><td className={`${td} ${num}`}>{n(r.amount)}</td></tr>)}
      {extra.map(([label, v]) => <tr key={label}><td className={`${td} pl-7`}>{label}</td><td className={`${td} ${num}`}>{n(v)}</td></tr>)}
      {!rows.length && !extra.length && <tr><td colSpan={2} className={`${td} pl-7 text-gray-400`}>無</td></tr>}
      <tr className="border-t border-gray-300 font-bold"><td className={td}>{totalLabel}</td><td className={`${td} ${num}`}>{n(total)}</td></tr>
    </tbody>
  );
const GrandTotal: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <tbody><tr className="border-y-2 border-gray-800 font-bold"><td className={`${td} py-2.5`}>{label}</td><td className={`${td} ${num} py-2.5`}>{n(value)}</td></tr></tbody>
);
const Diff: React.FC<{ label: string; value: number }> = ({ label, value }) => (value === 0 ? null
  : <p role="alert" className="mt-3 text-right text-sm font-bold text-red-600">{label}，差異 NT$ {Math.abs(value).toLocaleString()}</p>);

const AdminReportsTab: React.FC = () => {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const today = todayLocal();
  const year = Number(today.slice(0, 4));
  const [report, setReport] = useState<Report>('balance');
  const [period, setPeriod] = useState({ from: `${year}-01-01`, to: today });
  // 活動與廠商要看的是「以前到現在」，預設不限日期，跟其他報表的期間分開記
  const [openPeriod, setOpenPeriod] = useState({ from: '', to: '' });
  const unlimited = report === 'event' || report === 'vendor';
  const { from, to } = unlimited ? openPeriod : period;
  const setRange = (r: { from?: string; to?: string }) => (unlimited ? setOpenPeriod : setPeriod)(p => ({ ...p, ...r }));
  const [event, setEvent] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [printing, setPrinting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [e, a, v] = await Promise.all([getJournalEntries(), getAccountingAccounts(true), getVendors()]);
      setEntries(e); setAccounts(a); setVendors(v); setState('ok');
    } catch (err) { console.error(err); setState(isJournalSchemaMissing(err) ? 'missing' : 'error'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!printing) return;
    const after = () => setPrinting(false);
    window.addEventListener('afterprint', after);
    const t = setTimeout(() => window.print(), 80);   // 等一次 paint，否則會印到空白
    return () => { window.removeEventListener('afterprint', after); clearTimeout(t); };
  }, [printing]);

  /** 子目帶上層名稱（「5201 水電費－電費」），只看「電費」不知道是誰的 */
  const list = useMemo<ReportAccount[]>(() => {
    const byId = new Map(accounts.map(a => [a.id, a]));
    const path = (a: AccountingAccount): string => {
      const p = a.parentId ? byId.get(a.parentId) : undefined;
      return p ? `${path(p)}－${a.name}` : a.name;
    };
    return [...accounts].sort((a, b) => a.code.localeCompare(b.code)).map(a => ({ id: a.id, code: a.code, label: `${a.code} ${path(a)}` }));
  }, [accounts]);
  const vendorName = useMemo(() => new Map(vendors.map(v => [v.id, v.name])), [vendors]);
  const postings = useMemo(() => toPostings(entries), [entries]);

  if (state === 'loading') return <p className="text-center text-gray-400 py-20">讀取中…</p>;
  if (state !== 'ok') return (
    <p role="alert" className="px-4 py-3 rounded-lg bg-red-50 text-red-700 text-sm">
      {state === 'missing' ? '會計傳票的資料表還沒建立，請先到 Supabase 的 SQL Editor 執行 journal_entries.sql。' : '會計報表讀取失敗，請重新整理。若持續發生，請確認這個帳號是管理組或財務組。'}
    </p>
  );

  const asOf = report === 'balance';
  const end = to || '9999-12-31';
  const dateError = !unlimited && (!to || (!asOf && !from)) ? '請選擇日期' : !asOf && from > end ? '起始日期不能晚於結束日期' : '';
  const label = REPORTS.find(r => r.key === report)!.label;
  const subject = report === 'event' ? event : report === 'vendor' ? vendorName.get(vendorId) ?? '' : '';

  const body = () => {
    if (report === 'balance') {
      const b = balanceSheet(list, postings, to);
      return (
        <>
          <table className="w-full text-sm">
            <Section title="資產" rows={b.assets} totalLabel="資產總計" total={b.assetTotal} />
            <Section title="負債" rows={b.liabilities} totalLabel="負債合計" total={b.liabilityTotal} />
            <Section title="權益" rows={b.equity} totalLabel="權益合計" total={b.equityTotal}
              extra={[...(b.priorSurplus ? [['以前年度累積損益', b.priorSurplus] as [string, number]] : []), ['本年度損益', b.currentSurplus]]} />
            <GrandTotal label="負債及權益總計" value={b.liabilityTotal + b.equityTotal} />
          </table>
          <Diff label="資產與負債及權益不相等" value={b.diff} />
        </>
      );
    }
    if (report === 'event' && !event) {
      const rows = eventSummary(list, postings, from, end);
      if (!rows.length) return <p className="py-10 text-center text-sm text-gray-400">還沒有傳票填活動名稱</p>;
      return (
        <table className="w-full text-sm">
          <thead><tr>{['活動', '收入', '費用', '損益'].map((h, i) => <th key={h} className={`${th} ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.event} className="border-b border-gray-100">
              <td className={td}><button onClick={() => setEvent(r.event)} className="text-left hover:text-temple-red underline underline-offset-4 decoration-gray-300">{r.event}</button></td>
              {[r.income, r.expense, r.surplus].map((v, i) => <td key={i} className={`${td} ${num}`}>{n(v)}</td>)}
            </tr>
          ))}</tbody>
        </table>
      );
    }
    if (report === 'income' || report === 'event') {
      const s = incomeStatement(list, report === 'event' ? postings.filter(p => p.event === event) : postings, from, end);
      return (
        <table className="w-full text-sm">
          <Section title="收入" rows={s.income} totalLabel="收入合計" total={s.incomeTotal} />
          <Section title="費用" rows={s.expense} totalLabel="費用合計" total={s.expenseTotal} />
          <GrandTotal label={report === 'event' ? '活動損益' : '本期綜合損益'} value={s.surplus} />
        </table>
      );
    }
    if (report === 'vendor' && !vendorId) {
      const rows = vendorSummary(list, postings, from, end);
      if (!rows.length) return <p className="py-10 text-center text-sm text-gray-400">還沒有傳票選過廠商</p>;
      return (
        <table className="w-full text-sm">
          <thead><tr>{['廠商', '最近日期', '筆數', '費用合計'].map((h, i) => <th key={h} className={`${th} ${i > 1 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.vendorId} className="border-b border-gray-100">
              <td className={td}><button onClick={() => setVendorId(r.vendorId)} className="text-left hover:text-temple-red underline underline-offset-4 decoration-gray-300">{vendorName.get(r.vendorId) ?? '（已不存在的廠商）'}</button></td>
              <td className={`${td} whitespace-nowrap`}>{r.last.replace(/-/g, '/')}</td><td className={`${td} ${num}`}>{r.count}</td><td className={`${td} ${num}`}>{n(r.expense)}</td>
            </tr>
          ))}</tbody>
        </table>
      );
    }
    if (report === 'vendor') {
      const rows = postings.filter(p => p.vendorId === vendorId && p.date >= from && p.date <= end).reverse();   // 最近的在上面
      const v = vendorSummary(list, rows, from, end)[0];
      const info = vendors.find(x => x.id === vendorId);
      const name = new Map(list.map(a => [a.id, a.label]));
      const total = (s: string) => rows.reduce((t, r) => t + (r.side === s ? r.amount : 0), 0);
      return (
        <>
          {info && (info.contact || info.phone || info.taxId) && <p className="px-3 mb-2 text-sm text-gray-600">{[info.contact && `聯絡人 ${info.contact}`, info.phone, info.taxId && `統編 ${info.taxId}`].filter(Boolean).join('　')}</p>}
          <table className="w-full text-sm">
            <thead><tr>{['日期', '傳票號碼', '摘要', '會計項目', '活動', '借方', '貸方'].map((h, i) => <th key={h} className={`${th} ${i > 4 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-gray-400">這段期間沒有這個廠商的傳票</td></tr>}
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className={`${td} whitespace-nowrap`}>{r.date.replace(/-/g, '/')}</td><td className={`${td} whitespace-nowrap`}>{r.entryNo}</td>
                  <td className={td}>{r.summary}</td><td className={td}>{name.get(r.accountId)}</td><td className={td}>{r.event}</td>
                  <td className={`${td} ${num}`}>{r.side === 'debit' ? n(r.amount) : ''}</td><td className={`${td} ${num}`}>{r.side === 'credit' ? n(r.amount) : ''}</td>
                </tr>
              ))}
              <tr className="border-y border-gray-800 font-bold"><td colSpan={5} className={td}>合計（費用 {n(v?.expense ?? 0)}）</td><td className={`${td} ${num}`}>{n(total('debit'))}</td><td className={`${td} ${num}`}>{n(total('credit'))}</td></tr>
            </tbody>
          </table>
        </>
      );
    }
    if (report === 'trial') {
      const { rows, priorNet, totals } = trialBalance(list, postings, from, to);
      return (
        <>
          <table className="w-full text-sm">
            <thead><tr>{['會計項目', '期初餘額', '本期借方', '本期貸方', '期末借餘', '期末貸餘'].map((h, i) => <th key={h} className={`${th} ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>
              {!rows.length && !priorNet && <tr><td colSpan={6} className="py-10 text-center text-gray-400">這段期間沒有傳票</td></tr>}
              {priorNet !== 0 && <tr className="border-b border-gray-100"><td className={td}>以前年度累積損益</td><td className={`${td} ${num}`}>{side(priorNet)}</td><td className={`${td} ${num}`}>0</td><td className={`${td} ${num}`}>0</td><td className={`${td} ${num}`}>{priorNet > 0 ? n(priorNet) : ''}</td><td className={`${td} ${num}`}>{priorNet < 0 ? n(-priorNet) : ''}</td></tr>}
              {rows.map(r => (
                <tr key={r.account.id} className="border-b border-gray-100">
                  <td className={td}>{r.account.label}</td><td className={`${td} ${num}`}>{side(r.opening)}</td>
                  <td className={`${td} ${num}`}>{n(r.debit)}</td><td className={`${td} ${num}`}>{n(r.credit)}</td>
                  <td className={`${td} ${num}`}>{r.closing > 0 ? n(r.closing) : ''}</td><td className={`${td} ${num}`}>{r.closing < 0 ? n(-r.closing) : ''}</td>
                </tr>
              ))}
              <tr className="border-y-2 border-gray-800 font-bold">
                <td className={td}>合計</td><td />
                {[totals.debit, totals.credit, totals.closingDebit, totals.closingCredit].map((v, i) => <td key={i} className={`${td} ${num} py-2.5`}>{n(v)}</td>)}
              </tr>
            </tbody>
          </table>
          <Diff label="本期借貸不相等" value={totals.debit - totals.credit} />
          <Diff label="期末借貸不相等" value={totals.closingDebit - totals.closingCredit} />
        </>
      );
    }
    const groups = ledger(list, postings, from, to).filter(g => !accountId || g.account.id === accountId);
    if (!groups.length) return <p className="py-10 text-center text-sm text-gray-400">這段期間沒有傳票</p>;
    return groups.map(g => (
      <div key={g.account.id} className="mb-8 last:mb-0">
        <table className="w-full text-sm">
          {/* 項目名稱放進 thead：列印換頁時每頁都看得到是哪個項目，也不會孤零零留在頁尾 */}
          <thead><tr><th colSpan={7} className="px-3 pb-1 text-left text-base font-bold text-gray-900">{g.account.label}</th></tr><tr>{['日期', '傳票號碼', '摘要', '廠商', '借方', '貸方', '餘額'].map((h, i) => <th key={h} className={`${th} ${i > 3 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>
            <tr className="border-b border-gray-100 text-gray-500"><td colSpan={6} className={td}>期初餘額</td><td className={`${td} ${num}`}>{side(g.opening)}</td></tr>
            {g.lines.map((l, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className={`${td} whitespace-nowrap`}>{l.date.replace(/-/g, '/')}</td><td className={`${td} whitespace-nowrap`}>{l.entryNo}</td>
                <td className={td}>{l.summary}</td><td className={td}>{vendorName.get(l.vendorId) ?? ''}</td>
                <td className={`${td} ${num}`}>{l.side === 'debit' ? n(l.amount) : ''}</td><td className={`${td} ${num}`}>{l.side === 'credit' ? n(l.amount) : ''}</td>
                <td className={`${td} ${num}`}>{side(l.balance)}</td>
              </tr>
            ))}
            <tr className="border-y border-gray-800 font-bold"><td colSpan={4} className={td}>本期合計與期末餘額</td><td className={`${td} ${num}`}>{n(g.debit)}</td><td className={`${td} ${num}`}>{n(g.credit)}</td><td className={`${td} ${num}`}>{side(g.closing)}</td></tr>
          </tbody>
        </table>
      </div>
    ));
  };

  const heading = () => (
      <div className="text-center mb-5">
        <p className="text-base font-bold text-gray-900">和聖壇</p>
        <h3 className="text-xl font-bold text-gray-900">{label}{subject && `　${subject}`}</h3>
        <p className="text-sm text-gray-600 mt-1">{asOf ? `民國 ${roc(to)}` : !from && !to ? '全部期間' : `${from ? `民國 ${roc(from)}` : '最早'} 至 ${to ? roc(to) : '最近'}`}<span className="ml-3">單位：新台幣元</span></p>
      </div>
  );

  // 報表看不到的項目要講出來，不然數字會默默少一塊
  const usedIds = new Set(postings.filter(p => p.date <= (to || '9999')).map(p => p.accountId));
  const unclassified = list.filter(a => usedIds.has(a.id) && classOf(a.code) === null);
  const unbalanced = unbalancedEntries(entries, to || '9999');
  const presets: [string, string, string][] = [
    ...(unlimited ? [['全部期間', '', ''] as [string, string, string]] : []), ['本月', `${today.slice(0, 7)}-01`, today], ['今年', `${year}-01-01`, today], ['去年', `${year - 1}-01-01`, `${year - 1}-12-31`],
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {REPORTS.map(r => (
          <button key={r.key} onClick={() => setReport(r.key)} aria-pressed={report === r.key}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${report === r.key ? 'bg-temple-red text-white border-temple-red' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>{r.label}</button>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-2">
          {asOf ? <span className="text-sm text-gray-600">截至</span>
            : <><input type="date" value={from} onChange={e => setRange({ from: e.target.value })} className={inputCls} aria-label="起始日期" /><span className="text-gray-400">～</span></>}
          <input type="date" value={to} onChange={e => setRange({ to: e.target.value })} className={inputCls} aria-label={asOf ? '截至日期' : '結束日期'} />
          {presets.filter(([k]) => !asOf || k !== '本月').map(([k, a, b]) => (
            <button key={k} onClick={() => setRange({ from: a, to: b })} className="px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">{asOf ? (k === '今年' ? '今天' : '去年底') : k}</button>
          ))}
          {report === 'ledger' && (
            <select aria-label="會計項目" value={accountId} onChange={e => setAccountId(e.target.value)} className={`${inputCls} min-w-0 max-w-full`}>
              <option value="">全部會計項目</option>
              {list.filter(a => usedIds.has(a.id)).map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          )}
          {report === 'event' && (
            <select aria-label="活動" value={event} onChange={e => setEvent(e.target.value)} className={`${inputCls} min-w-0 max-w-full`}>
              <option value="">全部活動</option>
              {[...new Set(postings.map(p => p.event).filter(Boolean))].map(x => <option key={x} value={x}>{x}</option>)}
            </select>
          )}
          {report === 'vendor' && (
            <select aria-label="廠商" value={vendorId} onChange={e => setVendorId(e.target.value)} className={`${inputCls} min-w-0 max-w-full`}>
              <option value="">全部廠商</option>
              {vendors.map(x => <option key={x.id} value={x.id}>{x.name}{x.isActive ? '' : '（停用）'}</option>)}
            </select>
          )}
          <button onClick={() => setPrinting(true)} disabled={!!dateError}
            className="sm:ml-auto px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50 inline-flex items-center gap-1.5"><Printer className="w-4 h-4" aria-hidden="true" />列印</button>
        </div>
        {(unbalanced.length > 0 || unclassified.length > 0) && (
          <div role="alert" className="mx-4 mt-4 px-4 py-3 rounded-lg bg-red-50 text-sm text-red-700 space-y-1">
            {unbalanced.length > 0 && <p>有 {unbalanced.length} 張傳票借貸不平衡，報表會對不起來：{unbalanced.slice(0, 10).join('、')}{unbalanced.length > 10 && '…'}</p>}
            {unclassified.length > 0 && <p>這些會計項目的數字開頭無法分類，沒有列入資產負債表與綜合損益表：{unclassified.map(a => a.label).join('、')}</p>}
          </div>
        )}
        <div className="p-4 sm:p-6">
          {dateError ? <p className="py-10 text-center text-sm text-gray-500">{dateError}</p>
            : report !== 'trial' && report !== 'ledger' && !(report === 'vendor' && vendorId) ? <div className="max-w-2xl mx-auto">{heading()}{body()}</div>
            // 寬表只讓表格左右滑，標題留在原地
            : <>{heading()}<div className="overflow-x-auto"><div className="min-w-[640px]">{body()}</div></div></>}
        </div>
        <p className="px-4 sm:px-6 pb-4 text-xs text-gray-400">
          依會計項目數字的第一碼分類：{(Object.keys(ACCOUNT_CLASSES) as AccountClass[]).map(k => `${ACCOUNT_CLASSES[k].hint} ${ACCOUNT_CLASSES[k].label}`).join('，')}。已作廢的傳票不計。
        </p>
      </div>
      {printing && createPortal(
        <div className="voucher-print-root"><style>{'@media print { #root { display: none } body { background: #fff !important } tr { break-inside: avoid } }'}</style>{heading()}{body()}</div>, document.body)}
    </div>
  );
};

export default AdminReportsTab;
