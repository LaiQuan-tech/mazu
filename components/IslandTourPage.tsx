import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, X, ZoomIn } from 'lucide-react';
import StoryPage from './StoryPage';
import tour from '../content/island-tour.json';
import { getLineUrl, trackLine } from '../services/lineLink';

/**
 * 2027 承心環島路線（/island-tour，2026-12-12 廟方：「這是 2027 年一月的環島路線圖，有機會做成網頁版嗎」）。
 *
 * 插畫路線圖照原樣放（那是廟方請人畫的，網頁不重畫），但手機上圖裡的站名太小看不清楚，
 * 所以下面再把每天的行程列成文字：讀得到、找得到（點站名開 Google 地圖），Google 也讀得到。
 * **站名與順序只有一份：`content/island-tour.json`**，prerender 用同一份產生 noscript。
 * 2026-12-12 廟方更正是**順時針**（給了行程試算表），改成逐日行程。
 *
 * **地圖可以點**（同日廟方：「讓整張圖變成一個網頁，可以點來點去，而不是一張圖片而已」）：
 * 插畫上每一根紅色圖釘疊一顆透明按鈕（座標在 JSON 的 pins，原圖像素），點了在圖釘旁跳出
 * 站名、第幾天、Google 地圖；圖下的「依日期看路線」一天一天往前往後按，當天的圖釘會亮起來並標順序。
 * 插畫本身不重畫，換圖時 pins 要重量（顏色偵測的作法見 docs/handbook/media.md）。
 */

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const fmt = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m, d, w: WEEK[new Date(y, m - 1, d).getDay()] };
};

type Stop = { name: string; home?: boolean; kind?: string; tbd?: boolean };
type Day = { date: string; km: number; note?: string; stops: Stop[] };
const days = tour.days as Day[];
const allStops = days.flatMap(d => d.stops);
const templeCount = new Set(allStops.filter(x => !x.home && x.kind !== 'cleanup').map(x => x.name)).size;
const cleanupCount = allStops.filter(x => x.kind === 'cleanup').length;
const totalKm = Math.round(days.reduce((a, d) => a + d.km, 0));

const s = fmt(tour.start);
const e = fmt(tour.end);

type Pin = { x: number; y: number; stops: string[] };
const pins = tour.pins as Pin[];
const MAP_W = 1400;
const MAP_H = 2000;
/** 站名 → 第幾天（0 起算）。台北和聖壇第一天出發、最後一天回到，兩天都有 */
const daysOf = new Map<string, number[]>();
days.forEach((d, di) => d.stops.forEach(st => daysOf.set(st.name, [...(daysOf.get(st.name) ?? []), di])));
const dayLabel = (di: number) => { const f = fmt(days[di].date); return `第 ${di + 1} 天・${f.m}/${f.d}（${f.w}）`; };

/**
 * 環島期間打開這頁，直接顯示今天的行程（2026-12-12 廟方：「開始後，可以依當天日期顯示當天行程嗎」）。
 * 日期一律用台灣時間算：海外信眾、或半夜 12 點前後，用裝置時區會差一天。
 * 測試用：網址加 ?day=2027-01-11 假裝今天是那天。
 */
const todayYmd = (): string => {
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('day') : null;
  if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
};
const todayIndex = (): number | null => {
  const i = days.findIndex(d => d.date === todayYmd());
  return i >= 0 ? i : null;
};

