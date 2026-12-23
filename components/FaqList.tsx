/**
 * 全站共用的常見問題（2026-12-23 廟方：「FAQ 好幾頁都有，但格式不統一，可以有一致性嗎」）。
 * 樣式沿用首頁那一版（index.css 的 .faq-item）：上下細線分隔、紅色「問／答」、右邊金色小箭頭。
 * 原本首頁、認識媽祖（卡片＋「＋」）、承心環島（細線＋圖示箭頭）各寫一套。
 * 17 沐浴車已拆成另一個網站專案（廟方 2026-12-23：「不要管」），這裡不碰它。
 *
 * - 原生 <details>：鍵盤可操作、沒 JS 也能展開，答案一直在 DOM 裡（FAQPage 結構化資料要求看得到）。
 * - `itemClass(i)`：首頁要加進場動畫、第 4 題以後先收起來，其他頁不用。
 */
import React from 'react';

export type FaqEntry = { q: string; a: React.ReactNode };

const TONES = {
  temple: { mark: 'text-temple-red', answerMark: 'text-temple-red/70', line: 'divide-temple-gold/20 border-temple-gold/20', chevron: '#C49820' },
} as const;

const FaqList: React.FC<{ items: FaqEntry[]; tone?: keyof typeof TONES; itemClass?: (i: number) => string; className?: string }> =
  ({ items, tone = 'temple', itemClass, className = '' }) => {
    const t = TONES[tone];
    return (
      <div className={`divide-y border-y ${t.line} ${className}`} style={{ ['--faq-chevron' as string]: t.chevron }}>
        {items.map((f, i) => (
          <details key={f.q} className={`faq-item ${itemClass?.(i) ?? ''}`}>
            <summary>
              <span className={`${t.mark} mr-3 select-none`} aria-hidden="true">問</span>
              <span className="flex-1">{f.q}</span>
              <span className="faq-chevron" aria-hidden="true" />
            </summary>
            <div className="faq-answer">
              <span className={`${t.answerMark} mr-3 select-none`} aria-hidden="true">答</span>
              <div className="flex-1 min-w-0">{f.a}</div>
            </div>
          </details>
        ))}
      </div>
    );
  };

export default FaqList;
