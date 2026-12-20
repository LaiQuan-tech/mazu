/** 「可能是同一個人」的提醒列，信眾資訊與會員資訊共用。判斷規則在 services/duplicateHints.ts */
import React, { useState } from 'react';
import { DupHint } from '../services/duplicateHints';

const FIRST = 3;

export const DuplicateHints: React.FC<{
  hints: DupHint[]; labelOf: (id: string) => React.ReactNode; busy: boolean;
  action: string; onAction: (h: DupHint) => void; onDismiss: (h: DupHint) => void;
}> = ({ hints, labelOf, busy, action, onAction, onDismiss }) => {
  const [all, setAll] = useState(false);
  if (!hints.length) return null;
  return (
    <section className="mb-5 border-l-4 border-amber-400 bg-amber-50 px-4 py-3" aria-label="可能是同一個人">
      <h3 className="text-sm font-semibold text-amber-900">可能是同一個人 {hints.length} 組</h3>
      <ul className="mt-1 divide-y divide-amber-200/70">
        {(all ? hints : hints.slice(0, FIRST)).map(h => (
          <li key={`${h.a}|${h.b}`} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <div className="flex-1 min-w-[13rem]">
              <p className="font-semibold text-gray-800 break-words">{labelOf(h.a)} <span className="font-normal text-gray-500">和</span> {labelOf(h.b)}</p>
              <p className="text-xs text-amber-900">{h.reason}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => onAction(h)}
                className="px-3 py-1.5 rounded-lg bg-temple-red text-white text-sm hover:bg-[#5C4310] disabled:opacity-40">{action}</button>
              <button type="button" disabled={busy} onClick={() => onDismiss(h)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-sm hover:bg-gray-50 disabled:opacity-40">不是同一人</button>
            </div>
          </li>
        ))}
      </ul>
      {hints.length > FIRST && (
        <button type="button" onClick={() => setAll(v => !v)} className="mt-1 text-sm text-amber-900 underline underline-offset-2">
          {all ? '收起' : `看全部 ${hints.length} 組`}</button>
      )}
    </section>
  );
};

/**
 * 會員詳情裡手動合併另一個帳號（2026-12-21 廟方：「會員帳號也要可以合併，不只信眾資料」）。
 * 系統沒提醒到的（兩邊資料都不一樣）也要有辦法併。
 */
export const AccountMerge: React.FC<{
  people: { id: string; search: string }[]; suggested: string[];
  labelOf: (id: string) => React.ReactNode; busy: boolean; onMerge: (id: string) => void;
}> = ({ people, suggested, labelOf, busy, onMerge }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const hits = query ? people.filter(p => p.search.toLowerCase().includes(query)) : people.filter(p => suggested.includes(p.id));
  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(v => !v); setQ(''); }}
        className="px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50">
        {open ? '取消合併' : '合併另一個會員帳號'}
      </button>
      {open && (
        <div className="mt-3 max-w-xl">
          <label className="block text-sm text-gray-700">他的另一個帳號是哪一個？
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="搜尋姓名 / 電話 / 信箱"
              className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:border-temple-red" />
          </label>
          <ul className="mt-2 divide-y divide-gray-100">
            {hits.slice(0, 8).map(p => (
              <li key={p.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <p className="flex-1 min-w-[12rem] text-gray-800 break-words">{labelOf(p.id)}</p>
                <button type="button" disabled={busy} onClick={() => onMerge(p.id)}
                  className="px-3 py-1.5 rounded-lg bg-temple-red text-white text-sm hover:bg-[#5C4310] disabled:opacity-40">合併顯示</button>
              </li>
            ))}
          </ul>
          {query && !hits.length && <p className="mt-1 text-sm text-gray-600">找不到。他可能還沒填會員資料，或已經跟這一位合併了。</p>}
          {hits.length > 8 && <p className="mt-1 text-xs text-gray-500">還有 {hits.length - 8} 位，多打幾個字縮小範圍</p>}
        </div>
      )}
    </div>
  );
};
