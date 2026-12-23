import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import { ScriptureVerseRecord } from '../types';
import { getScriptureVerses, mapScriptureRow } from '../services/supabase';
// 2026-11-20 起用古代畫紙色票（鍵名同 INK，換回青花紙只要改這一行）
import { SCROLL as INK, SCROLL_SUTRA as SUTRA, AGED_PAPER_TEXTURE, AGED_PAPER_EDGES } from './inkTheme';
import { sectionHeading } from '../services/scriptureText';


// 由環境變數推導，避免專案搬遷時圖片 404
const STORAGE_BASE = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/site-images`;

interface ScripturePageProps {
  onBack: () => void;
  /** 換到不含註解的全文版（/scripture/full） */
  onOpenFull: () => void;
}

/**
 * 註解收合時露出的高度：兩行。行高是 2.2（見 .sp-note），所以 4.4em。
 * 只露兩行而不是整段藏起來，是讓人知道「這裡有註解、大概在講什麼」再決定要不要點開。
 */
const NOTE_PEEK = '4.4em';
/** 短到兩行就放得下的註解不給展開鈕，按了也不會多出任何字 */
const NOTE_PEEK_CHARS = 60;

/** 結尾的延伸閱讀連結：跟全文版那幾顆同一個樣子 */
const outroLink: React.CSSProperties = {
  color: INK.ink, background: INK.btnFace, border: `1px solid ${INK.btnEdge}`, borderRadius: 999,
  padding: '10px 20px', fontSize: 15, letterSpacing: '.12em', textDecoration: 'none',
  display: 'inline-flex', alignItems: 'center',
};

const getImageUrl = (imagePath: string | null) => {
  if (!imagePath) return null;
  return `${STORAGE_BASE}/${imagePath}`;
};

// 解析「• 」開頭的行為清單，其餘保持段落
const renderAnnotation = (text: string): React.ReactNode[] => {
  const lines = text.split('\n');
  const nodes: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (key: string) => {
    if (bullets.length === 0) return;
    nodes.push(
      <ul key={key} style={{ margin: '6px 0', padding: 0, listStyle: 'none' }}>
        {bullets.map((b, j) => (
          <li key={j} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4em', marginBottom: 3 }}>
            <span style={{ color: INK.gold, flexShrink: 0, lineHeight: 'inherit' }}>•</span>
            <span>{b}</span>
          </li>
        ))}
      </ul>
    );
    bullets = [];
  };

  lines.forEach((line, i) => {
    if (line.startsWith('• ')) {
      bullets.push(line.slice(2));
    } else {
      flushBullets(`ul-${i}`);
      if (line.trim()) {
        nodes.push(<span key={`t-${i}`}>{line}<br /></span>);
      }
    }
  });
  flushBullets('ul-last');
  return nodes;
};



/** 經文一段。memo：只有這一段的 open／active 變了才重畫（見呼叫處的註解） */
const VerseSection = React.memo(({ section, idx, active, open, onToggle }: {
  section: ScriptureVerseRecord; idx: number; active: boolean; open: boolean; onToggle: (id: string) => void;
}) => {
  const isEven = idx % 2 === 0;
  const imgUrl = getImageUrl(section.imagePath);
  return (
    // id＝錨點（/scripture#s12 直接跳到第 12 段），與 prerender 的 noscript 同名
    <div key={section.id} id={`s${section.sectionNumber}`} data-section-idx={idx} style={{ scrollMarginTop: 64 }}>
      <hr className="brush-line" />
      {/* 原本每節 minHeight 70vh，136 節就是將近一百屏。註解收合之後內容本身已經不高，
          留著那個下限頁面一個像素都不會變短，所以拿掉、只留上下內距。 */}
      <section aria-labelledby={`s${section.sectionNumber}-h`} style={{ padding: 'clamp(40px,6vh,72px) clamp(20px,5vw,72px)', display: 'flex', alignItems: 'center', position: 'relative' }}>
        {/* 這一段的小標。畫面上不顯示（插圖、經文與段號浮水印已經講完了），
            給 Google 算繪後的頁面、AI 與讀屏軟體：原本 136 段在算繪後的頁面上一個小標都沒有，
            只有 noscript 版才有。文字與 prerender 的 noscript 小標同一套取字（sectionHeading） */}
        <h2 id={`s${section.sectionNumber}-h`} className="sr-only">{sectionHeading(section)}</h2>

        {/* Per-section background glow */}
        <div style={{
          position: 'absolute',
          [isEven ? 'right' : 'left']: '-8%',
          top: '15%',
          width: '55%', height: '70%',
          background: `radial-gradient(ellipse, ${INK.glow}, transparent 68%)`,
          borderRadius: '50%',
          pointerEvents: 'none',
        }} />

        {/* Watermark section number：當前章節亮度提升 */}
        <span className={`sp-watermark${active ? ' sp-watermark-active' : ''}`} style={{ position: 'absolute', top: '50%', [isEven ? 'right' : 'left']: '3%', transform: 'translateY(-50%)', fontSize: 'clamp(60px,11vw,150px)', color: 'rgba(122,92,50,.07)', fontWeight: 700, lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }}>
          {String(section.sectionNumber).padStart(3, '0')}
        </span>

        {/* sp-section-inner：手機版 CSS 強制 column（繪圖在上） */}
        <div className="sp-section-inner" style={{ maxWidth: 1060, margin: '0 auto', width: '100%', display: 'flex', flexDirection: isEven ? 'row' : 'row-reverse', alignItems: 'center', gap: 'clamp(24px,5vw,72px)', flexWrap: 'wrap' }}>

          {/* 插圖：外層 sp-img-float 做 idle 浮動，內層 sp-parallax-wrap 做 JS 滾動視差，互不干擾 */}
          {imgUrl && (
            <div className="sp-img-float" style={{ flex: '0 0 auto', width: 'clamp(180px,38%,400px)' }}>
              <div className="sp-parallax-wrap" style={{ width: '100%' }}>
                <div className={isEven ? 'sp-left' : 'sp-right'}>
                  <img
                    src={imgUrl}
                    alt=""
                    loading="lazy"
                    style={{ width: '100%', display: 'block', filter: `drop-shadow(0 10px 36px ${INK.shadow})` }}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 文字。手機把這一層用 display:contents 攤掉（見樣式表的 .sp-text），
              讓經文與插圖變成同一層的 flex 項目、可以並排。 */}
          <div className="sp-text" style={{ flex: 1, minWidth: 200 }}>
            {/* sp-verse：scroll-reveal 時加 sp-in → .verse-char 逐字飄入 */}
            <div className="sp-verse" style={{ display: 'flex', justifyContent: isEven ? 'flex-end' : 'flex-start', marginBottom: 26 }}>
              {/* 字級 2026-11-09 從 clamp(18px,2.6vw,32px) 放大（廟方：「字有辦法大一點嗎」）：
                  手機 18 → 22px。欄線用 em 畫的，會跟著字級一起變。
                  **欄數多的那幾段要跟著縮**：直排的寬度＝欄數 × 1.75em ＋ 左右內距 2.5em，
                  最多的有九欄，22px 時 402px 寬，比 375 的手機還寬、被切掉一截（實測 7 段）。
                  所以每段各自算：放得下就 22px，放不下就縮到剛好（100vw − 48 是手機的可用寬）。 */}
              <div className="vert vert-sutra" style={{ color: SUTRA.gold, textShadow: `0 0 14px ${SUTRA.glow}`, fontSize: `min(clamp(22px,3vw,36px), calc((100vw - 48px) / ${(section.verse.split('\n').length * 1.75 + 2.5).toFixed(2)}))`, fontWeight: 900, letterSpacing: '.28em', lineHeight: 1.75, whiteSpace: 'pre' }}>
                {section.verse.split('').map((ch, ci) =>
                  ch === '\n'
                    ? <br key={`br${ci}`} />
                    : <span key={ci} className="verse-char" style={{ transitionDelay: `${0.05 + ci * 0.055}s` }}>{ch}</span>
                )}
              </div>
            </div>
            <div className="sp-up sp-d2 sp-rule" style={{ height: 1, marginBottom: 20, background: isEven ? `linear-gradient(to right, ${INK.goldLine}, transparent)` : `linear-gradient(to left, ${INK.goldLine}, transparent)` }} />
            {(() => {
              const canFold = section.annotation.length > NOTE_PEEK_CHARS;
              const isOpen = !canFold || open;
              const noteId = `sp-note-${section.id}`;
              return (
                <div className="sp-note" style={{ maxWidth: 640 }}>
                  {/* **註解這一塊不做進場動畫**（2026-12-06 廟方：「展開解說常常點不開」）：原本 sp-up sp-d3
                      要淡入＋往上滑 1.2 秒，手機上字一出現就去點，按鈕還在移動、點空了。經文的逐字動畫照舊 */}
                  {/* 收合時整塊註解都可以點開，不必瞄準那行小字 */}
                  <div id={noteId} onClick={isOpen ? undefined : () => onToggle(section.id)} style={{
                    cursor: isOpen ? 'auto' : 'pointer',
                    color: SUTRA.text, fontSize: 'clamp(16px,1.7vw,18px)', lineHeight: 2.2, letterSpacing: '.05em',
                    // 收合時用遮罩把第二行淡出，看得出「下面還有」而不是被一刀切掉
                    ...(isOpen ? {} : {
                      maxHeight: NOTE_PEEK, overflow: 'hidden',
                      WebkitMaskImage: 'linear-gradient(to bottom, #000 45%, transparent)',
                      maskImage: 'linear-gradient(to bottom, #000 45%, transparent)',
                    }),
                  }}>
                    {renderAnnotation(section.annotation)}
                  </div>
                  {canFold && (
                    <button type="button" onClick={() => onToggle(section.id)}
                      aria-expanded={isOpen} aria-controls={noteId}
                      style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 6, color: INK.ink, background: 'transparent', border: 'none', padding: '12px 20px 12px 0', minHeight: 48, fontSize: 16, letterSpacing: '.12em', cursor: 'pointer', touchAction: 'manipulation' }}>
                      {isOpen ? '收合解說' : '展開解說'}
                      <ChevronDown size={16} aria-hidden="true" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </section>
    </div>
  );
});

/** /scripture 的 HTML 嵌著的經文（prerender 的 scripture-seed）。沒有或壞掉就回空陣列，照舊去抓 */
const readScriptureSeed = (): ScriptureVerseRecord[] => {
  try {
    const el = document.getElementById('scripture-seed');
    if (!el?.textContent) return [];
    const rows = JSON.parse(el.textContent);
    return Array.isArray(rows) ? rows.map(mapScriptureRow) : [];
  } catch { return []; }
};

const ScripturePage: React.FC<ScripturePageProps> = ({ onBack, onOpenFull }) => {
  const [atTop, setAtTop] = useState(true);
  // build 時嵌在 HTML 裡的經文（scripts/prerender.js 的 scripture-seed）：有就先用它畫，不必等網路
  const [verses, setVerses] = useState<ScriptureVerseRecord[]>(readScriptureSeed);
  const [loading, setLoading] = useState(() => readScriptureSeed().length === 0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [currentSection, setCurrentSection] = useState(0);
  /**
   * 展開了哪幾段的註解（廟方 2026-11-09：「每一段的註解做收折，這樣整個網頁會比較短」）。
   *
   * **收起來的註解仍然整段在 DOM 裡**，只是用 max-height 遮住——不可以改成條件式渲染。
   * 這一頁是全站 SEO 最重要的一頁，而它的價值就是那 136 段註解；Google 會讀被收合的文字，
   * 但讀不到根本不存在的文字。
   */
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const allOpen = verses.length > 0 && openNotes.size === verses.length;
  // useCallback：VerseSection 是 memo，傳新的函式進去等於每次都重畫
  const toggleNote = useCallback((id: string) => setOpenNotes(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const rafRef = useRef<number>(0);

  // 掛載時把 body 背景改成頁面底色，避免捲動慣性時露白
  useEffect(() => {
    const prev = document.body.style.backgroundColor;
    document.body.style.backgroundColor = INK.paper;
    // 哀悼灰階期間這一頁不套用（2026-11-29 廟方：「天上聖母經頁怪怪的，不用灰色濾鏡，維持古紙水墨風格即可」）。
    // 直接把 html.mourning 拿掉、離開時放回去：只對頁內元素開例外的話，固定導覽列與古紙底色還是會被那套規則影響
    const root = document.documentElement;
    const mourning = root.classList.contains('mourning');
    if (mourning) root.classList.remove('mourning');
    return () => {
      document.body.style.backgroundColor = prev;
      if (mourning) root.classList.add('mourning');
    };
  }, []);

  // 每次開啟頁面都重新 fetch 最新資料（後台改了經文不必等部署）。
  // 有嵌好的那份就不顯示「載入中」、背景抓；內容一樣就不重畫，免得插圖與錨點跳動
  useEffect(() => {
    window.scrollTo(0, 0);
    const seeded = verses.length > 0;
    if (!seeded) setLoading(true);
    getScriptureVerses()
      .then(fresh => setVerses(prev => (JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh)))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  /**
   * `/scripture#s12` 直接跳到第 12 段（2026-11-10）。分享某一段、AI 引用某一段都靠它。
   * 瀏覽器自己的錨點跳轉發生在載入當下，那時經文還沒抓回來、元素不存在，所以資料到了再跳。
   * **跳兩次**：上方的插圖是 lazy 的，靠近畫面的那幾張載入後會把目標往下推（同公佈欄深連結那條）。
   * 用 instant：開了減少動態效果的裝置上 smooth 會整個取消。
   */
  useEffect(() => {
    if (verses.length === 0) return;
    const m = window.location.hash.match(/^#(s\d+)$/);
    if (!m) return;
    const go = () => {
      const el = document.getElementById(m[1]);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'instant' });
    };
    const r = requestAnimationFrame(go);
    const t = window.setTimeout(go, 900);
    return () => { cancelAnimationFrame(r); window.clearTimeout(t); };
  }, [verses]);

  // Nav transparency + scroll progress bar
  useEffect(() => {
    // 一幀最多算一次（捲動事件一秒可以來上百次），進度取到千分之一，沒變就不觸發重畫
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setAtTop(window.scrollY < window.innerHeight * 0.9);
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(docHeight > 0 ? Math.round((window.scrollY / docHeight) * 1000) / 1000 : 0);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  // Current section tracker
  useEffect(() => {
    if (verses.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          const idx = parseInt((e.target as HTMLElement).dataset.sectionIdx || '0');
          setCurrentSection(idx + 1);
        }
      }),
      { threshold: 0.4 }
    );
    document.querySelectorAll('[data-section-idx]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [verses]);

  // ── Scroll effects：視差 ＋ scroll-based reveal（整合在同一個 tick）──────
  // Reveal 用 scroll event + pending[] 取代 IntersectionObserver，
  // 避免非同步競態（資料載入後 user 已滑過的節不補觸發）以及
  // lazy 圖片高度為 0 時 IntersectionObserver 偵測不到的問題。
  useEffect(() => {
    if (verses.length === 0) return;

    let pending: Element[] = [];
    let initRaf = 0;

    const tick = () => {
      const isMobile = window.innerWidth < 768;
      const vhCenter = window.innerHeight / 2;
      const scrollY = window.scrollY;

      // ── 1. Reveal：批次顯示進入視口的節 ──
      // 桌機閾值 1.5 × vh（提前 1.5 個螢幕高度就觸發動畫），
      // 確保使用者開啟頁面後第一節就已動畫完成，不需要先往下滾。
      // 手機 1.15（行為已確認正常，不動）。
      const revealThreshold = isMobile ? 1.15 : 1.5;
      pending = pending.filter(el => {
        if (el.getBoundingClientRect().top < window.innerHeight * revealThreshold) {
          el.querySelectorAll('.sp-up, .sp-left, .sp-right, .sp-verse')
            .forEach(child => child.classList.add('sp-in'));
          return false;
        }
        return true;
      });

      // ── 2. 插圖視差 + 縮放呼吸感（desktop only）──
      // ⚠ getBoundingClientRect() 包含已套用的 transform 位移，
      //   直接用作輸入會形成「回授迴圈」（越算越偏）。
      //   修法：先減去上一次套用的 translateY，還原真實版面位置，再算新偏移。
      if (!isMobile) {
        document.querySelectorAll<HTMLElement>('.sp-parallax-wrap').forEach((el) => {
          const m = el.style.transform.match(/translateY\(([-\d.]+)px\)/);
          const prevY = m ? parseFloat(m[1]) : 0;          // 先前套用的 Y 偏移
          const rect = el.getBoundingClientRect();
          const trueTop = rect.top - prevY;                 // 還原真實（無 transform）的 viewport top
          const h = el.offsetHeight;                        // 未縮放的實際高度
          const raw = (trueTop + h / 2) - vhCenter;
          const offset = Math.max(-72, Math.min(72, raw * 0.30));
          const normalized = Math.min(1, Math.abs(raw) / (window.innerHeight * 0.65));
          const scale = 1.04 - 0.08 * normalized;
          el.style.transform = `translateY(${offset}px) scale(${scale})`;
        });
      } else {
        // 手機切換時清除可能殘留的桌機 transform
        document.querySelectorAll<HTMLElement>('.sp-parallax-wrap').forEach((el) => {
          el.style.transform = '';
        });
      }

      // ── 3. 水印數字視差（desktop only）──
      // 用 closest('section') 的中心計算 raw，避免自身 transform 產生回授
      if (!isMobile) {
        document.querySelectorAll<HTMLElement>('.sp-watermark').forEach((el) => {
          const section = el.closest<HTMLElement>('section');
          if (!section) return;
          const sr = section.getBoundingClientRect();
          const raw = (sr.top + sr.height / 2) - vhCenter;
          el.style.transform = `translateY(calc(-50% + ${raw * 0.10}px))`;
        });
      }

      // ── 4. Hero 視差 ──
      if (scrollY < window.innerHeight * 1.2) {
        document.querySelectorAll<HTMLElement>('.hero-char').forEach((el) => {
          el.style.transform = `translateY(${-scrollY * 0.25}px)`;
        });
        const heroGlow = document.querySelector<HTMLElement>('.hero-glow');
        if (heroGlow) heroGlow.style.transform = `translateX(-50%) translateY(${-scrollY * 0.12}px)`;
        const heroSub = document.querySelector<HTMLElement>('.hero-sub');
        if (heroSub) heroSub.style.transform = `translateY(${-scrollY * 0.08}px)`;
      }

      // ── 5. 閱讀焦點淡出（desktop only）──
      if (!isMobile) {
        document.querySelectorAll<HTMLElement>('[data-section-idx]').forEach((el) => {
          const rect = el.getBoundingClientRect();
          el.style.transition = 'opacity 0.9s ease';
          el.style.opacity = rect.bottom < -80 ? '0.55' : '1';
        });
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    // rAF：確保 React DOM commit 完成後再查 DOM（layout 穩定）
    initRaf = requestAnimationFrame(() => {
      pending = Array.from(
        // data-outro：結尾那一塊也要算進來，否則它的 sp-up 永遠拿不到 sp-in、整塊透明（2026-11-29 廟方：「最後應該要有一段文字」——其實有，只是看不見）
        document.querySelectorAll('[data-intro], [data-section-idx], [data-outro]')
      );
      tick();
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(initRaf);
    };
  }, [verses]);

  return (
    // overflow-x:'clip' 而非 'hidden'：
    // CSS 規範：overflow-x:hidden 會讓瀏覽器把 overflow-y 自動設為 auto，
    // 使根 div 變成獨立捲動容器，攔截桌機滑鼠滾輪事件，window.scroll 不觸發。
    // 'clip' 同樣截斷水平溢出，但不建立 BFC，不產生捲動容器。
    <div style={{ backgroundColor: INK.paper, backgroundImage: AGED_PAPER_TEXTURE, minHeight: '100vh', fontFamily: '"Noto Serif TC", "思源宋體", Georgia, serif', overflowX: 'clip' }}>
      {/* 古紙的四邊泛黃與霉斑（inkTheme 的 AGED_PAPER_EDGES，2026-11-29 廟方：「可以更古樸一點嗎」） */}
      <div aria-hidden="true" style={AGED_PAPER_EDGES} />
      <style>{`
        /* ── Entrance animations ── */
        .sp-up   { opacity:0; transform:translateY(40px);
                   transition:opacity 0.85s cubic-bezier(0.16,1,0.3,1),
                              transform 0.85s cubic-bezier(0.16,1,0.3,1); }
        .sp-left { opacity:0; transform:translateX(-72px) scale(0.96);
                   transition:opacity 0.85s cubic-bezier(0.16,1,0.3,1),
                              transform 0.85s cubic-bezier(0.16,1,0.3,1); }
        .sp-right{ opacity:0; transform:translateX(72px)  scale(0.96);
                   transition:opacity 0.85s cubic-bezier(0.16,1,0.3,1),
                              transform 0.85s cubic-bezier(0.16,1,0.3,1); }
        .sp-up.sp-in   { opacity:1; transform:translateY(0); }
        .sp-left.sp-in { opacity:1; transform:translateX(0) scale(1); }
        .sp-right.sp-in{ opacity:1; transform:translateX(0) scale(1); }
        .sp-d1 { transition-delay:.10s; } .sp-d2 { transition-delay:.22s; } .sp-d3 { transition-delay:.36s; }
        /* ── Parallax wrappers ── */
        .sp-parallax-wrap { will-change:transform; }
        .sp-watermark     { will-change:transform; }
        /* ── Helpers ── */
        .vert { writing-mode:vertical-rl; text-orientation:mixed; }
        /*
          經文的金欄線——青花紙寫經本最認得出來的特徵（廟方 2026-10-17 指定的參考圖）。

          **用背景漸層畫，不是用真的元素**：欄數隨經文長短變動，畫成元素就得在
          JS 裡數字數；而且字級是 clamp()、會隨視窗變，元素的位置會跟不上。
          週期寫成 1.75em：vertical-rl 之下 line-height 就是「一欄的寬度」，
          （※ 這段註解裡不可以出現反引號——整個樣式表是 JSX 的樣板字串，
            一個反引號就把字串截斷，型別檢查會噴一長串位置不對的錯，見 CLAUDE.md）
          而 em 相對的是這個元素自己的字級，所以字級一變欄線自己跟著變。
          從右邊起算，因為直排是由右往左。
        */
        .vert-sutra {
          padding: 1.1em 1.25em;
          background-image: repeating-linear-gradient(
            to left,
            ${INK.rule} 0, ${INK.rule} 1px,
            transparent 1px, transparent 1.75em);
          border-top: 1px solid ${INK.frame};
          border-bottom: 1px solid ${INK.frame};
        }
        /*
          上下**只有一條金細線，沒有龍紋**（廟方 2026-10-17：「太花俏」）。
          做過一版金龍紋邊帶（團龍小圖＋background-repeat:space 排成一列），
          技術上成立、也讀得出是龍，但放在整頁都是金欄線與金字的版面上，
          視覺重量壓過了經文本身——這一頁的主角是那 136 節經文。
          要再加回來，素材是 public/pattern-dragon.png，見 git 歷史。
        */
        .brush-line { border:none; height:1px; background:linear-gradient(to right, transparent, ${INK.gold}, transparent); opacity:.55; margin:0 auto; max-width:560px; }
        .scroll-rail { position:fixed; top:0; bottom:0; width:4px; background:linear-gradient(to bottom,${INK.gold},#B8955E,${INK.gold}); opacity:.18; pointer-events:none; z-index:40; }
        @keyframes sp-bounce { 0%,100%{transform:translateX(-50%) translateY(0)} 50%{transform:translateX(-50%) translateY(8px)} }
        @keyframes sp-ring   { 0%{box-shadow:0 0 0 0 rgba(122,92,50,.55)} 70%{box-shadow:0 0 0 16px rgba(122,92,50,.0)} 100%{box-shadow:0 0 0 0 rgba(122,92,50,.0)} }
        .sp-scroll-btn { transition: opacity .25s, transform .25s; }
        .sp-scroll-btn:hover { opacity:.95; transform: translateX(-50%) scale(1.04) !important; }
        /* ── Hero 字元進場 ── */
        @keyframes sp-hero-char {
          from { opacity:0; transform:translateY(55px) scale(0.85); }
          to   { opacity:0.9; transform:translateY(0) scale(1); }
        }
        .hero-char-in { display:inline-block; animation: sp-hero-char 1.4s cubic-bezier(0.16,1,0.3,1) both; }
        /* ── Hero 副標題淡入上移 ── */
        @keyframes sp-fade-up {
          from { opacity:0; transform:translateY(18px); }
          to   { opacity:1; transform:translateY(0); }
        }
        /* ── 香煙粒子 ── */
        .sp-particle {
          position:absolute; border-radius:50%;
          background:rgba(122,92,50,.45); pointer-events:none;
          animation: sp-rise linear infinite;
        }
        @keyframes sp-rise {
          0%   { opacity:0; transform:translateY(0); }
          15%  { opacity:.5; }
          85%  { opacity:.15; }
          100% { opacity:0; transform:translateY(-90px); }
        }
        /* ── 豎排經文逐字飄入 ── */
        .verse-char {
          display:inline-block; opacity:0; transform:translateY(10px);
          transition: opacity 0.4s ease, transform 0.4s ease;
        }
        .sp-verse.sp-in .verse-char { opacity:1; transform:translateY(0); }
        /* ── 插圖浮動感（idle float） ── */
        .sp-img-float { animation: sp-img-float 5s ease-in-out infinite; }
        @keyframes sp-img-float {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-9px); }
        }
        /* ── 水印當前章節高亮 ── */
        .sp-watermark { will-change:transform; transition:color 0.8s ease; }
        .sp-watermark-active { color:rgba(122,92,50,.13) !important; }
        /* ── Mobile ── */
        @media (max-width: 767px) {
          /* ── 插圖與經文並排，塞不下才把插圖擠到上面 ──
             舊版是 .sp-section-inner 強制 flex-direction:column：不管經文多短，
             插圖一律在最上方，短的經文旁邊就留一大片空白（廟方回報）。改成由內容決定。

             關鍵是 .sp-text 用 display:contents 把「文字」那一層的框拿掉，讓它的三個
             子元素（經文／分隔線／註解）升格成 .sp-section-inner 的 flex 項目。
             插圖與**經文**因此成為同一層，才可能並排；分隔線與註解各自吃滿一行。
             桌機不受影響（這段只在 767px 以下）。

             排版規則：
               經文  flex:0 0 auto   直排的自然寬度（幾欄就是幾欄），不縮
               插圖  flex:1 1 140px  吃掉經文剩下的空間；140px 同時是換行門檻——
                     經文寬到 140+經文 > 容器時，flex-wrap 就把插圖擠到上一行
               註解  flex-basis:100%  永遠自己一行
             插圖單獨一行時用 max-width 60% 收住，不讓它撐滿整個寬度。

             注意：這整段 CSS 在 JSX 的樣板字串裡，**註解不要寫反引號**，
             會把字串截斷（2026-09-02 踩過）。 */
          .sp-text { display: contents; }
          /* 置中：插圖有 max-width:60% 的上限，吃不下全部剩餘空間，
             預設的 justify-content:flex-start 會把餘白全堆在尾端——
             短經文那幾節整組被推到一邊、另一邊空 79px（實測第 33/34 節）。
             置中之後餘白平分兩側，插圖被擠到上一行時也會置中而不是貼邊。
             左右交錯仍由 row / row-reverse 決定，不受影響。 */
          .sp-section-inner { align-items: flex-end !important; justify-content: center !important; }
          .sp-img-float { flex: 1 1 140px !important; width: auto !important;
                          min-width: 0 !important; max-width: 60% !important;
                          /* 實測插圖永遠是該列最高的（268 vs 經文 92），
                             所以它自己定義列高、這行其實不生效；留著是為了
                             將來字級變大讓經文超過插圖時仍有合理行為。 */
                          align-self: center !important; }
          .sp-parallax-wrap { width:100% !important; }
          /* 經文靠上、插圖維持置中。
             短的經文（單欄佔 60 節，例如「為女聖人」四個字）配一張高插圖時，
             靠下對齊會讓那幾個字沉在插圖底部、上方一大片空（廟方回報）。
             直排的閱讀起點在右上，靠上才對得起閱讀順序。
             用 align-self 而不是改容器的 align-items：插圖仍然置中，
             只動經文這一項。 */
          .sp-verse { flex: 0 0 auto !important; align-self: flex-start !important; }
          .sp-rule, .sp-note { flex: 0 0 100% !important; }
          /* 手機版入場：小幅 translateX（不用 110vw，否則 getBoundingClientRect 會偏移） */
          .sp-left  { opacity:0; transform:translateX(-40px) scale(0.96) !important;
                      transition:opacity 0.85s cubic-bezier(0.16,1,0.3,1),
                                 transform 0.85s cubic-bezier(0.16,1,0.3,1) !important; }
          .sp-right { opacity:0; transform:translateX(40px)  scale(0.96) !important;
                      transition:opacity 0.85s cubic-bezier(0.16,1,0.3,1),
                                 transform 0.85s cubic-bezier(0.16,1,0.3,1) !important; }
          .sp-left.sp-in  { opacity:1; transform:translateX(0) scale(1) !important; }
          .sp-right.sp-in { opacity:1; transform:translateX(0) scale(1) !important; }
          .sp-progress { display:none !important; }
          /* 右側那條直式的在手機上不適用（螢幕窄、又跟直排內文打架），
             改成頂端一條橫的。**手機才是最需要它的地方**：這一頁有 136 節，
             小螢幕上更不知道自己讀到哪裡。 */
          .sp-progress-m { display:block !important; }
          /* 手機不做 idle 動畫 + 逐字動畫（效能） */
          .sp-img-float { animation:none !important; }
          .verse-char { opacity:1 !important; transform:none !important; transition:none !important; }
        }
      `}</style>

      {/* 手機版的閱讀進度（2026-10-30）。桌機維持右側那條直式的，這一條只在手機出現。

          **用 scaleX 不用 width**：寬度會觸發版面計算，而這個值每一次捲動都在變；
          scaleX 只跑合成層。右側那條直式的用的是 height（寫於它自己被加上去的時候），
          在這裡不照抄——手機那條媒體查詢裡寫著「不做 idle 動畫（效能）」，
          把一個每幀都在改版面的屬性加回手機上，正好是那句話要避免的事。

          **不重複顯示節號**：頁面上已經有「全經共 N 節」與每一節自己的水印數字，
          再掛一個「第幾／共幾」是同一件事講第三次。這一條只回答「還有多久」。 */}
      <div
        className="sp-progress-m"
        aria-hidden="true"
        style={{
          display: 'none', position: 'fixed', top: 0, left: 0, right: 0, height: 3,
          zIndex: 51, transformOrigin: 'left center',
          transform: `scaleX(${loading ? 0 : scrollProgress})`,
          background: `linear-gradient(to right, ${INK.gold}, ${INK.ink})`,
          transition: 'transform .12s linear', pointerEvents: 'none',
        }}
      />

      {/* Left decorative rail */}
      <div className="scroll-rail" style={{ left: 0 }} />

      {/* ── Right-side scroll progress indicator ── */}
      <div className="scroll-rail" style={{ right: 0 }} />
      {!loading && verses.length > 0 && (
        <div className="sp-progress" style={{
          position: 'fixed', right: 10, top: '50%', transform: 'translateY(-50%)',
          zIndex: 46, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
          pointerEvents: 'none',
        }}>
          <span style={{
            color: INK.inkFaint, fontSize: 9, letterSpacing: '.1em',
            writingMode: 'vertical-rl', lineHeight: 1.2, textAlign: 'center',
          }}>
            {currentSection > 0 ? currentSection : '―'}&thinsp;/&thinsp;{verses.length}
          </span>
          <div style={{ width: 2, height: 72, background: 'rgba(122,92,50,.22)', borderRadius: 1, overflow: 'hidden' }}>
            <div style={{
              width: '100%', height: `${scrollProgress * 100}%`,
              background: `linear-gradient(to bottom, ${INK.gold}, ${INK.ink})`,
              borderRadius: 1, transition: 'height .2s ease',
            }} />
          </div>
        </div>
      )}

      {/* ── Nav ── */}
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
        background: atTop ? 'transparent' : INK.navBar,
        backdropFilter: atTop ? 'none' : 'blur(10px)',
        // **線永遠是 1px，只換顏色**（2026-11-29 廟方：「表頭的細橫線，有時會閃一下，變很粗」）。
        // 原本是 none ↔ 1px solid 再加 transition:all：none 的線寬算成 medium（3px），
        // 一切換就先畫出 3px 的粗線再縮回 1px。現在只淡入淡出顏色，粗細不會動。
        borderBottom: `1px solid ${atTop ? 'transparent' : INK.goldLine}`,
        transition: 'background-color .4s ease, border-color .4s ease, backdrop-filter .4s ease',
      }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '10px 28px', display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
          <a href="/" onClick={e => { e.preventDefault(); onBack(); }} aria-label="回到和聖壇首頁" title="和聖壇首頁"
            style={{ display: 'flex', alignItems: 'center', justifySelf: 'start', lineHeight: 0 }}>
            {/* 左上角改成和聖壇 logo（2026-12-23 廟方：「回到上一頁」的箭頭很怪，換 logo 比較自然）。
                原本那顆 ‹ 其實就是回首頁，不是上一頁；從 Google 進來的人沒有「上一頁」。用真的 <a href="/">，檢索器也讀得到 */}
            <img src="/logo.png" alt="和聖壇" style={{ height: 40, width: 'auto', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(60,35,10,.3))' }} />
          </a>
          {/* 三欄格線置中（左右兩欄等寬），原本 space-between 左邊鈕 36px、右邊空位 88px，標題偏左 26px（2026-11-20 廟方指出）。
              paddingLeft 補掉最後一個字後面多出來的字距 */}
          <span style={{ color: INK.inkSoft, fontSize: 15, letterSpacing: '.35em', paddingLeft: '.35em' }}>天 上 聖 母 經</span>
          <div />
        </div>
      </div>

      {/* ── Hero（無獨立背景 div，與內文頁同色，自然銜接） ── */}
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        <div className="hero-glow" style={{ position: 'absolute', top: '25%', left: '50%', transform: 'translateX(-50%)', width: 480, height: 480, background: `radial-gradient(ellipse, ${INK.glow}, transparent 70%)`, borderRadius: '50%', pointerEvents: 'none' }} />
        {/* 香煙粒子 — 模擬香爐輕煙上升 */}
        {[0,1,2,3,4,5,6].map(i => (
          <div key={i} className="sp-particle" style={{
            bottom: '32%',
            left: `${41 + i * 2.8}%`,
            width: i % 2 === 0 ? '2px' : '3px',
            height: i % 2 === 0 ? '2px' : '3px',
            animationDelay: `${i * 0.55}s`,
            animationDuration: `${3.2 + i * 0.38}s`,
          }} />
        ))}
        <div style={{ position: 'relative', textAlign: 'center', zIndex: 1 }}>
          <p style={{ color: INK.inkFaint, fontSize: 12, letterSpacing: '.65em', paddingLeft: '.65em', marginBottom: 32, animation: 'sp-fade-up 0.9s ease 0.1s both' }}>和 聖 壇</p>
          {/*
            **這裡必須是 h1**：整頁原本一個標題標籤都沒有（2026-09-10 實測
            document.querySelectorAll('h1,h2,h3,h4') 回傳空陣列）。五個字是逐字
            動畫的 span，包在 div 裡看起來一樣，但螢幕閱讀器與不執行 JS 的
            AI 檢索器沒有任何依據判斷這頁在講什麼。
            Tailwind preflight 已把 h1 的字級與邊距重設為繼承，所以換標籤不影響外觀。
            CLAUDE.md 的驗收方法：每頁 h1 應該剛好 1 個。
          */}
          <h1 style={{ display: 'flex', justifyContent: 'center', gap: 'clamp(10px,3vw,44px)', marginBottom: 16 }}>
            {['天', '上', '聖', '母', '經'].map((ch, i) => (
              // 外層 .hero-char：JS 視差 translateY target
              // 內層 .hero-char-in：CSS 進場動畫（opacity + translateY），兩者不衝突
              <span key={i} className="hero-char" style={{ display: 'inline-block' }}>
                <span className="hero-char-in" style={{
                  fontSize: 'clamp(46px,7.5vw,100px)', color: SUTRA.gold, fontWeight: 900,
                  lineHeight: 1, textShadow: `0 3px 18px ${INK.shadow}, 0 0 28px ${SUTRA.glow}`,
                  animationDelay: `${0.3 + i * 0.14}s`,
                }}>{ch}</span>
              </span>
            ))}
          </h1>
          <p style={{ color: INK.inkSoft, fontSize: 'clamp(13px,2vw,20px)', letterSpacing: '.55em', paddingLeft: '.55em', marginBottom: 28, fontWeight: 500, animation: 'sp-fade-up 0.9s ease 1.2s both' }}>的　解　說　與　故　事</p>
          <hr className="brush-line" style={{ marginBottom: 28, maxWidth: 280, animation: 'sp-fade-up 0.9s ease 1.5s both' }} />
          <p className="hero-sub" style={{ color: INK.inkSoft, fontSize: 14, letterSpacing: '.35em', paddingLeft: '.35em', lineHeight: 2.2, animation: 'sp-fade-up 0.9s ease 1.7s both' }}>天上聖母護佑眾生・慈悲顯化・靈感無邊</p>
          <p style={{ color: INK.inkFaint, fontSize: 12, letterSpacing: '.2em', marginTop: 16, animation: 'sp-fade-up 0.8s ease 1.9s both' }}>
            {loading ? '載入中…' : `全經共 ${verses.length} 節`}
          </p>
        </div>
        <div className="sp-scroll-btn"
          onClick={() => window.scrollBy({ top: window.innerHeight * 0.9, behavior: 'smooth' })}
          style={{ position: 'absolute', bottom: 36, left: '50%', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, animation: 'sp-bounce 2.4s ease-in-out infinite', userSelect: 'none' }}>
          <span style={{ color: INK.inkSoft, fontSize: 12, letterSpacing: '.6em', paddingLeft: '.6em' }}>開 始 閱 讀</span>
          <div style={{
            width: 50, height: 50, borderRadius: '50%',
            border: `1.5px solid ${INK.btnEdge}`,
            background: INK.btnFace,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: INK.ink,
            animation: 'sp-ring 2.1s ease-out infinite',
          }}>
            <ChevronDown size={22} />
          </div>
        </div>
      </div>

      {/* ── 開場 ── */}
      <div data-intro="true" style={{ maxWidth: 680, margin: '0 auto', padding: '20px 32px 40px', textAlign: 'center' }}>
        <p className="sp-up" style={{ color: INK.inkFaint, fontSize: 12, letterSpacing: '.5em', marginBottom: 18 }}>✦ 按章節閱讀 ✦</p>
        {/* 原本這裡還有兩行引言（「聖母經乃歷代信眾虔誠奉誦之頌詞⋯⋯」），與封面那句
            「天上聖母護佑眾生・慈悲顯化・靈感無邊」講同一件事。2026-11-20 廟方：「這二段應該可以保留
            一段即可，這樣會更快進入經文」——留封面那句（短、在第一屏），這裡只剩讀法的兩顆鈕 */}
        {/* 兩種讀法給兩種人：要誦讀的人只要經文，要理解的人一段一段點開註解 */}
        <div className="sp-up sp-d1" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 8 }}>
          <button type="button" onClick={onOpenFull} style={{ color: INK.ink, background: INK.btnFace, border: `1px solid ${INK.btnEdge}`, borderRadius: 999, padding: '10px 22px', fontSize: 15, letterSpacing: '.15em', cursor: 'pointer' }}>
            {/* 原本「只看經文全文（誦讀用）」，廟方 2026-11-09 嫌長又饒舌。
                用全文頁自己標題裡的兩個詞，按鈕寫的就是點進去那一頁的名字 */}
            全文誦讀版
          </button>
          {!loading && verses.length > 0 && (
            <button type="button" aria-pressed={allOpen}
              onClick={() => setOpenNotes(allOpen ? new Set() : new Set(verses.map(v => v.id)))}
              style={{ color: INK.inkSoft, background: 'transparent', border: `1px solid ${INK.goldLine}`, borderRadius: 999, padding: '10px 22px', fontSize: 15, letterSpacing: '.15em', cursor: 'pointer' }}>
              {allOpen ? '收合全部解說' : '展開全部解說'}
            </button>
          )}
        </div>
      </div>

      {/* ── 各章節 ── */}
      {verses.map((section, idx) => (
        // 每一段抽成 memo 元件（2026-12-06 廟方：「展開解說常常點不開或反應慢」）：
        // 原本點一段的展開、或捲動時更新進度條，整頁 136 段（經文拆成上千個逐字 span）全部重畫一次
        <VerseSection key={section.id} section={section} idx={idx}
          active={currentSection === idx + 1} open={openNotes.has(section.id)} onToggle={toggleNote} />
      ))}

      {/* ── 結尾 ── */}
      <hr className="brush-line" />
      <div data-outro style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '72px 32px', background: `linear-gradient(to bottom, ${INK.paper}, ${INK.paperDeep})` }}>
        <div style={{ textAlign: 'center' }}>
          {/* 一句一欄：whiteSpace pre 讓 \n 真的換欄；高度用 em 跟著字級（四個字 × 含字距 1.35em ＋ 餘裕）。
              原本寫死 clamp(180px,26vw,320px)，桌機中等寬度時放不下四個字，「護佑眾／生」被拆開（2026-11-29） */}
          <div className="vert sp-up" style={{ color: SUTRA.gold, fontSize: 'clamp(16px,2.5vw,28px)', fontWeight: 300, letterSpacing: '.35em', lineHeight: 1.9, height: '6em', whiteSpace: 'pre', margin: '0 auto' }}>
            {'天上聖母\n護佑眾生\n萬古流芳\n聖恩永沐'}
          </div>
          <hr className="brush-line sp-up sp-d1" style={{ margin: '40px auto' }} />
          <p className="sp-up sp-d2" style={{ color: INK.inkFaint, fontSize: 13, letterSpacing: '.4em', lineHeight: 2.4 }}>和聖壇　敬獻</p>
          {/* 讀完之後往哪裡去（2026-11-29 廟方：「加上按鈕導引去其他頁，如果能幫助 SEO 會更好」）。
              **一律是真的 <a href>、文字寫清楚是什麼**：檢索器只跟連結、不按按鈕，
              連結文字就是它理解「那一頁在講什麼」的線索。全文版在同一個 App 裡切換，攔下點擊不重載；
              其他頁是一般連結（換頁重新載入，這一頁本來就是獨立的分支）。 */}
          <nav aria-label="延伸閱讀" className="sp-up sp-d3" style={{ marginTop: 40, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', maxWidth: 560 }}>
            <a href="/scripture/full" onClick={e => { e.preventDefault(); onOpenFull(); }} style={outroLink}>天上聖母經全文（誦讀版）</a>
            <a href="/lamps" style={outroLink}>新春點燈</a>
            <a href="/blessing" style={outroLink}>祈福活動</a>
            <a href="/booking" style={outroLink}>預約問事</a>
            <a href="/" onClick={e => { e.preventDefault(); onBack(); }} style={outroLink}>
              <ChevronLeft size={16} aria-hidden="true" style={{ marginRight: 2 }} />回和聖壇首頁
            </a>
          </nav>
        </div>
      </div>
    </div>
  );
};

export default ScripturePage;
