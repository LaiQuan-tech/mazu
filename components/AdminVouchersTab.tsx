/**
 * 後台「收支管理」（原「財務憑證」，廟方 2026-12-15 改名）——所有收入與支出的一張總表。
 * 兩種列：憑證（支出／收入傳票），以及**已收款、還沒開憑證的報名**（廟方：「收到報名費後，顯示在收支管理的表格內」）。
 *
 * 設計說明見 docs/finance-voucher-plan.md，資料表見 supabase/migrations/finance_vouchers.sql。
 *
 * ── 這一頁與「收入管理」的分工 ──
 * 收入管理列出報名類收入與手動登記的其他收入，標記有沒有收到錢。
 * 報名標記已收款後會自動出現在這一頁的表格、並計入收入合計，見 AdminIncomeLink.tsx。
 * 這一頁才是**財務事實**：這筆錢什麼時候、用什麼方式、由誰經手進出，附件在哪。
 * 兩者刻意不合併——報名紀錄是業務事實，憑證是財務事實，同一筆錢只有一個金額來源。
 *
 * ── 已作廢的憑證不計入任何統計，但不從列表消失 ──
 * 財務資料不刪。作廢的單留在列表裡（淡色、標示已作廢）才查得到當初發生過什麼。
 *
 * ── 為什麼自己寫日期篩選而不共用 AdminDashboard 的 DateRangeFilter ──
 * 那支是 AdminDashboard.tsx 的模組私有元件，而 AdminDashboard 會 import 這一頁，
 * 反過來 import 會變成循環相依。欄位少，自己寫一份比較實在。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, RefreshCw, FileText, Printer } from 'lucide-react';
import {
  getVouchers, createVoucher, suggestVoucherNo, todayLocal,
} from '../services/vouchers';
import {
  VoucherRecord, VoucherDirection, voucherTotal, NO_PROOF, isNoProof, thanksNoOf,
} from '../types';
import { getAdvanceRepayments, getAdvanceSummaries, type AdvanceRepayment, type AdvanceSummary } from '../services/advances';
import { rocDate } from '../lib/roc';
import VoucherEditor from './VoucherEditor';
import VoucherPrint from './VoucherPrint';
import { paidIncomeGroups, voucherSourceStale, openVoucherForGroup, localDayOf, type PaidIncomeGroup, type PaidSourceRow } from './AdminIncomeLink';

const inputClass =
  'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red';

const money = (n: number) => `NT$${n.toLocaleString()}`;

const PAGE = 50;
const EMPTY = <span className="admin-empty text-gray-300" aria-label="無">—</span>;

/** 日期字串比較用。日期一律本地時區，不用 toISOString（台灣早上 8 點前會差一天） */
const inRange = (date: string, from: string, to: string): boolean => {
  if (!from && !to) return true;
  if (!date) return true;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
};

