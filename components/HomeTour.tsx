import React, { useEffect, useState } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import tour from '../content/island-tour.json';
import { getTourGps, getTourLive, TourGps, TourLive } from '../services/tourLive';
import { ymdTaipei } from '../services/tourSeason';

/**
 * 首頁主畫面正下方的環島專區（2026-12-17 廟方：「12/21 要把承心環島頁，在首頁凸顯」）。
 * 出發前倒數、環島期間每日進度、1/25 起消失——日期判斷在 services/tourSeason.ts，不用記得來關。
 *
 * - 站名、日期、圖釘座標都讀 content/island-tour.json，改行程不必動這裡。
 * - 進度來源與環島頁相同：保母車位置（延遲 15 分鐘）優先，沒有就看打卡，都沒有只列今天的行程。
 * - 地圖只是圖，不能拖曳；整塊只有一顆按鈕，互動都在 /island-tour。
 * - 海的顏色與底圖相同（SEA），圖外不露邊。
 * - **滿版、不做成卡片**（2026-12-18 廟方：「常常被批評整個網站都是一塊一塊的卡片」）：海從螢幕左邊鋪到右邊，
 *   上下用漸層接米色，沒有圓角、陰影。地圖的海和底色同色，所以地圖溢出內容寬度也看不出邊。
 */
type Stop = { name: string; home?: boolean; kind?: string };
type Day = { date: string; stops: Stop[] };
type Pin = { x: number; y: number; stops: string[] };
const days = tour.days as Day[];
const pins = tour.pins as Pin[];
const HOME = '台北和聖壇';
const SEA = '#90ccb8';
/** 底圖 1400×2000，只露出台灣本島這一塊 */
const BOX = { x: 285, y: 400, w: 930, h: 1550 };

const all = days.flatMap(d => d.stops);
const temples = new Set(all.filter(s => !s.home && s.kind !== 'cleanup').map(s => s.name)).size;
const pinOf = (name: string) => pins.find(p => p.stops.includes(name));
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8))}`;
const hm = (at: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

const HomeTour: React.FC<{ day: string; onOpen: () => void }> = ({ day, onOpen }) => {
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
    <div className="relative overflow-hidden text-[#3D2800]" style={{ backgroundColor: SEA }}>
      {/* 上下接米色（Hero 收邊淡進的是米色，下一段影片也是米色） */}
      <div className="absolute inset-x-0 top-0 h-10 sm:h-16 pointer-events-none z-20" style={{ background: 'linear-gradient(#F5F0E8, rgba(245,240,232,0))' }} />
      <div className="absolute inset-x-0 bottom-0 h-10 sm:h-16 pointer-events-none z-20" style={{ background: 'linear-gradient(rgba(245,240,232,0), #F5F0E8)' }} />
      <div className="max-w-5xl mx-auto md:grid md:grid-cols-[1.15fr_1fr] md:items-center">
      <div className="relative z-10 px-6 pt-14 sm:pt-20 md:py-24 md:pl-8 md:pr-4">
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
      </div>

      <div className="relative mx-auto mt-12 mb-6 md:mt-28 md:mb-16 w-[min(72%,17rem)] md:w-[min(78%,20rem)]" style={{ aspectRatio: `${BOX.w} / ${BOX.h}` }} aria-hidden="true">
        {/* 底圖比框大，四周的海讓它溢出去，剛好鋪到卡片邊 */}
        <img
          src="/island-tour/route-map-900.webp" alt="" loading="lazy" draggable={false}
          className="absolute max-w-none"
          style={{ width: `${(1400 / BOX.w) * 100}%`, height: `${(2000 / BOX.h) * 100}%`, left: `${(-BOX.x / BOX.w) * 100}%`, top: `${(-BOX.y / BOX.h) * 100}%` }}
        />
        {pins.map((p, k) => {
          const on = going && p.stops.some(s => stops.includes(s));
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
