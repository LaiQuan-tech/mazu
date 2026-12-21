/**
 * 廟方代墊款的畫面（2026-12-22 廟方：「需要討款的人寫上去，要清楚讓他知道是誰沒付錢」）。
 * 三塊：新增時貼名單（AdvanceDraftFields）、單筆支出的名單（AdvanceDialog）、全部沒還的人（UnpaidPanel）。
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Trash2, X } from 'lucide-react';
import {
  addAdvances, deleteAdvance, parseNames, setAdvancePaid, splitAmount, updateAdvance,
  type Advance, type AdvanceDraft,
} from '../services/advances';
import { todayLocal } from '../services/vouchers';
import { voucherTotal, type VoucherRecord } from '../types';

const nt = (n: number) => `NT$ ${n.toLocaleString()}`;
const day = (d: string) => d.replace(/-/g, '/');
const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
const box = 'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 outline-none focus:border-temple-red';
const daysSince = (d: string) => Math.max(0, Math.round((Date.parse(todayLocal()) - Date.parse(d)) / 86400000));
/** 資料庫觸發器擋下時的中文原因直接給使用者看 */
const reason = (e: any, fallback: string) => (/[\u4e00-\u9fff]/.test(e?.message ?? '') ? e.message : fallback);

/** 名單的檢查，新增支出與補名單共用。回傳錯誤文字，沒問題回空字串 */
export const draftError = (rows: AdvanceDraft[]): string =>
  !rows.length ? '請貼上要收款的人'
  : rows.some(r => !Number.isInteger(r.amount) || r.amount <= 0) ? '每個人的金額都要是大於 0 的整數' : '';

export const AdvanceDraftFields: React.FC<{
  total: number; rows: AdvanceDraft[]; onChange: (rows: AdvanceDraft[]) => void;
}> = ({ total, rows, onChange }) => {
  const [text, setText] = useState('');
  const resplit = (t: string) => onChange(splitAmount(total, parseNames(t)));
  // 先貼名單、後填總額也要會重新分
  useEffect(() => { if (text) resplit(text); }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  const gap = total - sum(rows);
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="block text-sm text-gray-600 mb-1">要跟誰收（一行一個人）</span>
        <textarea rows={4} value={text} onChange={e => { setText(e.target.value); resplit(e.target.value); }}
          placeholder={'王美玲\n陳大明 2本\n林小華 2本'} className={`${box} w-full`} />
        <span className="block text-xs text-gray-500 mt-1">可以從 LINE 直接貼上。買比較多的在名字後面寫「2本」，金額會自動分。</span>
      </label>
      {rows.length > 0 && (
        <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2 px-3 py-2">
              <span className="flex-1 min-w-0 text-sm text-gray-800 break-words">{r.name}{r.qty > 1 && <span className="text-gray-500">（{r.qty}）</span>}</span>
              <input type="number" min={1} step={1} inputMode="numeric" aria-label={`${r.name}的金額`} value={r.amount || ''}
                onChange={e => onChange(rows.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)))}
                className={`${box} w-28 text-right`} />
            </div>
          ))}
          <p className="px-3 py-2 text-sm text-gray-600">
            {rows.length} 人，共要收回 <strong className="text-gray-800">{nt(sum(rows))}</strong>
            {total > 0 && gap > 0 && <>，其餘 {nt(gap)} 由廟方負擔</>}
            {total > 0 && gap < 0 && <span className="text-red-700">，比這筆支出多了 {nt(-gap)}</span>}
          </p>
        </div>
      )}
    </div>
  );
};

/** 一鍵已還／改回未還 */
const PaidButton: React.FC<{ paid: boolean; busy: boolean; onClick: () => void; label: string }> = ({ paid, busy, onClick, label }) => (
  <button type="button" onClick={onClick} disabled={busy} aria-label={label}
    className={`shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-medium disabled:opacity-50 ${paid ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-temple-red text-white hover:bg-[#5C4310]'}`}>
    {paid ? '改回未還' : '標記已還'}
  </button>
);