/** readOnly：會計組只能看，不能開立或修改（資料庫也擋） */
const AdminVouchersTab: React.FC<{ income: PaidSourceRow[]; readOnly?: boolean }> = ({ income, readOnly = false }) => {
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [dir, setDir] = useState<'all' | VoucherDirection | 'repay'>('all');
  /** 代墊款收回來的錢。不是收入也不是捐獻，自己一類（廟方 2026-12-22） */
  const [repayments, setRepayments] = useState<AdvanceRepayment[]>([]);
  /** 代墊的支出（會計記暫付款用，廟方 2026-12-23） */
  const [advanceOf, setAdvanceOf] = useState<Map<string, AdvanceSummary>>(new Map());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const [limit, setLimit] = useState(PAGE);
  const [opening, setOpening] = useState('');
  const [editing, setEditing] = useState<VoucherRecord | null>(null);
  const [printing, setPrinting] = useState<VoucherRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [vs, rs, ss] = await Promise.all([getVouchers(), getAdvanceRepayments(), getAdvanceSummaries()]);
      setVouchers(vs); setRepayments(rs); setAdvanceOf(new Map(ss.map(s => [s.voucherId, s]))); setError('');
    } catch (e) {
      console.error(e);
      setError('讀取失敗。若尚未執行 finance_vouchers.sql，請先到 Supabase 的 SQL Editor 執行該檔；若已執行，請確認這個帳號的角色是管理組、財務組或會計組。');
    } finally { setLoading(false); }
  }, []);

  // income 一變＝上方「重新整理」重抓過報名，憑證要一起重抓，兩邊才對得上
  useEffect(() => { load(); }, [load, income]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter(v => {
      if (dir !== 'all' && v.direction !== dir) return false;
      if (!inRange(v.voucherDate, from, to)) return false;
      if (!q) return true;
      return v.voucherNo.toLowerCase().includes(q)
        || v.summary.toLowerCase().includes(q)
        || v.items.some(it => it.summary.toLowerCase().includes(q) || it.applicant.toLowerCase().includes(q));
    });
  }, [vouchers, dir, from, to, search]);

  /** 已收款、還沒開憑證的報名。搜尋與方向篩選跟著這一頁；讀取失敗時不列，否則會像全部都沒開過 */
  const paidGroups = useMemo(() => {
    if (loading || error || dir === 'expense' || dir === 'repay') return [];
    const q = search.trim().toLowerCase();
    return paidIncomeGroups(income, vouchers).filter(g => inRange(localDayOf(g.head.date), from, to)).filter(g => !q || g.no.toLowerCase().includes(q)
      || g.rows.some(r => r.name.toLowerCase().includes(q) || r.thanks.item.toLowerCase().includes(q)));
  }, [income, vouchers, loading, error, dir, from, to, search]);

  /** 收回代墊款照「還款日期」列。會計組的 name 是空的，資料庫就沒有給 */
  const repaid = useMemo(() => {
    if (dir === 'income' || dir === 'expense') return [];
    const q = search.trim().toLowerCase();
    const byId = new Map(vouchers.map(v => [v.id, v]));
    return repayments.flatMap(r => {
      const v = byId.get(r.voucherId);
      if (!v || !inRange(r.paidOn, from, to)) return [];
      const item = v.summary || v.items[0]?.summary || v.voucherNo;
      return !q || [r.name, item, v.voucherNo].some(t => t.toLowerCase().includes(q)) ? [{ ...r, item, voucher: v }] : [];
    });
  }, [repayments, vouchers, dir, from, to, search]);

  /** 憑證與報名收款照日期混排，新的在上面 */
  const rows = useMemo(() => [
    ...filtered.map(v => ({ key: v.id, date: v.voucherDate, v, g: null as PaidIncomeGroup | null, r: null as (typeof repaid)[number] | null })),
    ...paidGroups.map(g => ({ key: g.key, date: localDayOf(g.head.date), v: null as VoucherRecord | null, g, r: null })),
    ...repaid.map(r => ({ key: `repay:${r.id}`, date: r.paidOn, v: null, g: null, r })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [filtered, paidGroups, repaid]);
  useEffect(() => { setLimit(PAGE); }, [dir, from, to, search]);



  const openNew = async (id: string) => {
    const vs = await getVouchers().catch(() => null);
    if (!vs) { await load(); return; }
    setVouchers(vs);
    setEditing(vs.find(v => v.id === id) ?? null);
  };

  const openGroup = async (g: PaidIncomeGroup) => {
    setOpening(g.key);
    try { await openNew(await openVoucherForGroup(g)); }
    catch (e: any) {
      if (e?.message === 'ALREADY') { alert('這筆剛剛已經開過憑證了，重新整理清單。'); await load(); }
      else { console.error(e); alert('開立憑證失敗，請稍後再試'); }
    } finally { setOpening(''); }
  };

  /** 報名收款也算收入：它就在這張表裡，不算的話合計與表格對不起來。
   * 統計一律排除已作廢——作廢的單不是收入也不是支出 */
  const stats = useMemo(() => {
    const live = filtered.filter(v => v.status !== 'void');
    const sum = (d: VoucherDirection) =>
      live.filter(v => v.direction === d).reduce((s, v) => s + voucherTotal(v.items), 0);
    const expense = sum('expense');
    const income = sum('income') + paidGroups.reduce((s, g) => s + g.amount, 0);
    const repay = repaid.reduce((s, r) => s + r.amount, 0);
    return {
      expense, income, repay, balance: income + repay - expense,
      draft: filtered.filter(v => v.status === 'draft').length,
    };
  }, [filtered, paidGroups, repaid]);

  /**
   * 新增是「先建一張草稿再打開編輯」，不是填完才送出。
   * 附件的外鍵指向 vouchers.id，沒有先存就沒得傳檔；順便讓半途離開的單留得下來。
   */
  const addVoucher = async (direction: VoucherDirection) => {
    setBusy(true);
    try {
      const date = todayLocal();
      const no = await suggestVoucherNo(direction, date);
      const id = await createVoucher({ direction, voucherNo: no, voucherDate: date, summary: '', status: 'draft', note: '' });
      const fresh: VoucherRecord = {
        id, direction, voucherNo: no, voucherDate: date, summary: '', status: 'draft', note: '',
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), items: [], attachments: [],
      };
      setVouchers(prev => [fresh, ...prev]);
      setEditing(fresh);
    } catch (e) { console.error(e); alert('新增失敗，請稍後再試'); }
    finally { setBusy(false); }
  };

  const cards = [
    { label: '支出合計', value: money(stats.expense), cls: 'text-gray-800' },
    { label: '收入合計', value: money(stats.income), cls: 'text-temple-red' },
    ...(repayments.length ? [{ label: '收回代墊', value: money(stats.repay), cls: 'text-gray-800' }] : []),
    { label: '結餘', value: money(stats.balance), cls: stats.balance < 0 ? 'text-red-600' : 'text-green-600' },
    { label: '草稿', value: String(stats.draft), cls: 'text-yellow-600' },
  ];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-1">收支管理</h2>
        <p className="text-sm text-gray-500 leading-relaxed">
          所有收入與支出。報名與捐獻<strong className="text-gray-700">標記已收款就自動出現在表格</strong>，不用重打；
          {readOnly ? '這裡只能看，要修改請找財務組。' : '需要印傳票時再按「開憑證」。'}支出的發票檔案只有管理組、財務組與會計組看得到。
        </p>
      </div>

      {error && <p role="alert" className="mb-4 px-4 py-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</p>}

      <div className={`grid grid-cols-2 gap-4 mb-6 ${cards.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {cards.map(c => (
          <div key={c.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs text-gray-400 mb-1">{c.label}</p>
            <p className={`text-2xl font-bold ${c.cls}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
          {([['all', '全部'], ['expense', '支出'], ['income', '收入'],
            ...(repayments.length ? [['repay', '收回代墊'] as const] : [])] as const).map(([k, label]) => (
            <button key={k} onClick={() => setDir(k)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                dir === k ? 'bg-temple-red text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-gray-400 text-xs shrink-0">日期</span>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={inputClass} aria-label="起始日期" />
          <span className="text-gray-400">～</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className={inputClass} aria-label="結束日期" />
          {(from || to) && (
            <button onClick={() => { setFrom(''); setTo(''); }}
              className="text-xs text-gray-400 hover:text-gray-700 underline shrink-0">清除</button>
          )}
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋單號、姓名或項目"
            className={`${inputClass} w-full pl-9`} />
        </div>

        <button onClick={load} disabled={loading} aria-label="重新整理"
          className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        {!readOnly && <div className="ml-auto flex items-center gap-2">
          <button onClick={() => addVoucher('expense')} disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-temple-red/40 text-temple-red text-sm font-medium hover:bg-temple-red/5 transition-colors disabled:opacity-50">
            <Plus className="w-4 h-4" /> 支出
          </button>
          <button onClick={() => addVoucher('income')} disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] transition-colors disabled:opacity-50">
            <Plus className="w-4 h-4" /> 收入
          </button>
        </div>}
      </div>

      {loading ? (
        <div className="text-center text-gray-400 py-20">讀取中…</div>
      ) : !rows.length ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-16 text-center">
          <p className="text-gray-500 mb-2">{vouchers.length ? '沒有符合條件的收支' : '還沒有任何收支'}</p>
          {!vouchers.length && !readOnly && (
            <p className="text-sm text-gray-400">
              按右上角的「支出」或「收入」開一張。選了收款方式，單號會自動配（如 CE{rocDate(todayLocal()).replace(/\//g, '')}-001），也可以改成廟方自己的編號。
            </p>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm">
              <thead><tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['日期', '收支', '項目', '姓名', '金額', '狀態', '單號'].map(h => (
                  <th key={h} className={`px-4 py-3 font-medium text-gray-500 whitespace-nowrap ${h === '金額' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {rows.slice(0, limit).map(({ key, date, v, g, r }) => {
                  if (r) return (
                    <tr key={key} onClick={() => setEditing(r.voucher)} className="border-b border-gray-50 hover:bg-gray-50/60 cursor-pointer">
                      <td data-label="日期" className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap" title="還款日期">{rocDate(date)}</td>
                      <td data-label="收支" className="px-4 py-3 whitespace-nowrap"><span className="px-2 py-1 rounded-md text-xs font-medium bg-green-50 text-green-700">收回代墊</span>
                        <span className="block mt-1 text-[11px] text-gray-500">貸：暫付款</span></td>
                      <td data-label="項目" className="px-4 py-3 text-gray-700 max-w-[260px]"><span className="block truncate" title={r.item}>{r.item}</span></td>
                      <td data-label="姓名" className="px-4 py-3 text-gray-800">{r.name || EMPTY}</td>
                      <td data-label="金額" className="px-4 py-3 text-right font-semibold whitespace-nowrap text-gray-800">{money(r.amount)}</td>
                      <td data-label="狀態" className="px-4 py-3 whitespace-nowrap"><span className="px-2 py-0.5 rounded-md text-xs bg-green-50 text-green-700">已收回</span></td>
                      <td data-label="單號" className="px-4 py-3 whitespace-nowrap font-mono text-xs text-gray-700" title="代墊的那張支出">{r.voucher.voucherNo}</td>
                    </tr>
                  );
                  const isVoid = v?.status === 'void';
                  const income_ = !v || v.direction === 'income';
                  const summary = v ? v.summary || v.items[0]?.summary
                    : [...new Set(g!.rows.map(r => `${r.type}－${r.thanks.item}`))].join('、');
                  const name = v ? [...new Set(v.items.map(it => it.applicant).filter(Boolean))].join('、')
                    : [...new Set(g!.rows.map(r => r.name))].join('、');
                  const thanksNo = g?.no || (v && income_ ? thanksNoOf(v.note) : '');
                  const count = v ? v.items.length : g!.rows.length;
                  const warn = v && voucherSourceStale(v, income) ? '報名已不是已收款，請確認' : '';
                  return (
                    <tr key={key} onClick={v ? () => setEditing(v) : undefined}
                      className={`border-b border-gray-50 hover:bg-gray-50/60 ${v ? 'cursor-pointer' : ''} ${isVoid ? 'opacity-55' : ''}`}>
                      <td data-label="日期" className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap" title={v ? '憑證日期' : '報名日期'}>{rocDate(date)}</td>
                      <td data-label="收支" className="px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-1 rounded-md text-xs font-medium ${income_ ? 'bg-temple-gold/15 text-[#7C5C1E]' : 'bg-gray-100 text-gray-600'}`}>{income_ ? '收入' : '支出'}</span>
                      </td>
                      <td data-label="項目" className="px-4 py-3 text-gray-700 max-w-[260px]">
                        <span className="block truncate" title={summary}>{summary || EMPTY}</span>
                        {count > 1 && <span className="block text-xs text-gray-400">{count} 筆明細</span>}
                        {thanksNo && <span className="block text-xs text-gray-400">感謝狀 {thanksNo}</span>}
                        {warn && <span className="block text-xs text-red-700">{warn}</span>}
                        {v && !income_ && advanceOf.has(v.id) && (() => {
                          const a = advanceOf.get(v.id)!;
                          return <span className="block text-xs text-amber-800">廟方代墊（借：暫付款）{a.people} 人{a.owed ? `，未收回 ${money(a.owed)}` : '，已全部收回'}</span>;
                        })()}
                        {v?.payMethod && <span className="block text-xs text-gray-400">{v.payMethod}</span>}
                      </td>
                      <td data-label="姓名" className="px-4 py-3 text-gray-800">{name || EMPTY}</td>
                      <td data-label="金額" className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${isVoid ? 'line-through text-gray-400' : 'text-gray-800'}`}>{money(v ? voucherTotal(v.items) : g!.amount)}</td>
                      <td data-label="狀態" className="px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-xs ${
                          isVoid ? 'bg-gray-100 text-gray-500' : v?.status === 'draft' ? 'bg-yellow-50 text-yellow-700' : 'bg-green-50 text-green-700'}`}>
                          {!v ? '已收款' : isVoid ? '已作廢' : v.status === 'confirmed' ? '已確認' : '草稿'}
                        </span>
                      </td>
                      <td data-label="單號" className="px-4 py-3 whitespace-nowrap">
                        {v ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button onClick={e => { e.stopPropagation(); setEditing(v); }}
                              className="font-mono text-xs text-gray-700 hover:text-temple-red hover:underline">{v.voucherNo}</button>
                            {!!v.attachments.length && (
                              <span className="inline-flex items-center gap-0.5 text-xs text-gray-400"><FileText className="w-3.5 h-3.5" aria-hidden="true" />{v.attachments.length}</span>
                            )}
                            {!income_ && isNoProof(v.note) && <span className="text-xs text-gray-500">{NO_PROOF}</span>}
                            <button onClick={e => { e.stopPropagation(); setEditing(v); }} title="看這張憑證的明細"
                              className="px-2 py-1 rounded-lg text-xs border border-gray-200 text-gray-600 hover:bg-gray-50">明細</button>
                            <button onClick={e => { e.stopPropagation(); setPrinting(v); }} aria-label="列印這張傳票"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"><Printer className="w-4 h-4" /></button>
                          </span>
                        ) : readOnly ? EMPTY : (
                          <button onClick={() => openGroup(g!)} disabled={!!opening}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-temple-red/40 text-temple-red hover:bg-temple-red/5 disabled:opacity-50">
                            {opening === key ? '開立中…' : '開憑證'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length > limit && (
            <button onClick={() => setLimit(n => n + PAGE)}
              className="w-full px-4 py-3 text-sm text-temple-red hover:bg-gray-50 rounded-b-xl">再顯示 {Math.min(PAGE, rows.length - limit)} 筆（共 {rows.length} 筆）</button>
          )}
        </div>
      )}

      {editing && (
        <VoucherEditor
          voucher={editing}
          viewOnly={readOnly}
          onClose={() => setEditing(null)}
          onSaved={load}
          onPrint={v => { setEditing(null); setPrinting(v); }}
        />
      )}

      {printing && (
        <VoucherPrint voucher={printing} onDone={() => setPrinting(null)} />
      )}
    </div>
  );
};

export default AdminVouchersTab;
