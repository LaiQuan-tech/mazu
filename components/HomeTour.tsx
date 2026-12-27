import React, { useEffect, useState } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import tour from '../content/island-tour.json';
import ShareTour from './ShareTour';
import { gpsResting, getTourCheckins, getTourGps, getTourGpsStatus, getTourLive, getTourPhotos, TOUR_END, TourGps, TourLive, TourPhoto, tourPhotoUrl } from '../services/tourLive';
import PhotoBox from './TourPhotoBox';
import Clothespin from './Clothespin';
import { ymdTaipei } from '../services/tourSeason';
import { cleanupRecruiting } from '../services/volunteer';

/**
 * 首頁主畫面正下方的環島專區（2026-12-17 廟方：「12/21 要把承心環島頁，在首頁凸顯」）。
 * 出發前倒數、環島期間每日進度、1/25 起消失——日期判斷在 services/tourSeason.ts，不用記得來關。
 *
 * - 站名、日期、圖釘座標都讀 content/island-tour.json，改行程不必動這裡。
 * - 進度來源與環島頁相同：保母車位置（延遲 15 分鐘）優先，沒有就看打卡，都沒有只列今天的行程。
 *   媽祖慢慢移過去；訊號斷掉時停在最後看到的地方，不跳回起點；今天還沒有任何消息時站在昨晚那一站（2026-12-21）。
 * - 左邊**只放最新一張**打卡合照，用木夾子夾住、不畫繩子，呼應下面的「媽祖身邊的日子」
 *   （2026-12-21 廟方：「只要放最新的一張，這樣大家才會常常來看進度」）。點了看大圖，其他照片在環島頁。測試照信眾看不到。
 * - 試車或彩排：後台登入後開 `/?preview=1`，把手機位置所在的那天當今天，只有管理員看得到（規則同環島頁）。
 * - 地圖只是圖，不能拖曳（點一下＝打開 /island-tour）；互動都在 /island-tour；淨灘還在收件時多一個連到 /beach-cleanup 的入口（2026-12-19），兩場都截止就自己消失。
 * - **一整片海洋，不做成卡片**（2026-12-18 廟方三輪）：
 *   ①「整個網站都是一塊一塊的卡片」→ 改滿版綠底，上下用直線漸層接米色；
 *   ②「變很突兀」→ 試過米色底、地圖淡成橢圓，廟方：「不要，用撐開，海洋的概念」；
 *   ③ 試過上下緣做浪形海岸線＋浪花，廟方：「浪形海岸線很突兀，要不要都漸層」；
 *   ④ 現況：海從螢幕左邊撐到右邊，上緣不另做漸層——Hero 的收邊直接淡進海色（廟方：「hero 跟環島直接漸層，
 *      中間不用再卡一段白色」）；下緣的漸層由下一區的 PhotoMemories 畫（2026-12-21 重做，見 tourSeason.ts 的 SHORE），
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
/** 小地圖底圖上緣與左右淡出（框上方 400/2000＝20% 是溢出的海）；兩道漸層取交集 */
const FADE_TOP = 'linear-gradient(to bottom, transparent 2%, #000 20%), linear-gradient(to right, transparent 0%, #000 10%, #000 90%, transparent 100%)';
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

const PREVIEW = new URLSearchParams(window.location.search).get('preview') === '1';
/** 試車位置在行程的哪一天（上一天最後一站到這一天也算） */
const dayOfGps = (g: TourGps) => days.findIndex((d, k) => d.stops.some(x => x.name === ('near' in g ? g.near : g.to))
  && ('near' in g || [...(days[k - 1]?.stops ?? []), ...d.stops].some(x => x.name === g.from)));

/** 掛著的合照各歪一點、高低錯開一點，像晾在同一條繩上（第一張維持原本的 -2.5°） */

