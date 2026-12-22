/**
 * 收入管理 ↔ 收支管理（原「財務憑證」）的接點（廟方 2026-12-15）。
 *
 * 報名、點燈、活動等收入自動進收入管理，其他收入手動登記。
 * **三頁都不選科目**（廟方 2026-12-16，推翻前一天「其他收入要選科目才會入」）。資料庫的 account_id 還在，只有舊憑證有值。
 *
 * - **報名類收入**（點燈／祈福／法會／捐獻）：收入管理照舊吃 `buildIncomeRows()`。標記已收款之後，
 *   收支管理的表格自動多一列收入（`paidIncomeGroups`），按「開憑證」才真的寫一張憑證，帶 source_table／source_id。
 * - **其他收入**（香油錢、場地…沒有報名紀錄的）：就是一張收入憑證，沒有 source 的明細都列進收入管理。
 *
 * **同一筆錢只算一次**：有 source 的明細來自報名，收入管理不再列（`otherIncomeRows` 濾掉）；
 * 已開過（未作廢）憑證的報名，收支管理只列那張憑證（`paidIncomeGroups` 濾掉）。
 *
 * 自動列出的那幾列只是畫面，不寫資料庫：行政組也會標記收款，但沒有憑證表的權限。
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  getVouchers, createVoucher, replaceVoucherItems, voidVoucher, suggestVoucherNo, todayLocal,
} from '../services/vouchers';
import {
  VoucherDirection, VoucherItemData, VoucherRecord, VoucherStatus, PAY_METHODS,
} from '../types';
import IncomeItemPicker from './IncomeItemPicker';
import { AdvanceDraftFields, draftError } from './AdvanceList';
import { addAdvances, type AdvanceDraft } from '../services/advances';
import { isThanksRelative, thanksOwnerOf, type ThanksSource } from './AdminThanks';

const nt = (n: number) => `NT$ ${n.toLocaleString()}`;
const inputCls =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red';

/** buildIncomeRows() 的列，這裡用得到的部分（IncomeRow 是 AdminDashboard 的私有型別，import 會循環相依） */
export interface PaidSourceRow {
  id: string; date: string; name: string; type: string;
  typeKey: 'lamp' | 'blessing' | 'fahui' | 'donation';
  amount: number; pay: string;
  thanks: ThanksSource;
}

// ─── 其他收入 → 收入管理 ────────────────────────────────────────────────────

export interface OtherIncomeRow {
  id: string; date: string; name: string; summary: string;
  amount: number; pay: 'paid' | 'pending';
  voucher: VoucherRecord;
}

/** 不是從報名帶來的收入明細。已作廢不算；憑證「已確認」＝已收款，「草稿」＝待收款 */
export const otherIncomeRows = (vouchers: VoucherRecord[]): OtherIncomeRow[] =>
  vouchers
    .filter(v => v.direction === 'income' && v.status !== 'void')
    .flatMap(v => v.items.filter(it => !it.sourceTable).map(it => ({
      id: `other:${it.id}`, date: v.voucherDate, name: it.applicant,
      summary: it.summary || v.summary,
      amount: it.amount, pay: v.status === 'confirmed' ? 'paid' as const : 'pending' as const,
      voucher: v,
    })));

// ─── 報名收款 → 收支管理 ────────────────────────────────────────────────────

const sourceKey = (table: string, id: string) => `${table}:${id}`;

export interface PaidIncomeGroup { key: string; no: string; head: PaidSourceRow; rows: PaidSourceRow[]; amount: number }

