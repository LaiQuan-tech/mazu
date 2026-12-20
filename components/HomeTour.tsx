import React, { useEffect, useState } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import tour from '../content/island-tour.json';
import { getTourGps, getTourLive, TourGps, TourLive } from '../services/tourLive';
import { ymdTaipei } from '../services/tourSeason';
import { cleanupRecruiting } from '../services/volunteer';

/**
 * 首頁主畫面正下方的環島專區（2026-12-17 廟方：「12/21 要把承心環島頁，在首頁凸顯」）。
 * 出發前倒數、環島期間每日進度、1/25 起消失——日期判斷在 services/tourSeason.ts，不用記得來關。
 *
 * - 站名、日期、圖釘座標都讀 content/island-tour.json，改行程不必動這裡。
 * - 進度來源與環島頁相同：保母車位置（延遲 15 分鐘）優先，沒有就看打卡，都沒有只列今天的行程。
 * - 地圖只是圖，不能拖曳；互動都在 /island-tour；淨灘還在收件時多一個連到 /beach-cleanup 的入口（2026-12-19），兩場都截止就自己消失。
 * - **一整片海洋，不做成卡片**（2026-12-18 廟方三輪）：
 *   ①「整個網站都是一塊一塊的卡片」→ 改滿版綠底，上下用直線漸層接米色；
 *   ②「變很突兀」→ 試過米色底、地圖淡成橢圓，廟方：「不要，用撐開，海洋的概念」；
 *   ③ 試過上下緣做浪形海岸線＋浪花，廟方：「浪形海岸線很突兀，要不要都漸層」；
 *   ④ 現況：海從螢幕左邊撐到右邊，上緣不另做漸層——Hero 的收邊直接淡進海色（廟方：「hero 跟環島直接漸層，
 *      中間不用再卡一段白色」）；下緣是長的多段漸層（手機 96px、桌機 144px）淡進米色，
 *      左邊的海上有幾道浪紋，跟地圖本身的海連成一片。地圖的海色＝SEA，所以地圖溢出也看不出邊。
 *   ⑤ 手機（2026-12-21 廟方：「手機上看很怪」）：海的最上面 380px 由金箔色慢慢轉成海色（index.css 的 .tour-sea），桌機照 ④。
 *   哀悼灰階期間（到 2026-12-20）海一起變灰（index.css 的 .tour-sea），不會半綠半灰。
 */
type Stop = { name: string; home?: boolean; kind?: string };
type Day = { date: string; stops: Stop[] };
type Pin = { x: number; y: number; stops: string[] };
const days = tour.days as Day[];
const pins = tour.pins as Pin[];
const HOME = '台北和聖壇';
/** 底圖 1400×2000，只露出台灣本島這一塊 */
const BOX = { x: 285, y: 400, w: 930, h: 1550 };
const SEA = '#90ccb8';
/** 下緣：從海慢慢淡進米色（長一點、分段，才不會像一條色帶的邊）。上緣接 Hero，由 Hero 的收邊直接淡進海色 */
const Fade: React.FC<{ bottom?: boolean }> = ({ bottom }) => (
  <div aria-hidden="true"
    className={`tour-fade absolute inset-x-0 h-24 sm:h-36 z-20 pointer-events-none ${bottom ? 'bottom-0 rotate-180' : 'top-0'}`}
    style={{ background: 'linear-gradient(rgb(var(--tour-shore)) 0%, rgb(var(--tour-shore) / .85) 25%, rgb(var(--tour-shore) / .45) 60%, rgb(var(--tour-shore) / 0) 100%)' }} />
);
/** 左邊空海上的浪紋（與底圖上的浪同一種畫法：兩道白色短弧） */
const Ripple: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 60 16" aria-hidden="true" className={`absolute pointer-events-none ${className}`}>
    <path d="M2 8q7-6 14 0t14 0 14 0 14 0" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M12 14q7-5 14 0t14 0" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const all = days.flatMap(d => d.stops);
