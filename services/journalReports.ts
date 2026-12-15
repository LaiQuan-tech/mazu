/**
 * 會計報表的計算：資產負債表、綜合損益表、活動損益表、試算表、分類帳、廠商明細表。全部由會計傳票算出來，不存任何數字。
 *
 * - 分類看會計項目數字的第一碼（ACCOUNT_CLASSES）。認不得的歸「未分類」，畫面要講出來，不可默默漏掉。
 * - 餘額一律以「借方為正」計算（net = 借 − 貸），要顯示時才依類別轉正負。
 * - 已作廢的傳票不算。開帳傳票當成期初，不算本期發生額。
 * - 沒有年底結帳這個動作：收入與費用每年 1/1 重新起算，以前年度的由 priorSurplus 帶進權益。
 *   就算日後有人手動開結帳傳票，以前年度的收支淨額會變成 0，不會重複算。
 */
import type { JournalEntry, JournalLine } from './journal';

export type AccountClass = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export const ACCOUNT_CLASSES: Record<AccountClass, { label: string; hint: string }> = {
  asset: { label: '資產', hint: '1 開頭' }, liability: { label: '負債', hint: '2 開頭' }, equity: { label: '權益', hint: '3 開頭' },
  income: { label: '收入', hint: '4 開頭' }, expense: { label: '費用', hint: '5、6、8 開頭' },
};
/** 7 開頭是業外：71～74 收入、75～79 費用。報表只分收入與費用兩類（廟方 2026-12-16），不另列業外 */
export const classOf = (code: string): AccountClass | null => {
  const c = code.trim();
  if (c[0] === '7') return /^7[5-9]/.test(c) ? 'expense' : 'income';
  return ({ 1: 'asset', 2: 'liability', 3: 'equity', 4: 'income', 5: 'expense', 6: 'expense', 8: 'expense' } as Record<string, AccountClass>)[c[0]] ?? null;
};
/** 每年重新起算的（收入、費用），其餘的餘額一直累積 */
const isYearly = (k: AccountClass | null) => k === 'income' || k === 'expense';

export interface ReportAccount { id: string; code: string; label: string }
export interface Posting extends JournalLine { date: string; entryNo: string; event: string; opening: boolean }
export interface AccountAmount { account: ReportAccount; amount: number }

const net = (rows: Posting[]) => rows.reduce((s, r) => s + (r.side === 'debit' ? r.amount : -r.amount), 0);
const yearStart = (date: string) => `${date.slice(0, 4)}-01-01`;

export const toPostings = (entries: JournalEntry[]): Posting[] =>
  entries.filter(e => !e.isVoid).flatMap(e => e.lines.map(l => ({ ...l, date: e.date, entryNo: e.entryNo, event: e.event, opening: e.isOpening })))
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.opening) - Number(a.opening) || a.entryNo.localeCompare(b.entryNo));

const groupByAccount = (accounts: ReportAccount[], rows: Posting[]) => {
  const m = new Map<string, Posting[]>();
  rows.forEach(r => { const a = m.get(r.accountId); if (a) a.push(r); else m.set(r.accountId, [r]); });
  return accounts.filter(a => m.has(a.id)).map(account => ({ account, rows: m.get(account.id)!, cls: classOf(account.code) }));
};
const sum = (list: AccountAmount[]) => list.reduce((s, x) => s + x.amount, 0);

/** 綜合損益表：期間內的收入與費用。活動損益表是同一個算法，只餵那個活動的分錄 */
export const incomeStatement = (accounts: ReportAccount[], postings: Posting[], from: string, to: string) => {
  const g = groupByAccount(accounts, postings.filter(p => p.date >= from && p.date <= to));
  const pick = (cls: AccountClass, sign: 1 | -1): AccountAmount[] =>
    g.filter(x => x.cls === cls).map(x => ({ account: x.account, amount: sign * net(x.rows) })).filter(x => x.amount !== 0);
  const income = pick('income', -1), expense = pick('expense', 1);
  return { income, expense, incomeTotal: sum(income), expenseTotal: sum(expense), surplus: sum(income) - sum(expense) };
};