/** 已收款、還沒開過憑證的報名。同一個感謝狀編號併成一組，親友跟著報名人（同感謝狀的合開規則） */
export const paidIncomeGroups = (rows: PaidSourceRow[], vouchers: VoucherRecord[]): PaidIncomeGroup[] => {
  const used = new Set(vouchers.filter(v => v.status !== 'void')
    .flatMap(v => v.items).filter(it => it.sourceTable && it.sourceId)
    .map(it => sourceKey(it.sourceTable as string, it.sourceId as string)));
  const pool = rows.filter(r => r.pay !== 'cancelled').map(r => r.thanks);
  const m = new Map<string, PaidIncomeGroup>();
  for (const r of rows) {
    if (r.pay !== 'paid' || r.amount <= 0 || used.has(sourceKey(r.thanks.table, r.thanks.id))) continue;
    const owner = (isThanksRelative(r.thanks.label) ? thanksOwnerOf(r.thanks, pool) : null) ?? r.thanks;
    const no = (owner.no ?? '').trim();
    const key = no ? `no:${no}` : sourceKey(owner.table, owner.id);
    const g = m.get(key);
    if (!g) m.set(key, { key, no, head: r, rows: [r], amount: r.amount });
    else {
      g.rows.push(r); g.amount += r.amount;
      if (isThanksRelative(g.head.thanks.label) && !isThanksRelative(r.thanks.label)) g.head = r;
    }
  }
  return [...m.values()];
};

/** 這張憑證引用的報名，現在已經不是「已收款」（改回待匯款、取消或刪除）→ 要提醒財務 */
export const voucherSourceStale = (v: VoucherRecord, rows: PaidSourceRow[]): boolean => {
  if (v.status === 'void') return false;
  const linked = v.items.filter(it => it.sourceTable && it.sourceId && it.sourceTable !== 'bookings');
  if (!linked.length) return false;
  const paid = new Set(rows.filter(r => r.pay === 'paid').map(r => sourceKey(r.thanks.table, r.thanks.id)));
  return linked.some(it => {
    const id = it.sourceId as string;
    // 法會併在祈福報名表（id 沿用），舊憑證可能寫 fahui_registrations
    const table = it.sourceTable === 'fahui_registrations' ? 'blessing_registrations' : it.sourceTable as string;
    return !paid.has(sourceKey(table, id));
  });
};

const createFilledVoucher = async (
  direction: VoucherDirection, date: string, summary: string, status: VoucherStatus, note: string, items: VoucherItemData[], payMethod = '',
): Promise<string> => {
  let id = '';
  for (let attempt = 0; !id; attempt++) {
    try {
      id = await createVoucher({
        direction, voucherNo: await suggestVoucherNo(direction, date, payMethod), voucherDate: date, summary, status, note, payMethod,
      });
    } catch (e: any) {
      // 兩個人同時開單會撞號，重取號碼再試
      if (String(e?.code) !== '23505' || attempt >= 2) throw e;
    }
  }
  try { await replaceVoucherItems(id, items); }
  catch (e) { await voidVoucher(id).catch(() => {}); throw e; } // 不留一張沒有金額的單
  return id;
};

export const openVoucherForGroup = async (g: PaidIncomeGroup): Promise<string> => {
  // 先重抓一次：另一位財務可能剛開過同一筆
  const fresh = await getVouchers();
  const left = paidIncomeGroups(g.rows, fresh).flatMap(x => x.rows);
  if (left.length !== g.rows.length) throw new Error('ALREADY');
  const items: VoucherItemData[] = g.rows.map((r, i) => ({
    seq: i + 1, accountId: null,
    summary: `${r.type}－${r.thanks.item}`, amount: r.amount, applicant: r.name,
    sourceTable: r.thanks.table, sourceId: r.thanks.id,
  }));
  return createFilledVoucher('income', todayLocal(),
    `${g.head.name}${g.rows.length > 1 ? `等 ${g.rows.length} 筆` : ''}　${g.head.type}－${g.head.thanks.item}`,
    'draft', g.no ? `感謝狀編號 ${g.no}` : '', items);
};

/** ISO 時間 → 本地日期（不用 toISOString，台灣早上 8 點前會差一天） */
export const localDayOf = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso
    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ─── 「新增其他收入」「新增支出」共用───────────────────────────────────────────────