const HomeTour: React.FC<{ day: string; onOpen: () => void; onCleanup: () => void }> = ({ day: realDay, onOpen, onCleanup }) => {
  /** 管理員預覽時的「今天」；null＝照真的日期 */
  const [trial, setTrial] = useState<string | null>(null);
  const day = trial ?? realDay;
  const i = days.findIndex(d => d.date === day);
  const going = i >= 0;
  const active = PREVIEW || going;
  const [live, setLive] = useState<TourLive | null>(null);
  const [gps, setGps] = useState<TourGps | null>(null);
  const [photos, setPhotos] = useState<TourPhoto[]>([]);
  /** 放大看第幾張；null＝沒有放大 */
  const [big, setBig] = useState<number | null>(null);
  /** 直式照片的相紙窄一點，才不會把整區撐太高（記路徑） */
  const [tall, setTall] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const pullTrial = () => Promise.all([getTourCheckins(), getTourGpsStatus().catch(() => null), getTourPhotos().catch(() => null)]).then(([{ recent }, st, ph]) => {
      if (!alive) return;
      const k = st?.live ? dayOfGps(st.live) : -1;
      if (k >= 0) { setGps(st!.live); setLive(null); setTrial(days[k].date); return; }
      const c = recent.find(x => x.stop_name !== TOUR_END);
      // 台北和聖壇是第一天也是最後一天（2026-12-23 試車回到和聖壇打卡，預覽卻當成第 1 天，當天合照都沒掛）：
      // 同一站在好幾天時，先看後台把這站的合照放在哪天，再看前一個打卡的站在第幾天，取那天以後的
      const cands = c ? days.filter(x => x.stops.some(y => y.name === c.stop_name)) : [];
      const photoDay = ph?.filter(p => p.stop === c?.stop_name && cands.some(x => x.date === p.day)).pop()?.day;
      const prev = c && recent.slice(recent.indexOf(c) + 1).find(x => x.stop_name !== TOUR_END && x.stop_name !== c.stop_name);
      const after = prev ? days.reduce((m, x, k) => (x.stops.some(y => y.name === prev.stop_name) ? k : m), -1) : -1;
      const d = cands.find(x => x.date === photoDay) ?? cands.find(x => days.indexOf(x) >= after) ?? cands[0];
      if (!c || !d) return;
      setGps(null);
      setLive({ checkin: recent[0].stop_name === TOUR_END ? { end: true, at: recent[0].checked_at } : { stop: c.stop_name, at: c.checked_at } });
      setTrial(d.date);
    });
    const pull = () => {
      if (document.hidden) return;
      // 讀不到（斷線、太久沒更新）就留著上一次的，媽祖不會跳回去；隔天由下面的日期判斷擋掉
      if (PREVIEW) pullTrial().catch(() => {});
      else {
        getTourLive().then(x => { if (alive && x) setLive(x); }).catch(() => {});
        getTourGps().then(x => { if (alive && x) setGps(x); }).catch(() => {});
      }
      getTourPhotos().then(p => { if (alive && p) setPhotos(p.filter(x => PREVIEW || !x.test)); }).catch(() => {});
    };
    pull();
    const t = window.setInterval(pull, PREVIEW ? 10000 : 60000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, [active]);

  const stops = going ? days[i].stops.map(s => s.name) : [];
  const isToday = (at: string) => trial !== null || ymdTaipei(at) === day;
  // 打卡 14 小時內都讀得到，昨晚的不能算今天的
  const c = live?.checkin && isToday(live.checkin.at) ? live.checkin : null;
  // 打卡已經在同一站或更後面時以打卡為準（打卡是人按的、沒有延遲；規則同環島頁的 gpsNow）
  const done = c?.stop ? stops.indexOf(c.stop) : -1;
  const aim = gps ? stops.indexOf('near' in gps ? gps.near : gps.to) : -1;
  const g = gps && !c?.end && aim > done && isToday(gps.at) ? gps : null;

  /**
   * 掛出來的合照：今天的全部，最新的在最左邊（2026-12-23 廟方：「一天有三個地點，像媽祖身邊的日子一樣左右滑動」）；
   * 今天還沒有就掛前一天最後一張。資料庫照日期、上傳時間排好
   */
  // 預覽（試車）把「今天」換成行程上的某一天，但試車合照記的是真的日期：今天拍的當成那一天的，才會整疊掛出來
  // （2026-12-23 試車回到和聖壇打卡拍照，預覽只看得到一張舊的）
  const seen = trial ? photos.map(p => (p.day === realDay ? { ...p, day } : p)) : photos;
  const before = going ? seen.filter(p => p.day <= day) : [];
  const todays = before.filter(p => p.day === day).reverse();
  const hung = todays.length ? todays : before.slice(-1);
  /** 有合照＝到過了：沒有 GPS 也沒打卡時用得上 */
  const shot = seen.reduce((m, p) => (p.day === day ? Math.max(m, stops.indexOf(p.stop)) : m), -1);

  /** 一句話的現況，與媽祖站的位置 */
  let status = '';
  // 今天還沒有消息：站在昨晚停的那一站
  let at = pinOf(i > 0 ? days[i - 1].stops[days[i - 1].stops.length - 1].name : HOME);
  if (c?.end) {
    status = '今日行程圓滿結束';
    at = pinOf(stops[stops.length - 1]) ?? at;
  } else if (g && 'near' in g) {
    status = `${gpsResting(g.at) ? '最後位置：' : ''}${hm(g.at)} 在 ${g.near} 附近`;
    at = pinOf(g.near) ?? at;
  } else if (g && 'to' in g) {
    status = `${gpsResting(g.at) ? '最後位置：' : ''}${hm(g.at)} 前往 ${g.to} 途中`;
    const a = pinOf(g.from), b = pinOf(g.to);
    if (a && b) at = { x: a.x + (b.x - a.x) * g.f, y: a.y + (b.y - a.y) * g.f, stops: [] };
  } else if (c?.stop && done >= 0) {
    status = `${hm(c.at)} 抵達 ${c.stop}`;
    at = pinOf(c.stop) ?? at;
  } else if (going && day === ymdTaipei() && Number(hm(new Date().toISOString()).slice(0, 2)) >= 20) {
    // 晚上八點後位置不對外，也沒人按「今日行程結束」：照行程已經走完
    at = pinOf(stops[stops.length - 1]) ?? at;
  } else if (shot >= 0) {
    at = pinOf(stops[shot]) ?? at;
  }

  const left = daysBetween(day, tour.start);
  const pct = (v: number, o: number, size: number) => `${((v - o) / size) * 100}%`;

  /**
   * 首頁的小地圖（2026-12-28 起抽成函式：環島期間手機版要放在合照上面，桌機維持在右欄）。
   * 地圖點了也打開環島頁（2026-12-23 廟方要首頁環島區手機好用：手機上大家會直接點地圖）。
   * 旁邊已有「看環島路線／看媽祖走到哪裡」按鈕，所以這裡對螢幕閱讀器維持隱藏、不進 Tab 順序
   */
  const mapEl = (cls: string, fadeTop = false) => (
        <div onClick={onOpen} title="打開環島地圖" className={`relative mx-auto cursor-pointer ${cls}`} style={{ aspectRatio: `${BOX.w} / ${BOX.h}` }} aria-hidden="true">
          {/* 底圖比框大，四周的海溢出去跟外面的海連成一片（同色） */}
          <img
            src="/island-tour/route-map-900.webp" alt="" loading="lazy" draggable={false}
            className="absolute max-w-none"
            style={{ width: `${(1400 / BOX.w) * 100}%`, height: `${(2000 / BOX.h) * 100}%`, left: `${(-BOX.x / BOX.w) * 100}%`, top: `${(-BOX.y / BOX.h) * 100}%`,
              // 手機環島期間地圖往上移，底圖上緣落在金轉綠的漸層裡，會切出一條橫邊（2026-12-28 廟方：「這三句是不是底部顏色錯誤」）：上緣淡進背景
              ...(fadeTop ? { maskImage: FADE_TOP, WebkitMaskImage: FADE_TOP, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' } : {}) }}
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
              className="absolute w-[27%] h-auto -translate-x-1/2 -translate-y-[92%] motion-safe:transition-[left,top] motion-safe:duration-[2500ms] ease-in-out"
              style={{ left: pct(at.x, BOX.x, BOX.w), top: pct(at.y, BOX.y, BOX.h), filter: 'drop-shadow(2px 0 0 #D62828) drop-shadow(-2px 0 0 #D62828) drop-shadow(0 2px 0 #D62828) drop-shadow(0 -2px 0 #D62828) drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff) drop-shadow(0 3px 3px rgba(0,50,40,.35))' }}
            />
          )}
        </div>
  );

  return (
    <div className="tour-sea relative overflow-hidden text-[#3D2800]" style={{ backgroundColor: SEA }}>
      {/* 上緣不用漸層：Hero 的收邊直接淡進海色（App.tsx 的 tour-hero-fade） */}
      <Ripple className="w-14 left-[6%] top-[18%] hidden md:block" />
      <Ripple className="w-10 left-[30%] top-[78%] hidden md:block" />
      <Ripple className="w-12 left-[46%] top-[12%] hidden md:block" />
      <Ripple className="w-12 right-[8%] top-[14%] md:hidden" />
      <Ripple className="w-10 left-[10%] top-[45%] md:hidden" />
      <div className="max-w-5xl mx-auto md:grid md:grid-cols-[1.15fr_1fr] md:items-center">
      {/* min-w-0：合照一排不只一張時，不可以把左欄撐寬、擠小右邊的地圖（格線欄預設會被內容撐開） */}
      <div className={`relative z-10 min-w-0 px-6 pt-10 sm:pt-14 md:pt-20 md:pl-8 md:pr-4 ${going ? 'md:pb-28' : 'md:pb-16'}`}>
        <h2 className="font-serif font-bold text-4xl sm:text-5xl tracking-wider mt-1">承心環島</h2>
        {/* 2026-12-17 廟方：要寫出「單車環島、彎腰淨灘」。下面就不再重複寫淨灘場數 */}
        <p className="mt-3 font-serif font-bold text-xl sm:text-2xl tracking-wider">單車環島，彎腰淨灘</p>
        {/* 把環島、回憶、搬家三區串起來（2026-12-21 廟方：「環島就是為了遷址」） */}
        <p className="mt-1.5 font-serif font-bold text-base sm:text-lg tracking-wider">為媽祖的新家，走一圈台灣</p>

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
            {trial && <p className="mt-2 text-base font-bold text-[#8A2416]">試車預覽，只有登入的管理員看得到</p>}
            {/* 「今天行程」站名清單拿掉（2026-12-23 廟方：前往途中顯示一次、照片說明又一次，想看其他站去環島頁） */}
            {/* 手機置中（2026-12-23 廟方：「可以置中嗎？目前靠左顯示」）；桌機在左欄，維持靠左。
                上方間距只留夾子的高度＋約 5px（同日廟方：「再往上移動，緊密一點」）。夾子是短版（同日：「短一點點」），手機露出 31px、桌機 37px */}
            {/* 環島期間手機版：地圖放在合照上面（2026-12-28 廟方同意），先看媽祖在哪、再看合照 */}
            {/* -z-10：底圖比框大、海會溢出去，壓在上面「第 N 天」的字下面，不要蓋住它 */}
            {/* -mb-6：合照往上靠到台灣南端（12/28 先 -mb-9，廟方：「稍微往下一點點」），夾子夾在南端右邊的海上（2026-12-28 廟方：「照片靠緊一點，二個區塊也有融合，不會滑動太長」） */}
            {mapEl('md:hidden -z-10 mt-8 -mb-6 w-[min(72%,17rem)]', true)}
            {hung.length > 0 && (
              // 一天不只一個地點：疊成一疊、只夾最上面那張（2026-12-23 廟方：繩子「還是不要」，但左右滑動沒有繩子「又會變很怪」）。
              // 最新的在最上面，後面的相紙露出邊角；點開大圖可以左右翻全部
              <div className="flex justify-center md:justify-start mb-2 pt-[36px] sm:pt-[43px]">
                {[hung[0]].map(p => (
                  <figure key={p.path} className={`hang-photo isolate relative md:ml-1 ${tall.has(p.path) ? 'w-[12rem] sm:w-[13rem]' : 'w-[15rem] sm:w-[18rem]'}`}
                    style={{ transform: 'rotate(-2deg)', transformOrigin: '50% 0', marginBottom: hung.length > 1 ? 10 : 0 }}>
                    {hung.slice(1, 3).map((q, i) => (
                      <div key={q.path} aria-hidden="true" className="absolute inset-0 bg-[#F3EEE3] rounded-[2px] shadow-[0_4px_10px_rgba(30,60,45,.22)]"
                        style={{ transform: i === 0 ? 'translate(9px, 6px) rotate(5deg)' : 'translate(-9px, 9px) rotate(-4deg)', transformOrigin: '50% 0', zIndex: -1 - i }} />
                    ))}
                    {/* 夾子可以夾進照片上緣一點（2026-12-23 廟方：「夾子是可以遮到照片的，只是不要遮到人」），照片頂端通常是天花板、天空 */}
                    {/* 手機夾在照片偏右（58%），落在台灣南端右邊的海上、跟台灣隔一小段（2026-12-28 廟方：「再往左一點，跟台灣有間隔即可」）；桌機照舊在中間 */}
                    <Clothespin short className="absolute -top-[31px] sm:-top-[37px] z-10 w-3.5 sm:w-4 h-auto [--pin-x:58%] md:[--pin-x:47%]" style={{ left: 'var(--pin-x)', transform: 'translateX(-50%) rotate(7deg)' }} />
                    <button type="button" onClick={() => setBig(0)} aria-label={hung.length > 1 ? `放大看今天的 ${hung.length} 張合照` : `放大看：${p.stop}合照`}
                      className="relative block w-full text-left bg-[#FBF8F1] p-2 pt-3 rounded-[2px] shadow-[0_6px_16px_rgba(30,60,45,.28)]">
                      {/* 照片不裁切，直的橫的都看得到每個人 */}
                      <img src={tourPhotoUrl(p.path)} alt={`和聖壇與${p.stop}的合照`} loading="lazy" draggable={false}
                        onLoad={e => { const im = e.currentTarget; if (im.naturalHeight > im.naturalWidth) setTall(t => (t.has(p.path) ? t : new Set(t).add(p.path))); }}
                        className="block w-full h-auto min-h-[8rem] bg-[#EDE6D8]" />
                      <span className="mt-2 mb-0.5 flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className="font-serif font-bold text-base">{p.stop}</span>
                        <span className="text-sm text-[#6B5D4A]">{p.day === day ? '今天' : md(p.day)}{hung.length > 1 && `・共 ${hung.length} 張`}</span>
                      </span>
                    </button>
                  </figure>
                ))}
              </div>
            )}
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

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpen}
            className="tap inline-flex items-center gap-2 rounded-full bg-[#7C5C1E] text-white font-bold text-lg px-7 py-3 shadow-lg hover:bg-[#5C4310] transition-colors"
          >
            {going ? '看媽祖走到哪裡' : '看環島路線'}
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
          <ShareTour className="w-[52px] h-[52px] border-2 border-[#7C5C1E] text-[#7C5C1E] hover:bg-white/40" />
        </div>
        {cleanupRecruiting() && (
          <a href="/beach-cleanup" onClick={e => { e.preventDefault(); onCleanup(); }}
            className="mt-4 flex w-fit items-center gap-1 min-h-[44px] text-lg font-bold underline decoration-2 underline-offset-4 hover:text-[#7C5C1E]">
            淨灘志工報名<ChevronRight className="w-5 h-5" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* 小地圖：環島期間手機版移到合照上面（下面 md:hidden 那份），這裡只給桌機；平常手機也在這裡 */}
      {mapEl(going ? 'hidden md:block mt-14 mb-11 md:mt-20 md:mb-14 w-[min(72%,17rem)] md:w-[min(78%,20rem)]' : 'mt-14 mb-11 md:mt-20 md:mb-14 w-[min(72%,17rem)] md:w-[min(78%,20rem)]')}
      </div>
      {big !== null && hung[big] && <PhotoBox photos={hung} at={big} onGo={setBig} onClose={() => setBig(null)} />}
    </div>
  );
};

export default HomeTour;
