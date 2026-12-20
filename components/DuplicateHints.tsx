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