export const ManualEntryDialog: React.FC<{
  direction: VoucherDirection; onClose: () => void; onSaved: () => void;
  /** 支出才有：廟方先代墊、之後要跟人收（SQL 還沒跑時不顯示） */
  canAdvance?: boolean;
}> = ({ direction, onClose, onSaved, canAdvance = false }) => {
  const isIncome = direction === 'income';
  const title = isIncome ? '新增其他收入' : '新增支出';
  const [f, setF] = useState({ date: todayLocal(), summary: '', name: '', amount: '', paid: true, method: '' });
  const [advance, setAdvance] = useState(false);
  const [people, setPeople] = useState<AdvanceDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(f.amount);
    if (!f.summary.trim()) { setError('請填寫項目'); return; }
    if (!f.method) { setError('請選收款方式'); return; }
    if (!Number.isInteger(amount) || amount <= 0) { setError('金額請填大於 0 的整數'); return; }
    if (advance) {
      const err = draftError(people);
      if (err) { setError(err); return; }
      const over = people.reduce((s, p) => s + p.amount, 0) - amount;
      if (over > 0 && !confirm(`要收回的金額比這筆支出多 ${nt(over)}，確定嗎？`)) return;
    }
    setBusy(true); setError('');
    try {
      const id = await createFilledVoucher(direction, f.date, f.summary, f.paid ? 'confirmed' : 'draft', '', [{
        seq: 1, accountId: null, summary: f.summary, amount, applicant: f.name, sourceTable: null, sourceId: null,
      }], f.method);
      // 名單沒存成就作廢這筆支出，免得留下一筆看不出要跟誰收的代墊
      if (advance) try { await addAdvances(id, people); } catch (e) { await voidVoucher(id).catch(() => {}); throw e; }
      onSaved(); onClose();
    } catch (err) { console.error(err); setError('儲存失敗，請稍後再試。'); setBusy(false); }
  };
  const label = 'block text-sm text-gray-600 mb-1';
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <form onSubmit={save} className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-800">{title}</h3>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-sm text-gray-500">{isIncome ? '報名、點燈、祈福、法會、捐獻會自動進來，不用在這裡重複登記。' : '儲存後點那一列的單號，可以上傳發票或印傳票。'}</p>
        {isIncome && <IncomeItemPicker value={f.summary} onPick={summary => setF(p => ({ ...p, summary }))} />}
        <label className="block"><span className={label}>項目</span>
          <input required autoFocus={!isIncome} value={f.summary} placeholder={isIncome ? '點上面的常用項目，或自己填' : '例如：水電費'}
            onChange={e => setF({ ...f, summary: e.target.value })} className={inputCls} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className={label}>日期</span>
            <input type="date" required value={f.date} onChange={e => setF({ ...f, date: e.target.value })} className={inputCls} /></label>
          <label className="block"><span className={label}>金額</span>
            <input type="number" required min={1} step={1} inputMode="numeric" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} className={inputCls} /></label>
        </div>
        <label className="block"><span className={label}>收款方式</span>
          <select required value={f.method} onChange={e => setF({ ...f, method: e.target.value })} className={inputCls}>
            <option value="">請選擇</option>
            {PAY_METHODS.map(m => <option key={m}>{m}</option>)}
          </select></label>
        <label className="block"><span className={label}>{isIncome ? '繳款人' : '申請人'}（選填）</span>
          <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} className={inputCls} /></label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={f.paid} onChange={e => setF({ ...f, paid: e.target.checked })} className="rounded border-gray-300" />
          {isIncome ? '已經收到款項' : '已經付款'}</label>
        {canAdvance && !isIncome && <>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={advance} onChange={e => setAdvance(e.target.checked)} className="rounded border-gray-300" />
            廟方先代墊，之後要跟人收</label>
          {advance && <AdvanceDraftFields total={Number(f.amount) || 0} rows={people} onChange={setPeople} />}
        </>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy}
          className="w-full py-2.5 rounded-xl bg-temple-red text-white font-medium hover:bg-[#5C4310] disabled:opacity-50">
          {busy ? '儲存中…' : '儲存'}
        </button>
      </form>
    </div>, document.body);
};
