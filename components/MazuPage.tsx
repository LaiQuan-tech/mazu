import React from 'react';
import StoryPage, { StoryBlock, renderInline } from './StoryPage';
import { lunarToSolar } from '../services/lunarCalendar';
import mazu from '../content/mazu.json';

/**
 * 認識媽祖（/mazu，2026-12-03 廟方：「用『媽祖』這個關鍵字，AI SEO 衝衝看」）
 *
 * 單打「媽祖」兩個字搶不過維基百科與大廟，這一頁對準的是「媽祖＋具體問題」：
 * 媽祖是誰、生日哪天、大媽二媽三媽、怎麼拜——AI 回答這類問題時會找整理好的段落引用。
 *
 * **內容只有一份：`content/mazu.json`**，scripts/prerender.js 用同一份產生 noscript
 * 與 FAQPage 結構化資料（FAQPage 的規則是標記的內容畫面上必須看得到）。
 * 聖誕日期不寫死：{{nextBirthday}}／{{nextAscension}} 依今天算「下一次」，
 * 寫死某一年的國曆，明年就是一句錯話（llms.txt 也明訂不要引用某年國曆當固定日期）。
 */

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

/** 下一次的農曆 month/day 是國曆哪天；今年的已過就算明年 */
export const nextLunarDate = (month: number, day: number, today = new Date()): { y: number; m: number; d: number; w: string } | null => {
  const todayYmd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    const ymd = lunarToSolar(year, month, day);
    if (ymd && ymd >= todayYmd) {
      const [y, m, d] = ymd.split('-').map(Number);
      return { y, m, d, w: WEEK[new Date(y, m - 1, d).getDay()] };
    }
  }
  return null;
};

/** 與 scripts/prerender.js 的 fillMazuDates 同一套句子，改一邊要改另一邊 */
export const fillMazuDates = (text: string, today = new Date()): string => {
  const b = nextLunarDate(3, 23, today);
  const a = nextLunarDate(9, 9, today);
  return text
    .replace('{{nextBirthday}}', b ? `下一次媽祖聖誕是 ${b.y} 年 ${b.m} 月 ${b.d} 日（星期${b.w}）。` : '')
    .replace('{{nextAscension}}', a ? `下一次是 ${a.y} 年 ${a.m} 月 ${a.d} 日（星期${a.w}）。` : '')
    .trim();
};

const MazuPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  // 插圖取自本壇《天上聖母經》的逐段插圖（2026-12-07 廟方：「名默娘可以放 16 的圖、天后位可以放 132 的圖」），
  // 圖下連回經文那一段（/scripture#s段號），讓讀「認識媽祖」的人走進聖母經
  const blocks: StoryBlock[] = mazu.sections.map(s => {
    const fig = mazu.figures.find(f => f.section === s.heading);
    return {
      heading: s.heading,
      paragraphs: s.paragraphs.map(p => fillMazuDates(p)),
      ...(fig ? {
        image: fig.src,
        imageAlt: fig.alt,
        caption: `出自《天上聖母經》第 ${fig.verse} 段 →`,
        captionHref: `/scripture#s${fig.verse}`,
        illustration: true,
      } : {}),
    };
  });

  return (
    <StoryPage
      eyebrow="天上聖母"
      title="認識媽祖"
      lead={mazu.lead}
      blocks={blocks}
      onBack={onBack}
      medallion="phoenix"
    >
      {/* 常見問題：與 prerender 的 FAQPage 標記同一份內容 */}
      <section aria-labelledby="mazu-faq" className="max-w-[65ch] mx-auto mt-16 sm:mt-20">
        <h2 id="mazu-faq" className="text-2xl sm:text-3xl font-bold text-temple-dark font-serif text-center">常見問題</h2>
        <div className="flex items-center justify-center gap-3 mt-3 mb-8" aria-hidden="true">
          <span className="w-12 h-px bg-temple-gold/70" />
          <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
          <span className="w-12 h-px bg-temple-gold/70" />
        </div>
        <div className="space-y-3">
          {mazu.faq.map((f, i) => (
            <details key={i} className="group rounded-xl border border-temple-gold/30 bg-white/70 px-5 py-4">
              <summary className="cursor-pointer list-none flex items-start justify-between gap-4 font-bold text-temple-dark text-lg">
                <span>{f.q}</span>
                <span className="shrink-0 text-temple-red transition-transform group-open:rotate-45" aria-hidden="true">＋</span>
              </summary>
              <p className="mt-3 text-gray-600 leading-loose">{renderInline(fillMazuDates(f.a))}</p>
            </details>
          ))}
        </div>
      </section>
    </StoryPage>
  );
};

export default MazuPage;