const mapsHref = (name: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;

const IslandTourPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  /** 點開的圖釘（跳出說明） */
  const [openPin, setOpenPin] = useState<number | null>(null);
  /** 「依日期看路線」選的那一天；null＝全部 */
  const [today] = useState<number | null>(todayIndex);
  const [day, setDay] = useState<number | null>(today);
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpenPin(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** 那一天的圖釘，與每根圖釘在當天的順序（1 起算） */
  const dayOrder = new Map<number, number>();
  if (day !== null) {
    days[day].stops.forEach((st, si) => {
      const pi = pins.findIndex(p => p.stops.includes(st.name));
      if (pi >= 0 && !dayOrder.has(pi)) dayOrder.set(pi, si + 1);
    });
  }

  const showDay = (di: number | null, scroll = false) => {
    setDay(di);
    setOpenPin(null);
    if (scroll) mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const pop = openPin !== null ? pins[openPin] : null;
  // 說明卡放在圖釘旁邊；靠邊的往內長、靠下的往上長，才不會被裁掉
  const popStyle: React.CSSProperties | undefined = pop ? {
    ...(pop.x / MAP_W < 0.35 ? { left: `${Math.max(2, (pop.x / MAP_W) * 100 - 6)}%` }
      : pop.x / MAP_W > 0.65 ? { right: `${Math.max(2, 100 - (pop.x / MAP_W) * 100 - 6)}%` }
      : { left: `${(pop.x / MAP_W) * 100}%`, transform: 'translateX(-50%)' }),
    ...(pop.y / MAP_H > 0.55 ? { bottom: `${100 - (pop.y / MAP_H) * 100 + 2.5}%` } : { top: `${(pop.y / MAP_H) * 100 + 2.5}%` }),
  } : undefined;

  return (
  <StoryPage
    // 大標寫完整的「2027 台北和聖壇 承心環島」在手機上會斷成「承／心環島」，拆成小標＋大標
    eyebrow="2027 台北和聖壇"
    title="承心環島路線圖"
    lead={[
      `${s.y} 年 ${s.m} 月 ${s.d} 日（星期${s.w}）至 ${e.m} 月 ${e.d} 日（星期${e.w}），共 ${days.length} 天、約 ${totalKm.toLocaleString()} 公里。`
      + `從台北和聖壇出發，順時針先往東經宜蘭、花蓮、台東，繞過南端後沿西部北上，回到台北，`
      + `沿途參拜 ${templeCount} 間宮廟，另有 ${cleanupCount} 場淨灘。`,
    ]}
    blocks={[]}
    onBack={onBack}
    medallion="phoenix"
  >
    <figure className="max-w-xl mx-auto -mt-4">
      {/* 放在圖上面：手機右下角的浮動鈕會蓋到圖下方的「後一天」，而且按了要同時看得到地圖 */}
      {/* 依日期看路線：一天一天往前往後，當天的圖釘亮起來 */}
      <div className="mb-4 rounded-xl border border-temple-gold/40 bg-white/80 p-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="前一天"
            onClick={() => showDay(day === null ? days.length - 1 : Math.max(0, day - 1))}
            disabled={day === 0}
            className="shrink-0 w-10 h-10 rounded-full border border-temple-gold/50 flex items-center justify-center text-temple-red disabled:opacity-30">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0 text-center" aria-live="polite">
            {day === null ? (
              <button type="button" onClick={() => showDay(0)} className="text-temple-red font-bold">
                依日期看路線，從第 1 天開始 →
              </button>
            ) : (
              <>
                <div className="font-bold text-temple-dark">
                  {day === today && <span className="mourning-keep inline-block mr-1.5 px-2 py-0.5 rounded-full bg-temple-red text-white text-xs align-middle">今天</span>}
                  {dayLabel(day)}<span className="font-normal text-gray-500 text-sm whitespace-nowrap">・約 {days[day].km} 公里</span></div>
                <div className="text-sm text-gray-600 truncate">{days[day].stops.map(x => x.name).join(' → ')}</div>
              </>
            )}
          </div>
          <button type="button" aria-label="後一天"
            onClick={() => showDay(day === null ? 0 : Math.min(days.length - 1, day + 1))}
            disabled={day === days.length - 1}
            className="shrink-0 w-10 h-10 rounded-full border border-temple-gold/50 flex items-center justify-center text-temple-red disabled:opacity-30">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-xs text-gray-500">
          {today !== null && day !== today && <button type="button" onClick={() => showDay(today)} className="underline underline-offset-2 text-temple-red">回到今天</button>}
          {day !== null && <button type="button" onClick={() => showDay(null)} className="underline underline-offset-2">看全部</button>}
          <a href="/island-tour/route-map-1400.webp" target="_blank" rel="noopener" className="inline-flex items-center gap-1 underline underline-offset-2">
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />看大圖
          </a>
        </div>
      </div>
      <p className="text-center text-sm text-gray-500 mb-3">點地圖上的紅色圖釘，看是哪一間、哪一天到</p>
      <div ref={mapRef} className="relative select-none">
        <img
          src="/island-tour/route-map-900.webp"
          srcSet="/island-tour/route-map-900.webp 900w, /island-tour/route-map-1400.webp 1400w"
          sizes="(min-width: 640px) 576px, 100vw"
          width={900} height={1286}
          alt="2027 台北和聖壇承心環島路線圖：台北出發順時針，經宜蘭、花蓮、台東繞過南端，沿西部北上回台北"
          className="mourning-keep w-full h-auto rounded-xl shadow-xl border border-temple-gold/30"
          fetchPriority="high"
          onClick={() => setOpenPin(null)}
        />
        {/* 選了某一天：其他地方淡下去，當天的圖釘才看得出來 */}
        {day !== null && <div className="absolute inset-0 rounded-xl bg-white/35 pointer-events-none" aria-hidden="true" />}

        {pins.map((p, pi) => {
          const order = dayOrder.get(pi);
          const lit = order !== undefined;
          const isOpen = openPin === pi;
          return (
            <button
              key={pi}
              type="button"
              aria-label={`${p.stops.join('、')}${daysOf.get(p.stops[0]) ? '，' + (daysOf.get(p.stops[0]) ?? []).map(dayLabel).join('、') : ''}`}
              aria-expanded={isOpen}
              onClick={ev => { ev.stopPropagation(); setOpenPin(isOpen ? null : pi); }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-temple-red"
              style={{ left: `${(p.x / MAP_W) * 100}%`, top: `${(p.y / MAP_H) * 100}%` }}
            >
              {/* 平常：細細的呼吸光圈，提示圖釘可以點 */}
              {!lit && !isOpen && <span className="absolute inset-1.5 rounded-full border-2 border-white/80 animate-pulse" aria-hidden="true" />}
              {isOpen && <span className="absolute inset-0.5 rounded-full border-[3px] border-temple-gold bg-white/30" aria-hidden="true" />}
              {lit && (
                <>
                  <span className="absolute inset-0 rounded-full bg-amber-300/40 animate-ping" aria-hidden="true" />
                  <span className="mourning-keep relative w-6 h-6 rounded-full bg-temple-red text-white text-xs font-bold flex items-center justify-center ring-2 ring-white shadow" aria-hidden="true">{order}</span>
                </>
              )}
            </button>
          );
        })}

        {pop && openPin !== null && (
          <div
            role="dialog"
            aria-label={pop.stops.join('、')}
            className="mourning-keep absolute z-10 w-60 max-w-[80%] rounded-xl bg-white/95 backdrop-blur shadow-2xl border border-temple-gold/40 p-3 text-left"
            style={popStyle}
            onClick={ev => ev.stopPropagation()}
          >
            <button type="button" onClick={() => setOpenPin(null)} aria-label="關閉"
              className="absolute top-1.5 right-1.5 p-1 text-gray-400 hover:text-gray-700">
              <X className="w-4 h-4" />
            </button>
            <ul className="space-y-2.5 pr-5">
              {pop.stops.map(name => {
                const ds = daysOf.get(name) ?? [];
                return (
                  <li key={name}>
                    <a href={mapsHref(name)} target="_blank" rel="noopener noreferrer"
                      className="font-bold text-temple-dark hover:text-temple-red inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-temple-red" aria-hidden="true" />{name}
                    </a>
                    <div className="mt-0.5 flex flex-wrap gap-1.5">
                      {ds.length === 0
                        ? <span className="text-xs text-gray-400">日期待確認</span>
                        : ds.map(di => (
                          <button key={di} type="button" onClick={() => showDay(di)}
                            className="text-xs text-temple-red underline underline-offset-2 decoration-temple-red/40 hover:decoration-temple-red">
                            {dayLabel(di)}
                          </button>
                        ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

    </figure>

    {/* 每日行程（日期、公里數取自廟方的行程表；私人地址、住宿一律不放） */}
    <section aria-labelledby="tour-days" className="max-w-2xl mx-auto mt-14 sm:mt-16">
      <h2 id="tour-days" className="text-2xl sm:text-3xl font-bold text-temple-dark font-serif text-center">每日行程</h2>
      <div className="flex items-center justify-center gap-3 mt-3 mb-3" aria-hidden="true">
        <span className="w-12 h-px bg-temple-gold/70" />
        <span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" />
        <span className="w-12 h-px bg-temple-gold/70" />
      </div>
      <p className="text-center text-sm text-gray-500 mb-8">點站名開 Google 地圖；行程可能依天候與路況調整，以本壇公告為準</p>

      <ol className="space-y-6">
        {days.map((d, di) => {
          const f = fmt(d.date);
          return (
            <li key={d.date} id={`day-${di + 1}`} className="relative pl-12 scroll-mt-24">
              {/* 左側的路線：虛線＋每天的圓點，呼應圖上的紅色虛線 */}
              {di < days.length - 1 && (
                <span className="absolute left-[15px] top-8 bottom-[-1.5rem] border-l-2 border-dashed border-temple-red/40" aria-hidden="true" />
              )}
              <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-temple-red text-white text-sm font-bold flex items-center justify-center" aria-hidden="true">
                {di + 1}
              </span>
              <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 mb-2.5">
                <span className="text-lg font-bold text-temple-dark font-serif">{f.m}/{f.d}（{f.w}）</span>
                {di === today && <span className="mourning-keep px-2 py-0.5 rounded-full bg-temple-red text-white text-xs">今天</span>}
                <span className="text-sm text-gray-500">第 {di + 1} 天・約 {d.km} 公里</span>
                <button type="button" onClick={() => showDay(di, true)}
                  className="text-sm text-temple-red underline underline-offset-2 decoration-temple-red/40 hover:decoration-temple-red">
                  在地圖上看
                </button>
              </h3>
              {d.note && <p className="text-sm text-gray-500 mb-2">{d.note}</p>}
              <ul className="flex flex-wrap gap-2">
                {d.stops.map((st, si) => (
                  <li key={`${st.name}-${si}`}>
                    <a
                      href={mapsHref(st.name)} target="_blank" rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[15px] transition-colors ${
                        st.home
                          ? 'border-temple-red bg-temple-red/10 text-temple-red font-bold'
                          : st.kind === 'cleanup'
                          ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                          : 'border-temple-gold/50 bg-white/80 text-gray-800 hover:border-temple-red hover:text-temple-red'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {st.name}
                      {st.home && <span className="text-xs font-normal">（{di === 0 ? '出發' : '回到'}）</span>}
                      {st.tbd && <span className="text-xs text-gray-400">（待定）</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>

    <div className="max-w-md mx-auto mt-14 text-center">
      <p className="text-gray-600 leading-relaxed mb-4">想一起同行、護持，或詢問各站日期，歡迎加入和聖壇 LINE 官方帳號留言。</p>
      <a
        href={getLineUrl()} target="_blank" rel="noopener noreferrer"
        onClick={() => trackLine('island-tour')}
        className="mourning-keep inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#06C755] text-white font-bold hover:bg-[#05B04B] transition-colors"
      >
        加入和聖壇 LINE 詢問
      </a>
    </div>
  </StoryPage>
  );
};

export default IslandTourPage;