export const AdvanceDialog: React.FC<{
  voucher: VoucherRecord; rows: Advance[]; onClose: () => void; onChanged: () => Promise<void>;
}> = ({ voucher, rows, onClose, onChanged }) => {
  const total = voucherTotal(voucher.items);
  const [adding, setAdding] = useState(rows.length === 0);
  const [draft, setDraft] = useState<AdvanceDraft[]>([]);
  const [paidOn, setPaidOn] = useState(todayLocal());
  const [edit, setEdit] = useState<{ id: string; name: string; amount: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const unpaid = rows.filter(r => !r.paidOn);
  const title = voucher.summary || voucher.items[0]?.summary || voucher.voucherNo;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (job: () => Promise<void>, then?: () => void) => {
    setBusy(true); setError('');
    try { await job(); then?.(); }
    catch (e) { setError(reason(e, '儲存失敗，請稍後再試。')); }
    await onChanged(); setBusy(false);
  };
  const saveDraft = () => {
    const err = draftError(draft);
    if (err) { setError(err); return; }
    const over = sum(rows) + sum(draft) - total;
    if (over > 0 && !confirm(`要收回的金額比這筆支出多 ${nt(over)}，確定嗎？`)) return;
    void run(() => addAdvances(voucher.id, draft, Math.max(0, ...rows.map(r => r.seq)) + 1), () => { setAdding(false); setDraft([]); });
  };
  const saveEdit = () => {
    if (!edit) return;
    const amount = Number(edit.amount);
    if (!edit.name.trim() || !Number.isInteger(amount) || amount <= 0) { setError('請填姓名，金額要是大於 0 的整數'); return; }
    void run(() => updateAdvance(edit.id, { name: edit.name, amount }), () => setEdit(null));
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="代墊名單">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-gray-800 break-words">{title}</h3>
            <p className="text-sm text-gray-500">廟方支出 {nt(total)}・{day(voucher.voucherDate)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-2 -mr-2 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>

        {rows.length > 0 && <>
          <p className="text-sm text-gray-700">
            已收回 {nt(sum(rows) - sum(unpaid))}，
            {unpaid.length ? <strong className="text-red-700">還差 {nt(sum(unpaid))}（{unpaid.length} 人）</strong> : <strong className="text-green-700">全部收齊</strong>}
          </p>
          {unpaid.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-gray-600">還款日期
              <input type="date" value={paidOn} max={todayLocal()} onChange={e => setPaidOn(e.target.value || todayLocal())} className={box} /></label>
          )}
          <ul className="rounded-lg border border-gray-200 divide-y divide-gray-100">
            {[...unpaid, ...rows.filter(r => r.paidOn)].map(r => edit?.id === r.id ? (
              <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <input aria-label="姓名" value={edit.name} maxLength={60} onChange={e => setEdit({ ...edit, name: e.target.value })} className={`${box} flex-1 min-w-[7rem]`} />
                <input aria-label="金額" type="number" min={1} step={1} value={edit.amount} onChange={e => setEdit({ ...edit, amount: e.target.value })} className={`${box} w-24 text-right`} />
                <button type="button" onClick={saveEdit} disabled={busy} className="px-3 py-2 rounded-lg text-xs font-medium bg-temple-red text-white disabled:opacity-50">儲存</button>
                <button type="button" onClick={() => setEdit(null)} className="px-2 py-2 text-xs text-gray-500">取消</button>
              </li>
            ) : (
              <li key={r.id} className="flex items-center gap-2 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-800 break-words">{r.name}　<span className="font-semibold whitespace-nowrap">{nt(r.amount)}</span></p>
                  {r.paidOn
                    ? <p className="text-xs text-green-700">{day(r.paidOn)} 已還{r.receivedName && `・${r.receivedName} 經手`}</p>
                    : <p className="text-xs text-red-700">未還</p>}
                </div>
                {!r.paidOn && <>
                  <button type="button" disabled={busy} onClick={() => setEdit({ id: r.id, name: r.name, amount: String(r.amount) })} aria-label={`修改 ${r.name}`}
                    className="px-2 min-h-[36px] text-xs text-gray-500 underline hover:text-gray-800">修改</button>
                  <button type="button" disabled={busy} aria-label={`從名單刪除 ${r.name}`}
                    onClick={() => { if (confirm(`把「${r.name}」從名單刪除？`)) void run(() => deleteAdvance(r.id)); }}
                    className="p-2 text-gray-300 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                </>}
                <PaidButton paid={!!r.paidOn} busy={busy} label={`${r.name}${r.paidOn ? '改回未還' : '標記已還'}`} onClick={() => {
                  if (r.paidOn && !confirm(`把「${r.name}」改回未還？`)) return;
                  void run(() => setAdvancePaid([r.id], r.paidOn ? null : paidOn));
                }} />
              </li>
            ))}
          </ul>
        </>}

        {adding ? (
          <div className="space-y-3">
            <AdvanceDraftFields total={Math.max(0, total - sum(rows))} rows={draft} onChange={setDraft} />
            <button type="button" onClick={saveDraft} disabled={busy}
              className="w-full py-2.5 rounded-xl bg-temple-red text-white font-medium hover:bg-[#5C4310] disabled:opacity-50">{busy ? '儲存中…' : '儲存名單'}</button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="text-sm text-temple-red underline underline-offset-4">再加人</button>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </div>, document.body);
};

// ─── 代墊未收：誰、欠多少、欠幾天 ─────────────────────────────────────────

export interface UnpaidRow extends Advance { item: string; date: string }

/** 催款文字：照項目分，貼到 LINE 群組 */
const reminder = (rows: UnpaidRow[]): string => {
  const m = new Map<string, UnpaidRow[]>();
  for (const r of rows) m.set(r.voucherId, [...(m.get(r.voucherId) ?? []), r]);
  return ['【和聖壇】以下款項由廟方先代墊，麻煩還沒繳的師兄師姐撥空繳交，感恩：',
    ...[...m.values()].map(g => `\n${g[0].item}\n${g.map(r => `・${r.name}　${r.amount.toLocaleString()} 元`).join('\n')}`)].join('\n');
};

export const UnpaidPanel: React.FC<{ rows: UnpaidRow[]; onOpen: (voucherId: string) => void; onChanged: () => Promise<void> }> = ({ rows, onOpen, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('');
  /** 同一個人欠好幾筆併在一起，欠最多的在上面 */
  const people = useMemo(() => {
    const m = new Map<string, UnpaidRow[]>();
    for (const r of rows) m.set(r.name.trim(), [...(m.get(r.name.trim()) ?? []), r]);
    return [...m.entries()].map(([name, xs]) => ({ name, xs: xs.slice().sort((a, b) => a.date.localeCompare(b.date)), amount: sum(xs) }))
      .sort((a, b) => b.amount - a.amount);
  }, [rows]);
  const text = reminder(rows);
  const markPaid = async (r: UnpaidRow) => {
    if (!confirm(`${r.name} 已還「${r.item}」${nt(r.amount)}？\n\n還款日期記今天；要記別天請點項目名稱進去改。`)) return;
    setBusy(true);
    try { await setAdvancePaid([r.id], todayLocal()); } catch (e) { alert(reason(e, '更新失敗，請稍後再試')); }
    await onChanged(); setBusy(false);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied('ok'); } catch { setCopied('fail'); }
  };
  if (!rows.length) return <p className="text-center text-gray-400 py-16">目前沒有人欠款</p>;
  return (
    <div>
      <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">{people.length} 人還沒還，共 <strong className="text-red-700">{nt(sum(rows))}</strong></p>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-temple-red/40 text-temple-red text-sm font-medium hover:bg-temple-red/5">
          {copied === 'ok' ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
          {copied === 'ok' ? '已複製，可以貼到 LINE' : '複製催款文字'}
        </button>
      </div>
      {copied === 'fail' && (
        <div className="px-5 py-3 border-b border-gray-100">
          <p className="text-sm text-gray-600 mb-1">瀏覽器不讓網站複製，請全選下面文字自己複製：</p>
          <textarea readOnly rows={6} value={text} onFocus={e => e.target.select()} className={`${box} w-full`} />
        </div>
      )}
      <ul className="divide-y divide-gray-100">
        {people.map(p => (
          <li key={p.name} className="px-5 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-bold text-gray-800 break-words min-w-0">{p.name}</p>
              <p className="font-bold text-red-700 whitespace-nowrap">欠 {nt(p.amount)}</p>
            </div>
            {p.xs.map(r => (
              <div key={r.id} className="mt-2 flex items-center justify-between gap-3">
                <button type="button" onClick={() => onOpen(r.voucherId)} className="min-w-0 text-left text-sm text-gray-600 hover:text-temple-red">
                  <span className="underline underline-offset-4 decoration-gray-300 break-words">{r.item}</span>
                  <span className="block text-xs text-gray-500">{nt(r.amount)}・{day(r.date)} 代墊，{daysSince(r.date) ? `已 ${daysSince(r.date)} 天` : '今天'}</span>
                </button>
                <PaidButton paid={false} busy={busy} label={`${r.name} ${r.item}標記已還`} onClick={() => void markPaid(r)} />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
};