const temples = new Set(all.filter(s => !s.home && !s.kind).map(s => s.name)).size;
const pinOf = (name: string) => pins.find(p => p.stops.includes(name));
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8))}`;
const hm = (at: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

const HomeTour: React.FC<{ day: string; onOpen: () => void; onCleanup: () => void }> = ({ day, onOpen, onCleanup }) => {
  const i = days.findIndex(d => d.date === day);
  const going = i >= 0;
  const [live, setLive] = useState<TourLive | null>(null);
  const [gps, setGps] = useState<TourGps | null>(null);
  useEffect(() => {
    if (!going) return;
    let alive = true;
    const pull = () => {
      if (document.hidden) return;
      getTourLive().then(x => { if (alive) setLive(x); }).catch(() => {});
      getTourGps().then(x => { if (alive) setGps(x); }).catch(() => {});
    };
    pull();
    const t = window.setInterval(pull, 60000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, [going]);

  const stops = going ? days[i].stops.map(s => s.name) : [];
  // 打卡 14 小時內都讀得到，昨晚的不能算今天的
  const c = live?.checkin && ymdTaipei(live.checkin.at) === day ? live.checkin : null;
  // 打卡已經在同一站或更後面時以打卡為準（打卡是人按的、沒有延遲；規則同環島頁的 gpsNow）
  const done = c?.stop ? stops.indexOf(c.stop) : -1;
  const aim = gps ? stops.indexOf('near' in gps ? gps.near : gps.to) : -1;
  const g = gps && !c?.end && aim > done && ymdTaipei(gps.at) === day ? gps : null;

  /** 一句話的現況，與媽祖站的位置 */
  let status = '';
  let at = pinOf(going ? stops[0] : HOME);
  if (c?.end) {
    status = '今日行程圓滿結束';
    at = pinOf(stops[stops.length - 1]) ?? at;
  } else if (g && 'near' in g) {
    status = `${hm(g.at)} 在 ${g.near} 附近`;
    at = pinOf(g.near) ?? at;
  } else if (g && 'to' in g) {
    status = `${hm(g.at)} 前往 ${g.to} 途中`;
    const a = pinOf(g.from), b = pinOf(g.to);
    if (a && b) at = { x: a.x + (b.x - a.x) * g.f, y: a.y + (b.y - a.y) * g.f, stops: [] };
  } else if (c?.stop && done >= 0) {
    status = `${hm(c.at)} 抵達 ${c.stop}`;
    at = pinOf(c.stop) ?? at;
  }

  const left = daysBetween(day, tour.start);
  const pct = (v: number, o: number, size: number) => `${((v - o) / size) * 100}%`;

  return (
    <div className="tour-sea relative overflow-hidden text-[#3D2800]" style={{ backgroundColor: SEA }}>
      {/* 上緣不用漸層：Hero 的收邊直接淡進海色（App.tsx 的 tour-hero-fade） */}
      <Fade bottom />
      <Ripple className="w-14 left-[6%] top-[18%] hidden md:block" />
      <Ripple className="w-10 left-[30%] top-[78%] hidden md:block" />
      <Ripple className="w-12 left-[46%] top-[12%] hidden md:block" />
      <Ripple className="w-12 right-[8%] top-[14%] md:hidden" />
      <Ripple className="w-10 left-[10%] top-[45%] md:hidden" />
      <div className="max-w-5xl mx-auto md:grid md:grid-cols-[1.15fr_1fr] md:items-center">
      <div className="relative z-10 px-6 pt-10 sm:pt-14 md:py-20 md:pl-8 md:pr-4">
        <p className="font-serif font-bold tracking-[.2em] text-base sm:text-lg">和聖壇 2027</p>
        <h2 className="font-serif font-bold text-4xl sm:text-5xl tracking-wider mt-1">承心環島</h2>
        {/* 2026-12-17 廟方：要寫出「單車環島、彎腰淨灘」。下面就不再重複寫淨灘場數 */}
        <p className="mt-3 font-serif font-bold text-xl sm:text-2xl tracking-wider">單車環島，彎腰淨灘</p>

        {going ? (
          <>
            <p className="mt-5 flex items-baseline gap-2 font-serif font-bold">
              <span className="text-lg">第</span>
              <span className="text-6xl leading-none text-[#A32A1B]">{i + 1}</span>
              <span className="text-lg">天</span>
              <span className="text-base ml-1">{md(day)}，共 {days.length} 天</span>
            </p>
            {status && (
              <p className="mt-4 inline-flex items-start gap-1.5 rounded-2xl bg-white/85 px-4 py-2 font-bold leading-snug">
                <MapPin className="w-5 h-5 shrink-0 text-[#A32A1B]" aria-hidden="true" />{status}
              </p>
            )}
            <p className="mt-4 text-base font-bold">今天行程</p>
            <p className="mt-1 text-base sm:text-lg leading-relaxed">
              {/* 頓號黏在前一個站名後面，換行時「、」不會跑到行首 */}
              {stops.map((s, k) => <span key={k} className="inline-block">{s}{k < stops.length - 1 && '、'}</span>)}
            </p>
          </>
        ) : (
          <>
            <p className="mt-5 flex items-baseline gap-2 font-serif font-bold">
              <span className="text-lg">再</span>
              <span className="text-6xl leading-none text-[#A32A1B]">{left}</span>
              <span className="text-lg">天出發</span>
            </p>
            <p className="mt-4 text-base sm:text-lg leading-relaxed">
              {md(tour.start)} 從台北出發，{md(tour.end)} 回到和聖壇。<br />
              沿途參拜 {temples} 間宮廟。
            </p>
          </>
        )}

        <button
          type="button"
          onClick={onOpen}
          className="tap mt-6 inline-flex items-center gap-2 rounded-full bg-[#7C5C1E] text-white font-bold text-lg px-7 py-3 shadow-lg hover:bg-[#5C4310] transition-colors"
        >
          {going ? '看媽祖走到哪裡' : '看環島路線'}
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
        {cleanupRecruiting() && (
          <a href="/beach-cleanup" onClick={e => { e.preventDefault(); onCleanup(); }}
            className="mt-4 flex w-fit items-center gap-1 min-h-[44px] text-lg font-bold underline decoration-2 underline-offset-4 hover:text-[#7C5C1E]">
            淨灘志工報名<ChevronRight className="w-5 h-5" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="relative mx-auto mt-14 mb-16 md:mt-20 md:mb-20 w-[min(72%,17rem)] md:w-[min(78%,20rem)]" style={{ aspectRatio: `${BOX.w} / ${BOX.h}` }} aria-hidden="true">
        {/* 底圖比框大，四周的海溢出去跟外面的海連成一片（同色） */}
        <img
          src="/island-tour/route-map-900.webp" alt="" loading="lazy" draggable={false}
          className="absolute max-w-none"
          style={{ width: `${(1400 / BOX.w) * 100}%`, height: `${(2000 / BOX.h) * 100}%`, left: `${(-BOX.x / BOX.w) * 100}%`, top: `${(-BOX.y / BOX.h) * 100}%` }}
        />
        {pins.map((p, k) => {
          const on = going && p.stops.some(s => stops.includes(s));
          // 大安媽祖：底圖上的雕像就是標記，不畫紅點
          if (!on && p.stops.every(n => all.find(x => x.name === n)?.kind === 'landmark')) return null;
          return (
            <span key={k} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${on ? 'w-4 h-4 bg-[#2F9BD1]' : 'w-3 h-3 bg-[#E04646]'}`}
              style={{ left: pct(p.x, BOX.x, BOX.w), top: pct(p.y, BOX.y, BOX.h) }} />
          );
        })}
        {at && (
          <img
            src={`/island-tour/deities/${encodeURI(HOME)}.webp`} alt="" loading="lazy" draggable={false}
            className="absolute w-[27%] h-auto -translate-x-1/2 -translate-y-[92%]"
            style={{ left: pct(at.x, BOX.x, BOX.w), top: pct(at.y, BOX.y, BOX.h), filter: 'drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 3px 3px rgba(0,50,40,.35))' }}
          />
        )}
      </div>
      </div>
    </div>
  );
};

export default HomeTour;