/** 資產負債表：截至某一天的餘額 */
export const balanceSheet = (accounts: ReportAccount[], postings: Posting[], to: string) => {
  const g = groupByAccount(accounts, postings.filter(p => p.date <= to));
  const pick = (cls: AccountClass | null, sign: 1 | -1): AccountAmount[] =>
    g.filter(x => x.cls === cls).map(x => ({ account: x.account, amount: sign * net(x.rows) })).filter(x => x.amount !== 0);
  const y = yearStart(to);
  const yearly = g.filter(x => isYearly(x.cls)).flatMap(x => x.rows);
  const priorSurplus = -net(yearly.filter(p => p.date < y)) || 0;
  const currentSurplus = -net(yearly.filter(p => p.date >= y)) || 0;
  const assets = pick('asset', 1), liabilities = pick('liability', -1), equity = pick('equity', -1);
  const assetTotal = sum(assets), liabilityTotal = sum(liabilities), equityTotal = sum(equity) + priorSurplus + currentSurplus;
  return { assets, liabilities, equity, priorSurplus, currentSurplus, assetTotal, liabilityTotal, equityTotal, diff: assetTotal - liabilityTotal - equityTotal, unclassified: pick(null, 1) };
};

/** 分類帳：每個項目的期初餘額、期間內逐筆與累計餘額、期末餘額（餘額借方為正） */
export const ledger = (accounts: ReportAccount[], postings: Posting[], from: string, to: string) =>
  groupByAccount(accounts, postings.filter(p => p.date <= to)).map(({ account, rows, cls }) => {
    const before = (p: Posting) => p.date < from || (p.opening && p.date === from);   // 期初第一天開的帳就是期初
    const opening = net(rows.filter(p => before(p) && (!isYearly(cls) || p.date >= yearStart(from))));
    let balance = opening;
    const lines = rows.filter(p => !before(p)).map(p => ({ ...p, balance: (balance += p.side === 'debit' ? p.amount : -p.amount) }));
    const total = (side: string) => lines.reduce((s, l) => s + (l.side === side ? l.amount : 0), 0);
    return { account, opening, lines, debit: total('debit'), credit: total('credit'), closing: balance };
  }).filter(a => a.opening !== 0 || a.lines.length > 0);

/** 試算表：分類帳的彙總。以前年度的收支已不在各項目的期初裡，所以要另列 priorSurplus，兩邊才會相等 */
export const trialBalance = (accounts: ReportAccount[], postings: Posting[], from: string, to: string) => {
  const rows = ledger(accounts, postings, from, to);
  const ids = new Set(accounts.filter(a => isYearly(classOf(a.code))).map(a => a.id));
  const priorNet = net(postings.filter(p => ids.has(p.accountId) && p.date < yearStart(from)));
  const t = { debit: 0, credit: 0, closingDebit: Math.max(priorNet, 0), closingCredit: Math.max(-priorNet, 0) };
  rows.forEach(r => { t.debit += r.debit; t.credit += r.credit; t.closingDebit += Math.max(r.closing, 0); t.closingCredit += Math.max(-r.closing, 0); });
  return { rows, priorNet, totals: t };
};

/** 借貸不平衡的傳票——報表對不起來時，原因多半在這裡 */
export const unbalancedEntries = (entries: JournalEntry[], to: string): string[] =>
  entries.filter(e => !e.isVoid && e.date <= to && e.lines.reduce((s, l) => s + (l.side === 'debit' ? l.amount : -l.amount), 0) !== 0)
    .map(e => e.entryNo).sort();

/** 每個活動各自的收入、費用、損益，依最近日期排 */
export const eventSummary = (accounts: ReportAccount[], postings: Posting[], from: string, to: string) =>
  [...new Set(postings.filter(p => p.event && p.date >= from && p.date <= to).map(p => p.event))].map(event => {
    const mine = postings.filter(p => p.event === event && p.date >= from && p.date <= to);
    const s = incomeStatement(accounts, mine, from, to);
    return { event, income: s.incomeTotal, expense: s.expenseTotal, surplus: s.surplus, last: mine[mine.length - 1].date };
  }).sort((a, b) => b.last.localeCompare(a.last) || a.event.localeCompare(b.event));

/** 每個廠商的往來：筆數、最近日期、費用合計（只加費用類，付現或付清應付款的那一筆不重複算） */
export const vendorSummary = (accounts: ReportAccount[], postings: Posting[], from: string, to: string) => {
  const cls = new Map(accounts.map(a => [a.id, classOf(a.code)]));
  const m = new Map<string, { vendorId: string; count: number; last: string; expense: number }>();
  postings.filter(p => p.vendorId && p.date >= from && p.date <= to).forEach(p => {
    const v = m.get(p.vendorId) ?? { vendorId: p.vendorId, count: 0, last: '', expense: 0 };
    v.count++; if (p.date > v.last) v.last = p.date;
    if (cls.get(p.accountId) === 'expense') v.expense += p.side === 'debit' ? p.amount : -p.amount;
    m.set(p.vendorId, v);
  });
  return [...m.values()].sort((a, b) => b.last.localeCompare(a.last));
};
