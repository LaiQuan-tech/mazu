import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Map as MapIcon, Maximize2, MapPin, Minus, Pause, Plus, X } from 'lucide-react';
import { cleanupDay, cleanupRecruiting, cleanupSessions } from '../services/volunteer';
import tour from '../content/island-tour.json';
import PhotoBox from './TourPhotoBox';
import ShareTour from './ShareTour';
import { getLineUrl, trackLine } from '../services/lineLink';
import { getTourCheckins, gpsResting, getTourGps, getTourGpsStatus, getTourLive, getTourPhotos, TOUR_END, TourGps, TourLive, TourPhoto, tourPhotoUrl } from '../services/tourLive';
import FaqList from './FaqList';

/**
 * 2027 承心環島路線（/island-tour）。歷程（都是 2026-12-12 廟方）：
 * 1.「這是 2027 年一月的環島路線圖，有機會做成網頁版嗎」→ 插畫＋站名清單
 * 2. 更正是**順時針**並給了行程試算表 → 逐日行程（私人地址、住宿一律不放）
 * 3.「讓整張圖變成一個網頁，可以點來點去」→ 圖釘疊透明按鈕（JSON 的 pins，原圖像素座標）
 * 4.「開始後，可以依當天日期顯示當天行程嗎」→ 環島期間預設今天（台灣時間；測試用 ?day=2027-01-11）
 * 5.「我要全版，無論是手機跟桌機」→ 選了「整頁變成全螢幕地圖」：地圖佔滿導覽列以下的整個畫面，
 *    可拖曳、兩指／滾輪縮放；桌機右側是面板，手機是底部可展開的面板。選某一天會自動移到那天的圖釘。
 *
 * 6. 廟方給了**無字、無圖釘、無標題、無外框**的底圖：站名只在滑鼠指到／點開時顯示，圖釘、標題都是程式畫的
 *    （換日期、加減一站都不用改圖）。圖釘座標沿用 JSON 的 pins（量自舊版有釘的圖，新圖同尺寸）。
 *    好玩的部分：圖釘依序掉下來、環島過程中走過的站變實心、未到的變淡、「播放」一天一天自動走。
 *
 * 插畫不重畫；**換圖時 pins 要重量**（作法見 docs/handbook/media.md）。
 * **站名、日期、公里數只有一份 `content/island-tour.json`**，prerender 用同一份產生 noscript。
 */

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const fmt = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m, d, w: WEEK[new Date(y, m - 1, d).getDay()] };
};

type Stop = { name: string; home?: boolean; kind?: string; tbd?: boolean };
type Day = { date: string; km: number; note?: string; stops: Stop[] };
type Pin = { x: number; y: number; gx: number; gy: number; stops: string[] };
const days = tour.days as Day[];
const pins = tour.pins as Pin[];
/** 站名 → 神明 Q 版圖檔名（public/island-tour/deities/，檔名＝站名；三清宮有左中右三張） */
const deityFiles = tour.deities as Record<string, string[]>;
/** 每尊的高度倍數，讓每尊「看起來一樣大」（說明見 island-tour.json 的 _deityScale說明） */
const deityScale = (tour as { deityScale?: Record<string, number> }).deityScale ?? {};
const deityAspect = tour.deityAspect as Record<string, number>;
const deityUrl = (f: string) => `/island-tour/deities/${encodeURI(f)}.webp`;
const MAP_W = 1400;
const MAP_H = 2000;
/** 台灣本島的範圍（原圖像素）：「看全部」對準這裡，四周的海留給拖曳 */
const ISLAND = { x0: 300, y0: 420, x1: 1190, y1: 1930 };
/** 底圖的海是單一顏色，容器同色，拖到圖外也不會露底 */
const SEA = '#90ccb8';
const PIN_RED = '#E04646';
const PIN_BLUE = '#2F9BD1';
const PIN_GOLD = '#E8A317';
/** 貼紙感：神明圖外圍一圈白邊＋淡淡的影子 */
const STICKER = 'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(0 3px 3px rgba(0,50,40,.35))';
/** 和聖壇自己的媽祖用紅框（外面再一圈細白邊，綠地圖上一眼認得出「這尊是我們家的」）。
 *  2026-12-23 廟方：「讓和聖壇的神明凸顯出來，用其他顏色的邊框，讓新的使用者一看就知道」。首頁 HomeTour 同色 */
export const HOME_STICKER = 'drop-shadow(2.5px 0 0 #D62828) drop-shadow(-2.5px 0 0 #D62828) drop-shadow(0 2.5px 0 #D62828) drop-shadow(0 -2.5px 0 #D62828) drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 3px 3px rgba(0,50,40,.35))';

const allStops = days.flatMap(d => d.stops);
// kind：cleanup＝淨灘、landmark＝不是宮廟的站（大安媽祖文化園區），都不算進宮廟數
const templeCount = new Set(allStops.filter(x => !x.home && !x.kind).map(x => x.name)).size;
const cleanupCount = allStops.filter(x => x.kind === 'cleanup').length;
const totalKm = Math.round(days.reduce((a, d) => a + d.km, 0));
const S = fmt(tour.start);
const E = fmt(tour.end);

/** 站名 → 第幾天（0 起算）。台北和聖壇第一天出發、最後一天回到，兩天都有 */
const daysOf = new Map<string, number[]>();
days.forEach((d, di) => d.stops.forEach(st => daysOf.set(st.name, [...(daysOf.get(st.name) ?? []), di])));
const dayLabel = (di: number) => { const f = fmt(days[di].date); return `第 ${di + 1} 天・${f.m}/${f.d}（${f.w}）`; };
/** 起點也是終點（2026-12-12 廟方：「和聖壇是起點跟終點」）：地圖上常駐標示，說明卡寫「出發／回到」 */
const HOME = days[0].stops.find(st => st.home)?.name ?? '台北和聖壇';
const homeTag = (name: string, di: number) => name !== HOME ? null : di === 0 ? '起點・出發' : di === days.length - 1 ? '終點・回到' : null;
const pinMinDay = (pi: number) => Math.min(...pins[pi].stops.flatMap(n => daysOf.get(n) ?? [Infinity]));
const pinKind = (pi: number) => pins[pi].stops.includes(HOME) ? 'home'
  : pins[pi].stops.every(n => allStops.find(x => x.name === n)?.kind === 'cleanup') ? 'cleanup'
  : pins[pi].stops.every(n => allStops.find(x => x.name === n)?.kind === 'landmark') ? 'landmark' : 'temple';
const pinOf = (name: string) => pins.findIndex(p => p.stops.includes(name));
/**
 * 當天依行程順序的站（地圖上有的）：出發播放時媽祖照這個順序一站一站走。
 * 好幾間廟畫在同一組時媽祖不用移動，改成正在參拜的那尊跳動＋頭上顯示廟名。
 */
const dayWalk = (di: number) => days[di].stops.map(st => st.name).filter(n => pinOf(n) >= 0);
/** 圖檔名 → 站名（三清宮的 -左／-中／-右 是同一站） */
/** 合照裡排在最前面（最左、疊在最上層）的神明圖 */
const FRONT = new Set(['梧棲鴨母寮永天宮']);
/** 左右反過來畫的神明：社寮媽祖捧的船原本在左邊、身體也朝左，像背對右邊的和聖壇媽祖（2026-12-19 廟方） */
const FLIP = new Set(['社寮天后宮']);
const fileStop = (f: string) => f.replace(/-(左|中|右)$/, '');
const dayPins = (di: number) => [...new Set(days[di].stops.map(st => pinOf(st.name)).filter(i => i >= 0))];

/** 今天是第幾天（台灣時間；海外或午夜前後用裝置時區會差一天）。測試：?day=2027-01-11 */
const todayIndex = (): number | null => {
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('day') : null;
  const ymd = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const i = days.findIndex(d => d.date === ymd);
  return i >= 0 ? i : null;
};

/**
 * 測試預覽（?preview=1，後台「環島打卡」的連結）：活動前打的卡日期對不上，前台照規則不會顯示，
 * 這個模式把「最近一次測試打卡的那天」當成今天。資料走管理員才讀得到的函式；沒登入的人開到這個網址，直接轉成一般頁面，不顯示任何測試字樣（2026-12-17 廟方）。
 */
const PREVIEW = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1';
const ymdTaipei = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
/** 廟名小標（11px 粗體＋左右內距）的寬度，畫面像素、乘 k 之前 */
const labelW = (t: string) => t.length * 11.5 + 22;
/** 地圖上拍立得小照片的高度（畫面像素、乘 k 之前），含白框 */
const PHOTO_H = 54, PHOTO_W = 62;
/** 畫面上的框（x＝中心、y＝下緣）。fixed：只有別人讓它、它自己不動 */
type Box = { x: number; y: number; w: number; h: number; fixed?: boolean; lead?: boolean };
/** 大安媽祖雕像：這站不畫紅圖釘，點雕像就是點這站（2026-12-19 廟方：「大安媽祖不用紅色圖釘」）。JSON 的 gx,gy 是和聖壇媽祖走到時站的位置 */
const STATUE = { x0: 563, y0: 797, x1: 617, y1: 898 };
/** 底圖上不能被神明、地名遮到的插畫（原圖像素）：休旅車、三個騎車小人、大安媽祖雕像（這站沒有另外的神明圖，雕像就是）（2026-12-17、19 廟方）。換底圖要重量 */
const ART = [{ x0: 963, y0: 908, x1: 1032, y1: 964 }, { x0: 710, y0: 1550, x1: 792, y1: 1620 }, STATUE];
/**
 * 神明只在走到大安那天（1/18）與看全部時讓開大安雕像（雕像是底圖、不會動）；其他天神明可以稍微蓋到雕像（2026-12-31 廟方）：
 * 1/15 寶濟宮、1/16 鹿港、1/17 梧棲就在雕像旁邊，為了讓開離自己的紅圖釘 50～87 太遠。
 */
const statueDay = days.findIndex(d => d.stops.some(st => st.kind === 'landmark'));
const artBoxes = (s: number, di: number | null = null): Box[] => ART.filter(a => a !== STATUE || di === null || di === statueDay).map(a => ({ x: (a.x0 + a.x1) / 2 * s, y: a.y1 * s, w: (a.x1 - a.x0) * s, h: (a.y1 - a.y0) * s, fixed: true }));
/** 框互相推開到不重疊（直接改 x、y）。地圖上的避讓與 focusPins 抓鏡頭共用，鏡頭才算得到推開後的位置 */
const relax = (bs: Box[]) => {
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const A = bs[i], B = bs[j];
      const ox = (A.w + B.w) / 2 + 4 - Math.abs(A.x - B.x);
      const oy = Math.min(A.y, B.y) + 4 - Math.max(A.y - A.h, B.y - B.h);
      if (ox <= 0 || oy <= 0) continue;
      if (A.fixed && B.fixed) continue;
      moved = true;
      // 一邊固定就由另一邊全部讓開；媽祖所在那組（lead）只讓插畫，其他神明讓她；否則各讓一半
      const fa = A.fixed ? 0 : B.fixed ? 1 : A.lead && !B.lead ? 0 : B.lead && !A.lead ? 1 : 0.5, fb = 1 - fa;
      if (ox < oy) { const d = (A.x <= B.x ? -1 : 1) * ox; A.x += d * fa; B.x -= d * fb; }
      else { const d = (A.y <= B.y ? -1 : 1) * oy; A.y += d * fa; B.y -= d * fb; }
    }
    if (!moved) break;
  }
};
const hmTaipei = (iso: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));


const chipCls = (st: Stop, small = false) => `inline-flex items-center gap-1 rounded-full border transition-colors ${
  small ? 'px-3 py-1.5 min-h-[38px] text-sm' : 'px-3 py-1.5 text-[15px]'} ${
  st.home ? 'border-temple-red bg-temple-red/10 text-temple-red font-bold'
    : st.kind === 'cleanup' ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
    : 'border-temple-gold/50 bg-white text-gray-800 hover:border-temple-red hover:text-temple-red'}`;

type View = { s: number; tx: number; ty: number };
const MAX_S = 1.6;
/** 播放中鏡頭至少放大到這裡：神明在畫面上最大（k 到頂 1.15），佔地圖的範圍也最小，比較不用為了讓開大安雕像等插畫而離圖釘太遠 */
const AUTO_S = 1.0;

/** 圖釘的樣子（水滴＋白圓點）。顏色：寺廟紅、淨灘藍、和聖壇金 */
const PinIcon: React.FC<{ color: string; ring?: boolean; big?: boolean }> = ({ color, ring, big }) => (
  <svg viewBox="0 0 32 42" className={`${big ? 'w-9 h-12' : 'w-7 h-[38px]'} drop-shadow-[0_2px_2px_rgba(0,40,30,.45)]`} aria-hidden="true">
    <path d="M16 40.5S3 25.5 3 15.5C3 8 8.8 2 16 2s13 6 13 13.5C29 25.5 16 40.5 16 40.5z" fill={color} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="16" cy="15.5" r={ring ? 6.5 : 5.5} fill="#fff" />
    {big && <path d="M16 10.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill={color} />}
  </svg>
);

const CSS = `
@keyframes pinDrop{0%{opacity:0;transform:translateY(-34px) scale(.6)}60%{opacity:1;transform:translateY(3px) scale(1.06)}80%{transform:translateY(-2px) scale(.98)}100%{opacity:1;transform:none}}
@keyframes pinPulse{0%{transform:scale(.5);opacity:.7}100%{transform:scale(2.4);opacity:0}}
@keyframes pinHop{0%,100%{transform:translateY(0)}40%{transform:translateY(-7px)}}
.tour-drop{animation:pinDrop .6s cubic-bezier(.3,1.3,.5,1) both}
.tour-hop{animation:pinHop 1.1s ease-in-out infinite}
.tour-pulse{animation:pinPulse 1.6s ease-out infinite}
@keyframes fwSpark{0%{transform:rotate(var(--a)) translateX(0) scale(1);opacity:1}70%{opacity:1}100%{transform:rotate(var(--a)) translateX(var(--r)) translateY(10px) scale(.5);opacity:0}}
@keyframes fwFlash{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.6);opacity:0}}
@keyframes fwCard{0%{opacity:0;transform:translate(-50%,-50%) scale(.7)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}18%{transform:translate(-50%,-50%) scale(1)}85%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(1)}}
.fw-spark{animation:fwSpark 1.3s cubic-bezier(.15,.7,.3,1) both}
.fw-flash{animation:fwFlash .5s ease-out both}
.fw-card{animation:fwCard 5.2s ease-out both}
@keyframes fwStill{0%{opacity:0}25%{opacity:1}70%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.tour-drop,.tour-hop,.tour-pulse{animation:none}
.fw-spark{animation:fwStill 1.6s ease-in-out both;transform:rotate(var(--a)) translateX(calc(var(--r) * .8))}
.fw-flash{animation:fwStill 1.6s ease-in-out both}}
`;

/** 煙火：位置（地圖框的百分比）、顏色、延遲（毫秒）。顏色用廟方的紅金加喜氣的粉、橙 */
const FIREWORKS = [
  { x: 28, y: 30, c: '#E8B84A', d: 0 }, { x: 72, y: 24, c: '#E5484D', d: 350 },
  { x: 50, y: 16, c: '#FFD36E', d: 800 }, { x: 20, y: 52, c: '#FF8FA3', d: 1250 },
  { x: 80, y: 48, c: '#FFB347', d: 1600 }, { x: 40, y: 34, c: '#E5484D', d: 2100 },
  { x: 64, y: 38, c: '#E8B84A', d: 2500 }, { x: 34, y: 20, c: '#FF8FA3', d: 3000 },
  { x: 76, y: 30, c: '#FFD36E', d: 3300 },
];
const Fireworks: React.FC = () => (
  <div className="mourning-keep absolute inset-0 z-30 pointer-events-none overflow-hidden" aria-hidden="true">
    {FIREWORKS.map((f, i) => (
      <div key={i} className="absolute" style={{ left: `${f.x}%`, top: `${f.y}%` }}>
        <span className="fw-flash absolute -left-6 -top-6 w-12 h-12 rounded-full" style={{ background: `radial-gradient(circle, #fff 0%, ${f.c} 40%, transparent 70%)`, animationDelay: `${f.d}ms` }} />
        {Array.from({ length: 16 }, (_, j) => (
          <span key={j} className="fw-spark absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full"
            style={{ background: j % 3 ? f.c : '#fff', boxShadow: `0 0 8px 2px ${f.c}`, animationDelay: `${f.d}ms`, ['--a' as string]: `${j * 22.5}deg`, ['--r' as string]: `${70 + (j % 2) * 26}px` } as React.CSSProperties} />
        ))}
      </div>
    ))}
  </div>
);

const IslandTourPage: React.FC<{ onBack: () => void; onCleanup: () => void }> = ({ onCleanup }) => {
  const [today, setToday] = useState<number | null>(() => (PREVIEW ? null : todayIndex()));
  const [day, setDay] = useState<number | null>(today);
  const [openPin, setOpenPin] = useState<number | null>(null);
  /** 滑鼠指到的圖釘（只有滑鼠；手指沒有「指到」） */
  const [hoverPin, setHoverPin] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  /** 播放中媽祖走到當天第幾站（dayWalk 的索引）；null＝停在當天最後一站 */
  // 一進來有選到日期（活動期間＝今天）也從當天第一站走起
  const [walk, setWalk] = useState<number | null>(today === null ? null : 0);
  /** 按了暫停：媽祖停在原地，不再往下一站走（選別天或再按出發才解除） */
  const [hold, setHold] = useState(false);
  /**
   * 從清單點了某一站：媽祖直接走到那站合照、停在那（2026-12-15 廟方：「點某一個地點，和聖壇神明應該就是走去跟該地點的神明，
   * 或是淨灘的人旁邊合照，而不是像點選日期一樣，把整天的行程走完」）。這時只標那一站的地名（不是當天走到過的全部），
   * **而且只有那一站的神明出現**（同日：「其他的神明應該就不要出現，讓和聖壇神明與該地點的神明或人獨照」）——
   * 同一個圖釘上的別站（例如梧棲那組三間）也收起來。值＝點的站名；換日期、按出發就解除（null）。
   */
  const [jumped, setJumped] = useState<string | null>(null);
  /** 出發一路播到最後一天、回到和聖壇：放煙火＋「圓滿」收尾（2026-12-13 廟方選這個，不要無限輪播） */
  const [finale, setFinale] = useState(false);
  /**
   * 活動中的打卡（2026-12-14 廟方；2026-12-17 另外加了 GPS，見下面的 gps）：後台按「抵達」→ 看「今天」時媽祖走到那站就停。
   * 只有今天在行程裡（或 ?day= 測試）才去讀，每分鐘一次。
   * SQL 還沒建或讀失敗＝null，照原本行程表走。
   */
  const [live, setLive] = useState<TourLive | null>(null);
  /** 保母車 15 分鐘前的位置（2026-12-17 廟方決定加做 GPS）。沒有＝照打卡與行程表走 */
  const [gps, setGps] = useState<TourGps | null>(null);
  const [previewNote, setPreviewNote] = useState('');
  useEffect(() => {
    if (!PREVIEW) return;
    let alive = true, last = 0, opened = false;
    const pull = () => {
      if (document.hidden) return;
      Promise.all([getTourCheckins(), getTourGpsStatus().catch(() => null)]).then(([{ recent }, st]) => {
        if (!alive) return;
        opened = true;
        // 試車（2026-12-21）：有保母車的位置就看那一段在哪一天，把那天當今天
        const g = st?.live ?? null, aim = g ? ('near' in g ? g.near : g.to) : null;
        const gi = g && aim ? days.findIndex((d, i) => d.stops.some(x => x.name === aim) && ('near' in g || [...(days[i - 1]?.stops ?? []), ...d.stops].some(x => x.name === g.from))) : -1;
        setGps(gi >= 0 ? g : null);
        if (gi >= 0) {
          setPreviewNote('保母車的位置，只有登入的管理員看得到');
          setLive(null);
          setToday(gi);
          if (last !== -1 - gi) { last = -1 - gi; showDay(gi); }
          return;
        }
        // 有收到手機位置卻不顯示時講原因（2026-12-21 廟方晚上看：「媽祖怎麼不會動了」）。規則見 tour_gps_2026_12.sql 的 tour_gps_view
        const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', hour12: false }).format(new Date()));
        const why = !st?.last ? '' : hour >= 20 || hour < 5 ? '晚上 8 點到早上 5 點不更新車子位置，明早出發後會再動。'
          : `現在不顯示車子位置（最後收到 ${hmTaipei(st.last.at)}）：還在出發地附近、停在宮廟以外的地方，或已走完最後一站。`;
        const at = recent.find(c => c.stop_name !== TOUR_END);
        // 和聖壇第一天和最後一天都有，打卡只記站名：看它前一站是不是在後半段
        const prev = recent.find(c => c.stop_name !== TOUR_END && c.stop_name !== HOME);
        const di = !at ? undefined : at.stop_name === HOME && (daysOf.get(prev?.stop_name ?? '')?.[0] ?? 0) > days.length / 2
          ? days.length - 1 : daysOf.get(at.stop_name)?.[0];
        if (!at || di === undefined) { setLive(null); setToday(null); setPreviewNote(why || '還沒有測試打卡，請先到後台按「抵達」'); return; }
        setPreviewNote(`${why}只有登入的管理員看得到`);
        setLive({ checkin: recent[0].stop_name === TOUR_END ? { end: true, at: recent[0].checked_at } : { stop: at.stop_name, at: at.checked_at } });
        setToday(di);
        // 有新的打卡才把畫面帶過去，不然看別天會一直被拉回來
        if (recent[0].id !== last) { last = recent[0].id; showDay(di); }
      }).catch(() => {
        if (!alive) return;
        // 看到一半才失敗（斷線、登入過期）留在原頁；一開始就讀不到＝不是管理員
        if (opened) { setPreviewNote('暫時讀不到打卡，請確認網路和後台登入'); return; }
        const u = new URL(window.location.href);
        u.searchParams.delete('preview');
        window.location.replace(u.toString());
      });
    };
    pull();
    const t = window.setInterval(pull, 10000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', pull); };
    // 只在進頁面時掛一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** 每一站的合照。活動期間與預覽每分鐘重讀；平常只讀一次。測試照只在預覽畫 */
  const [photos, setPhotos] = useState<TourPhoto[]>([]);
  /** 正在看大圖的那張（記路徑不記順序：重讀時順序可能變） */
  const [bigPhoto, setBigPhoto] = useState<string | null>(null);
  /** 看大圖時媽祖先停著，關掉要還原，不然之後的打卡她不會再往前走 */
  const holdWas = useRef(false);
  const bigAt = photos.findIndex(p => p.path === bigPhoto);
  // 正在看的那張被後台刪掉或換掉：當作關閉
  useEffect(() => { if (bigPhoto !== null && bigAt < 0) { setBigPhoto(null); setHold(holdWas.current); } }, [bigPhoto, bigAt]);
  useEffect(() => {
    let alive = true;
    const pull = () => { if (!document.hidden) getTourPhotos().then(p => { if (alive && p) setPhotos(p.filter(x => PREVIEW || !x.test)); }); };
    pull();
    // 在背景分頁打開時第一次不會讀，切回來要補
    document.addEventListener('visibilitychange', pull);
    const t = today === null && !PREVIEW ? 0 : window.setInterval(pull, PREVIEW ? 10000 : 60000);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, [today]);
  useEffect(() => {
    if (today === null || PREVIEW) return;
    let alive = true;
    const pull = () => { if (!document.hidden) { getTourLive().then(x => { if (alive) setLive(x); }); getTourGps().then(x => { if (alive) setGps(x); }); } };
    pull();
    const t = window.setInterval(pull, 60000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, [today]);
  /** 今天打卡到第幾站（dayWalk 的索引）；「今日行程結束」時照原本走完全部 */
  const liveNow = (() => {
    const c = live?.checkin;
    if (today === null || !c || (!PREVIEW && ymdTaipei(c.at) !== days[today].date)) return null;
    if (c.end) return { end: true as const, at: c.at };
    const ci = dayWalk(today).indexOf(c.stop ?? '');
    return ci < 0 ? null : { end: false as const, ci, stop: c.stop!, at: c.at };
  })();
  /**
   * GPS：near＝在第 ci 站附近；road＝從 from 往 to 的路上，ci 是已經到過的站（-1＝還沒到當天第一站）。
   * 打卡已經在同一站或更後面時以打卡為準（打卡是人按的、沒有延遲）。
   */
  const gpsNow = (() => {
    if (today === null || !gps || liveNow?.end || (!PREVIEW && ymdTaipei(gps.at) !== days[today].date)) return null;
    const seq = dayWalk(today), done = liveNow && !liveNow.end ? liveNow.ci : -1;
    if ('near' in gps) { const ci = seq.indexOf(gps.near); return ci < 0 || ci <= done ? null : { ci, near: gps.near, at: gps.at, road: null }; }
    const ti = seq.indexOf(gps.to), a = pinOf(gps.from), b = pinOf(gps.to);
    return ti < 0 || a < 0 || ti <= done ? null : { ci: ti - 1, near: null, at: gps.at, road: { a, b, f: gps.f, to: gps.to } };
  })();
  /** 還沒到當天第一站：媽祖在路上，第一站先不標「走到了」 */
  const beforeFirst = gpsNow?.ci === -1;
  const liveCi = gpsNow ? Math.max(gpsNow.ci, 0) : liveNow && !liveNow.end ? liveNow.ci : null;
  useEffect(() => {
    if (!finale) return;
    const t = window.setTimeout(() => setFinale(false), 5200);
    return () => window.clearTimeout(t);
  }, [finale]);
  /** 手機底部面板展開（看每日行程）；桌機沒有作用 */
  const [sheetOpen, setSheetOpen] = useState(false);
  /** 桌機左側面板收起（像 Google 地圖面板邊上的小箭頭），地圖變全寬 */
  const [panelOpen, setPanelOpen] = useState(true);
  /** 手機面板：手指在上緣往上滑展開、往下滑收起（Google 地圖的底部面板） */
  const sheetDrag = useRef<{ y: number; moved: boolean } | null>(null);
  const onSheetDown = (ev: React.PointerEvent) => { sheetDrag.current = { y: ev.clientY, moved: false }; };
  const onSheetUp = (ev: React.PointerEvent) => {
    const d = sheetDrag.current;
    if (!d) return;
    const dy = ev.clientY - d.y;
    if (Math.abs(dy) > 30) { d.moved = true; setSheetOpen(dy < 0); }
  };
  const [view, setView] = useState<View>({ s: 0.3, tx: 0, ty: 0 });
  const [animate, setAnimate] = useState(false);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches);

  const boxRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const viewRef = useRef(view);
  viewRef.current = view;
  const fitScale = useRef(0.3);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  /** 地圖實際看得到的範圍：手機要扣掉底部面板 */
  const visibleRect = useCallback(() => {
    const box = boxRef.current;
    if (!box) return { w: 0, h: 0, top: 0 };
    const sheetH = !wide && sheetRef.current ? sheetRef.current.offsetHeight : 0;
    // 上方的標題與日期列蓋在地圖上，構圖也要避開
    const top = 60;
    return { w: box.clientWidth, h: Math.max(120, box.clientHeight - sheetH - top), top };
  }, [wide]);

  /** 拖太遠會把地圖丟出畫面：至少留四分之一在視窗裡 */
  const clampView = useCallback((v: View): View => {
    const box = boxRef.current;
    if (!box) return v;
    const w = box.clientWidth, h = box.clientHeight;
    return {
      s: v.s,
      tx: Math.min(w * 0.75, Math.max(v.tx, w * 0.25 - MAP_W * v.s)),
      ty: Math.min(h * 0.75, Math.max(v.ty, h * 0.25 - MAP_H * v.s)),
    };
  }, []);

  /** 把原圖上的一塊範圍（像素）放進看得到的區域，置中 */
  const frame = useCallback((x0: number, y0: number, x1: number, y1: number, maxS = MAX_S) => {
    const { w, h, top } = visibleRect();
    if (!w) return;
    const pad = 20;
    let sc = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0), maxS);
    sc = Math.max(sc, fitScale.current * 0.9);
    setAnimate(true);
    setView({ s: sc, tx: w / 2 - ((x0 + x1) / 2) * sc, ty: top + h / 2 - ((y0 + y1) / 2) * sc });
  }, [visibleRect]);

  const fitAll = useCallback(() => {
    const { w, h } = visibleRect();
    if (!w) return;
    fitScale.current = Math.min((w - 40) / (ISLAND.x1 - ISLAND.x0), (h - 40) / (ISLAND.y1 - ISLAND.y0));
    frame(ISLAND.x0, ISLAND.y0, ISLAND.x1, ISLAND.y1);
  }, [visibleRect, frame]);

  /** 移到那幾根圖釘；只有一根時不要放太大（插畫放大會糊） */
  /**
   * **移到那幾根圖釘，神明整組（含頭上的地名）要完整看得到**（2026-12-14 廟方：手機看某天時神明被下面的面板切掉；
   * 地名盡量，因為下面的行程本來就有地名）。神明在畫面上大小固定（不跟地圖縮放），所以用「畫面像素」留邊：
   * 上方留神明＋地名的高度、左右留半組合照寬，從 1 倍往下試，找到放得下的最大倍率；放不下就以神明為準、地名可以出界。
   */
  const focusPins = useCallback((idx: number[], di: number | null = null) => {
    if (idx.length === 0) { fitAll(); return; }
    const { w, h: h0, top } = visibleRect();
    if (!w) return;
    // 當天有合照：下面多留一張小照片的高度
    const h = h0 - (di !== null && photosRef.current.some(p => p.day === days[di].date) ? PHOTO_H + 4 : 0);
    const xs = idx.map(i => pins[i].x), ys = idx.map(i => pins[i].y);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    // 每根釘要畫幾尊（和聖壇媽祖另外算，站在她走到的那組右邊）
    // 寬度跟 groupW 同一套算法（高 84、疊 5%），抓鏡頭與實際排出來的位置才會一致
    const wide1 = (f: string) => 84 * (deityScale[f] ?? 1) * (deityAspect[f] ?? 0.8);
    const groups = idx.map(i => pins[i].stops.filter(n => n !== HOME).flatMap(n => deityFiles[n] ?? []).reduce((t, f, at) => t + wide1(f) - (at ? 84 * 0.05 : 0), 0));
    const GUEST = wide1(deityFiles[HOME][0]);
    const fits = (sc: number, withLabel: boolean) => {
      const k = Math.min(1.15, 0.5 + 0.7 * sc);
      const up = (84 + 16 + (withLabel ? 24 + 18 : 0)) * k + 8;   // 神明高＋跳動＋地名＋間距
      // 左右要留的寬度：神明或地名，取寬的。地名可能比合照寬很多（1/4 花蓮三間連寫約 25 字），
      // 不算進去會被畫面邊緣切掉。同一天兩組靠太近會被推開（同 shift），所以用推開後的位置算；
      // 每組右邊都先留媽祖的位置，跟 shift 的排法一樣（2026-12-15：1/9 臺南那組原本超出畫面右邊）
      const bs: Box[] = idx.map((i, n) => {
        const half = (groups[n] ? groups[n] + 6 : GUEST) / 2, lw = withLabel ? labelW(pins[i].stops.join('、')) / 2 : 0;
        const l = Math.max(half, lw), r = Math.max(half + (groups[n] ? GUEST - 84 * 0.05 : 0), lw);
        return { x: xs[n] * sc + (r - l) / 2 * k, y: ys[n] * sc, w: (l + r) * k, h: up };
      });
      // 媽祖站哪一組，那組就不動、別組讓開（shift 的 lead），所以每一種「媽祖在第幾組」都排一次，鏡頭框住全部可能的位置
      const leads = idx.map((_, n) => n).filter(n => groups[n] > 0);
      const runs = (leads.length > 1 ? leads : [-1]).map(ln => {
        // 走過的組會收起來（gone），所以媽祖在第 ln 組時只剩它和後面的組
        const c = bs.map((b, n) => ({ ...b, lead: n === ln })).filter((_, n) => ln < 0 || n >= ln || groups[n] === 0);
        relax([...c, ...artBoxes(sc, di)]);
        return c;
      }).flat();
      const left = Math.min(...runs.map(b => b.x - b.w / 2)), right = Math.max(...runs.map(b => b.x + b.w / 2));
      const t = Math.min(...runs.map(b => b.y - b.h)), b = Math.max(...runs.map(x => x.y));
      return { left, right, t, b };
    };
    /** 找放得進 aw × ah 的最大倍率；0＝放不下 */
    const best = (aw: number, ah: number, withLabel: boolean) => {
      for (let sc = 1.0; sc > fitScale.current * 0.9; sc -= 0.02) { const f = fits(sc, withLabel); if (f.right - f.left <= aw && f.b - f.t <= ah) return sc; }
      return 0;
    };
    // 右下角的「出發」與縮放鈕（約 60 × 195）會壓到神明或地名（2026-12-19）：先試按鈕上方、按鈕左邊兩塊，都要縮很小才用整塊
    const BTN_W = 60, BTN_H = 195;
    const all = best(w - 16, h - 16, true), above = best(w - 16, h - BTN_H - 8, true), beside = best(w - 16 - BTN_W, h - 16, true);
    const clear = Math.max(above, beside);
    let sc = all, lab = true, aw = w, ah = h;
    if (clear > 0 && clear >= all * 0.7) { sc = clear; if (above >= beside) ah = h - BTN_H; else aw = w - BTN_W; }
    else if (!all) { lab = false; sc = best(w - 16, h - 16, false); }
    sc = Math.max(sc, fitScale.current * 0.9);
    const f = fits(sc, lab);
    // 放得下就放正中間，壓到按鈕才往上或往左挪
    const ty = top + Math.min(h / 2 - (f.t + f.b) / 2, ah - 8 - f.b), tx = Math.min(w / 2 - (f.left + f.right) / 2, aw - 8 - f.right);
    setAnimate(true);
    setView({ s: sc, tx, ty });
  }, [visibleRect, fitAll]);

  // 第一次、以及畫面大小改變時：有選某一天就移到那天，否則整張
  const dayRef = useRef(day);
  dayRef.current = day;
  useLayoutEffect(() => {
    const go = () => {
      const { w, h } = visibleRect();
      fitScale.current = Math.min((w - 40) / (ISLAND.x1 - ISLAND.x0), (h - 40) / (ISLAND.y1 - ISLAND.y0));
      if (dayRef.current !== null) focusPins(dayPins(dayRef.current), dayRef.current); else fitAll();
    };
    go();
    window.addEventListener('resize', go);
    return () => window.removeEventListener('resize', go);
  }, [visibleRect, focusPins, fitAll]);

  // 合照是後來才讀到的：正在看的那天多了照片，重新構圖一次，照片才不會被下面的面板切掉
  const dayPhotoN = day === null ? 0 : photos.filter(p => p.day === days[day].date).length;
  useEffect(() => {
    if (dayPhotoN > 0 && dayRef.current !== null && openPin === null && !sheetOpen) focusPins(dayPins(dayRef.current), dayRef.current);
    // 只在張數變動時
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayPhotoN]);

  // 這頁是全螢幕地圖，整頁不能捲：iPhone 會把頁面往上推一點，導覽列縮小、日期列被蓋住（2026-12-13 廟方實機截圖）
  useEffect(() => {
    const h = document.documentElement, b = document.body;
    const prev = [h.style.overflow, b.style.overflow, h.style.overscrollBehavior];
    h.style.overflow = 'hidden'; b.style.overflow = 'hidden'; h.style.overscrollBehavior = 'none';
    window.scrollTo(0, 0);
    return () => { [h.style.overflow, b.style.overflow, h.style.overscrollBehavior] = prev; };
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpenPin(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showDay = (di: number | null, keepPlaying = false) => {
    setDay(di);
    // 不管是播放、點日期列、點清單的日期，都從那天第一站依序走到最後一站（2026-12-13 廟方）
    setWalk(di === null ? null : 0);
    setHold(false);
    setJumped(null);
    setFinale(false);
    setOpenPin(null);
    setSheetOpen(false);
    if (!keepPlaying) setPlaying(false);
    // 手機面板收起後高度才會變，下一幀再算位置
    // 播放中換日不抓當天全景：鏡頭直接跟到第一站（autoPi 的 effect），免得先拉遠又拉近
    requestAnimationFrame(() => { if (di === null) fitAll(); else if (!keepPlaying) focusPins(dayPins(di), di); });
  };

  /**
   * 桌機的日期列要能滑（2026-12-14 廟方）：捲軸藏起來後，滑鼠沒有橫向捲動，日期列等於卡住。
   * 所以補三種：滾輪上下＝左右、用滑鼠拖、兩端的箭頭（只在還有沒看到的日期時出現）。
   */
  const [chipEdge, setChipEdge] = useState({ l: false, r: false });
  const chipDrag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  useEffect(() => {
    const row = chipsRef.current;
    if (!row) return;
    const upd = () => setChipEdge({ l: row.scrollLeft > 4, r: row.scrollLeft + row.clientWidth < row.scrollWidth - 4 });
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || row.scrollWidth <= row.clientWidth) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    };
    upd();
    row.addEventListener('scroll', upd, { passive: true });
    row.addEventListener('wheel', wheel, { passive: false });
    const ro = new ResizeObserver(upd);
    ro.observe(row);
    return () => { row.removeEventListener('scroll', upd); row.removeEventListener('wheel', wheel); ro.disconnect(); };
  }, []);
  const chipPage = (dir: 1 | -1) => {
    const row = chipsRef.current;
    if (row) row.scrollBy({ left: dir * row.clientWidth * 0.7, behavior: 'smooth' });
  };
  const onChipDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.stopPropagation();
    if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
    chipDrag.current = { x: ev.clientX, left: ev.currentTarget.scrollLeft, moved: false };
  };
  const onChipMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    const d = chipDrag.current;
    if (!d) return;
    const dx = ev.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) { d.moved = true; ev.currentTarget.setPointerCapture(ev.pointerId); }
    if (d.moved) ev.currentTarget.scrollLeft = d.left - dx;
  };
  const onChipUp = () => {
    const d = chipDrag.current;
    chipDrag.current = null;
    // 拖完放開不要算成點了那一天
    if (!d?.moved) return;
    const eat = (e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
  };

  /** 日期列跟著選的那天捲到中間（播放或點地圖時也要看得到） */
  useEffect(() => {
    const row = chipsRef.current;
    const el = row?.querySelector<HTMLElement>(`[data-day="${day ?? 'all'}"]`);
    if (row && el) row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [day]);

  /**
   * **神明圖先載好才開始走**（2026-12-31 廟方：「神明好像沒顯示出來」）：神明圖是換到那天才下載，手機要 1～2 秒，
   * 第一站只停 1.3 秒、走過就收起來，所以 1/19 香山財神廟常常還沒載完就被收掉，整站沒看到神明。
   * 現在換日先下載當天（和下一天）的神明圖，當天的圖都到了（或等滿 8 秒）媽祖才開始走。
   */
  const imgWait = useRef(new Map<string, Promise<void>>());
  const imgDone = useRef(new Set<string>());
  /** 預載的圖物件要留著：放掉的話瀏覽器可能把圖丟掉，畫面上的 <img> 又得重新下載（正式站快取 max-age=0 每次都要問伺服器） */
  const imgKeep = useRef(new Map<string, HTMLImageElement>());
  const [imgTick, setImgTick] = useState(0);
  const dayFiles = (di: number) => [...new Set([...days[di].stops.flatMap(st => deityFiles[st.name] ?? []), ...deityFiles[HOME]])];
  const preload = (fs: string[]) => Promise.all(fs.map(f => {
    let p = imgWait.current.get(f);
    if (!p) {
      p = new Promise<void>(res => {
        const done = () => { imgDone.current.add(f); res(); };
        const im = new Image();
        imgKeep.current.set(f, im);
        im.onload = () => { im.decode().catch(() => {}).finally(done); }; im.onerror = done;
        window.setTimeout(done, 8000);
        im.src = deityUrl(f);
      });
      imgWait.current.set(f, p);
    }
    return p;
  }));
  useEffect(() => {
    if (day === null) return;
    let live = true;
    preload(dayFiles(day)).then(() => { if (live) setImgTick(t => t + 1); });
    // 下一天、下下天也先下載（播放時換日不用等）
    for (const d of [day + 1, day + 2]) if (d < days.length) preload(dayFiles(d));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);
  const dayReady = day === null || dayFiles(day).every(f => imgDone.current.has(f));

  /**
   * 媽祖走路（2026-12-13 廟方）：只要換到某一天——播放、點日期列、點清單日期、今日行程、一進頁面——
   * 都從當天第一站依序走到最後一站，停在最後一站。播放中走完再換下一天，最後一天走完停。
   * 按暫停（hold）停在原地；再按出發從那裡接著走。
   */
  useEffect(() => {
    if (hold || !dayReady) return;
    let t: number;
    // 活動中、看的是今天、沒在播放：媽祖走到打卡的那一站就停（不走到當天最後一站）
    if (!playing && day !== null && day === today && liveCi !== null && walk !== null) {
      if (walk === liveCi) return;
      t = window.setTimeout(() => setWalk(walk < liveCi ? walk + 1 : liveCi), walk < liveCi ? 1500 : 0);
      return () => window.clearTimeout(t);
    }
    // 播放中換到下一天之前，先等那天的神明圖下載好（正式站實測：手機網路慢時，換日第一站會空白一下）
    const readyOr = (di: number) => { const fs = dayFiles(di); if (fs.every(f => imgDone.current.has(f))) return true; preload(fs).then(() => setImgTick(x => x + 1)); return false; };
    if (day === null) { if (!playing || !readyOr(0)) return; t = window.setTimeout(() => showDay(0, true), 300); }
    else if (walk === null) { if (playing) setWalk(0); return; }
    // 淨灘站多停一下（2026-12-14 廟方：「和聖壇神明要跟著一起淨灘」）：原本 1.3 秒、媽祖才剛走到就離開，看不出有一起淨灘
    else if (walk < dayWalk(day).length - 1) t = window.setTimeout(() => setWalk(walk + 1),
      allStops.find(x => x.name === dayWalk(day)[walk])?.kind === 'cleanup' ? 3600 : walk === 0 ? 1300 : 1500);
    // 走到最後一站：沒在播放就停在這，廟名留一下再收（walk 設成站數＝走完）
    // 最後一天（1/24）不是播放、是點的也放煙火（2026-12-27 廟方：「點選到 1/24 都要放煙火，不要只有自動播放才顯示」）
    else if (!playing) { if (walk >= dayWalk(day).length) return; t = window.setTimeout(() => {
      setWalk(dayWalk(day).length);
      if (day === days.length - 1) { setFinale(true); fitAll(); }
    }, 1800); }
    // 最後一天走完＝回到和聖壇：停下來放煙火，地圖拉回全台灣
    else if (day === days.length - 1) t = window.setTimeout(() => { setPlaying(false); setWalk(dayWalk(day).length); setFinale(true); fitAll(); }, 1500);
    else { if (!readyOr(day + 1)) return; t = window.setTimeout(() => showDay(day + 1, true), 2200); }
    return () => window.clearTimeout(t);
    // showDay 每次渲染都是新的，只認 playing、day、walk、hold
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, day, walk, hold, liveCi, dayReady, imgTick]);

  /** 從清單點 1/24 的「台北和聖壇（回到）」：媽祖直接走回和聖壇（hold，不跑上面那段），走到了一樣放煙火（同上，2026-12-27） */
  useEffect(() => {
    if (day !== days.length - 1 || jumped !== HOME) return;
    const t = window.setTimeout(() => setFinale(true), 1500);
    return () => window.clearTimeout(t);
  }, [day, jumped]);

  /**
   * **按「出發」＝模擬依序點地名**（2026-12-31 廟方）：播放中（含按暫停停住）畫面上只有媽祖正在拜訪的那一間，
   * 跟從清單點站名（jumped）一樣——別組神明都不畫，沒有東西要讓，每尊神明都站在自己的紅圖釘上；
   * 鏡頭也跟點站名一樣移到那一站（不打開站名卡），見下面 panTo 的 effect。
   * 原因：台南到新竹宮廟太密，整天的神明一起畫就得互相推開，媽祖看起來繞路、旁邊神明挪來挪去、1/3 三清宮離圖釘太遠。
   */
  const autoStop = day !== null && walk !== null && !jumped && (playing || hold)
    ? (() => { const s = dayWalk(day); return s.length ? s[Math.min(walk, s.length - 1)] : null; })() : null;
  const focus = jumped ?? autoStop;

  /** 點圖釘：鏡頭移過去，免得被手機底部面板或標題蓋住 */
  const selectPin = (pi: number | null) => {
    setOpenPin(pi);
    setPlaying(false);
    if (pi === null) return;
    setSheetOpen(false);
    // 面板收起、下面的站名卡出現後高度才定，等兩幀再算，神明才不會被卡片切掉
    requestAnimationFrame(() => requestAnimationFrame(() => panTo(pi)));
  };
  /** 鏡頭移到某根圖釘（點圖釘、點清單站名、播放中每一站共用）：至少放大到 0.62，神明才不會太小 */
  const panTo = (pi: number, minS = 0.62) => {
    const { w, h, top } = visibleRect();
    if (!w) return;
    const sc = Math.min(Math.max(viewRef.current.s, minS), MAX_S);
    const k = Math.min(1.15, 0.5 + 0.7 * sc);
    const up = (84 + 16 + 24 + 18) * k + 8;
    setAnimate(true);
    setView(clampView({ s: sc, tx: w / 2 - pins[pi].x * sc, ty: top + up + (h - up) * 0.55 - pins[pi].y * sc }));
  };
  /** 播放中每換一站，鏡頭跟過去（廟方：鏡頭看當天全程神明會變很小）。等兩幀，蓋過 showDay 換日時抓的當天全景 */
  const autoPi = playing && autoStop !== null ? pinOf(autoStop) : -1;
  useEffect(() => {
    if (autoPi < 0) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => panTo(autoPi, AUTO_S)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
    // panTo 每次渲染都是新的，只認站
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPi, day]);

  // ── 拖曳與縮放 ───────────────────────────────────────────────
  const zoomTo = (cx: number, cy: number, factor: number, anim: boolean) => {
    const v = viewRef.current;
    const sc = Math.min(Math.max(v.s * factor, fitScale.current * 0.8), MAX_S);
    const k = sc / v.s;
    setAnimate(anim);
    setView(clampView({ s: sc, tx: cx - (cx - v.tx) * k, ty: cy - (cy - v.ty) * k }));
  };
  const zoomBtn = (factor: number) => {
    const { w, h } = visibleRect();
    zoomTo(w / 2, h / 2, factor, true);
  };

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; startX: number; startY: number; dist: number } | null>(null);

  const local = (ev: { clientX: number; clientY: number }) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };

  const onPointerDown = (ev: React.PointerEvent) => {
    const p = local(ev);
    pointers.current.set(ev.pointerId, p);
    if (pointers.current.size === 1) gesture.current = { moved: false, startX: p.x, startY: p.y, dist: 0 };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { moved: true, startX: 0, startY: 0, dist: Math.hypot(a.x - b.x, a.y - b.y) };
    }
  };
  const onPointerMove = (ev: React.PointerEvent) => {
    const prev = pointers.current.get(ev.pointerId);
    if (!prev || !gesture.current) return;
    const p = local(ev);
    if (pointers.current.size === 1) {
      // 動超過 6px 才算拖曳，不然是點圖釘
      if (!gesture.current.moved && Math.hypot(p.x - gesture.current.startX, p.y - gesture.current.startY) < 6) return;
      if (!gesture.current.moved) {
        gesture.current.moved = true;
        (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      }
      setAnimate(false);
      setView(v => clampView({ ...v, tx: v.tx + p.x - prev.x, ty: v.ty + p.y - prev.y }));
      pointers.current.set(ev.pointerId, p);
    } else if (pointers.current.size === 2) {
      pointers.current.set(ev.pointerId, p);
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.current.dist > 0) zoomTo((a.x + b.x) / 2, (a.y + b.y) / 2, dist / gesture.current.dist, false);
      gesture.current.dist = dist;
    }
  };
  const onPointerUp = (ev: React.PointerEvent) => {
    pointers.current.delete(ev.pointerId);
    if (pointers.current.size === 0) {
      // 沒拖動的單擊落在空白處：收起說明
      if (gesture.current && !gesture.current.moved && !(ev.target as HTMLElement).closest('button')) setOpenPin(null);
      gesture.current = null;
    } else if (pointers.current.size === 1) {
      const [only] = [...pointers.current.values()];
      gesture.current = { moved: true, startX: only.x, startY: only.y, dist: 0 };
    }
  };
  // 拖曳過後放開，瀏覽器還是會對圖釘補一個 click：擋掉，不然拖地圖會順手打開說明
  const draggedRef = useRef(false);
  const onPointerUpCapture = () => { draggedRef.current = !!gesture.current?.moved; };
  const onClickCapture = (ev: React.MouseEvent) => {
    if (draggedRef.current) { ev.stopPropagation(); ev.preventDefault(); draggedRef.current = false; }
  };

  // 滾輪縮放要 passive:false 才能擋掉整頁捲動，React 的 onWheel 做不到
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      zoomTo(ev.clientX - r.left, ev.clientY - r.top, Math.exp(-ev.deltaY * 0.0015), false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 那一天的圖釘 */
  const curPins = new Set<number>(day !== null ? dayPins(day) : []);
  const pop = openPin !== null ? pins[openPin] : null;
  /** 神明貼紙只在「選到的那天、點開的」才出現；其他站是小圖釘，免得全部擠在一起 */
  /**
   * 媽祖走過、不會再回來的那組收起來（2026-12-31 廟方：「媽祖走到華懿時，不要顯示香山那組」，每天都一樣）：
   * 神明、合照、地名一起收，只留紅圖釘；剩下的組也不用再讓它，會回到原位。點開那根圖釘一樣看得到。
   * 這條取代 12/13「走到過的站名留著」。和聖壇（1/3 出發）有自己的規則，不收。
   */
  const gone = (() => {
    if (day === null || walk === null || focus) return new Set<number>();
    const seq = dayWalk(day), w = Math.min(walk, seq.length - 1), keep = new Set(seq.slice(w).map(pinOf));
    return new Set(seq.slice(0, w).map(pinOf).filter(pi => !keep.has(pi) && !pins[pi].stops.includes(HOME)));
  })();
  const showFace = (pi: number) => (curPins.has(pi) && !gone.has(pi)) || openPin === pi;
  /** 這個標記要畫的神明：選到的那天只畫那天的站，點開的畫全部；和聖壇的神明另外畫（跟著環島走） */
  const facesOf = (pi: number) => !showFace(pi) ? [] : pins[pi].stops
    .filter(n => n !== HOME && (focus ? n === focus : openPin === pi || day === null || (daysOf.get(n) ?? []).includes(day)))
    .flatMap(n => deityFiles[n] ?? [])
    // 排在合照最前面（2026-12-14 廟方：「梧棲鴨母寮永天宮要排在前面」）
    .sort((a, b) => +FRONT.has(b) - +FRONT.has(a));
  /** 這個標記下面要掛的合照：跟神明同一套規則——選了某天只掛那天的，從清單點某站只掛那站 */
  const photosOf = (pi: number) => !showFace(pi) ? [] : photos.filter(p => pins[pi].stops.includes(p.stop)
    && (!focus || p.stop === focus) && (day === null || !curPins.has(pi) || p.day === days[day].date))
    .sort((a, b) => pins[pi].stops.indexOf(a.stop) - pins[pi].stops.indexOf(b.stop));   // 跟上面神明的左右順序一致
  /** 標記實際畫在哪：有神明時在排開後的位置，小圖釘在真實位置 */
  const anchorOf = (pi: number) => facesOf(pi).length ? { x: pins[pi].x, y: pins[pi].y } : { x: pins[pi].gx, y: pins[pi].gy };
  /** 圖釘在畫面上的實際大小係數：縮小時收小一點，不然擠在一起；放大到 1 倍以上就固定 */
  // 下限 0.42 → 0.5（2026-12-13 廟方：「無論手機或桌機，神明都可以大一點，凸顯」）
  const k = Math.min(1.15, 0.5 + 0.7 * view.s);

  /**
   * 神明的高度（畫面像素，乘 k 之前）：**每一尊都一樣高**，和聖壇的也是、一組好幾尊也不縮
   * （2026-12-13 廟方：「神明有大有小會感覺不尊重」）。圖檔都裁到神明本身、高 320px，所以設高度就一致。
   */
  /** 一組神明的歪斜角度、抬高量（見下面 faces.map 的說明） */
  // 2026-12-14 廟方：「既然是拍照，神明的臉要露出來」→ 歪斜 ±7°→±4°、疊合 16%→5%（只碰到邊、不蓋到旁邊的臉）
  const TILTS = [-4, 3, -2, 4, -3, 2], LIFTS = [0, 10, 3, 14, 6, 9], TILT1 = [-3, 2, -2, 3, 2, -2];
  const FACE_H = 84;   // 62 → 84（2026-12-13 廟方：神明大一點、凸顯）
  /** 單尊實際高度：同一基準高 × 這尊的視覺大小倍數 */
  const hOf = (f: string) => FACE_H * (deityScale[f] ?? 1);
  /** 每張神明圖的寬高比（載入後才知道，先用 0.8）；用來算一組合照實際多寬，和聖壇媽祖才貼得緊 */
  const [aspect, setAspect] = useState<Record<string, number>>(deityAspect);
  const noteAspect = (f: string) => (ev: React.SyntheticEvent<HTMLImageElement>) => {
    const im = ev.currentTarget; const r = im.naturalWidth / im.naturalHeight;
    if (r > 0) setAspect(a => (Math.abs((a[f] ?? 0) - r) < 0.01 ? a : { ...a, [f]: r }));
  };
  const wOf = (f: string) => hOf(f) * (aspect[f] ?? 0.8);
  /** 一組合照疊在一起的比例（faces.map 的 marginLeft 也用這個） */
  const OVERLAP = 0.05;
  /** 一組神明實際寬度（畫面像素、乘 k 之前） */
  const groupW = (fs: string[]) => fs.reduce((t, f, i) => t + wOf(f) - (i ? hOf(f) * OVERLAP : 0), 0);
  /** 跟著環島走的和聖壇神明：當晚在哪一站（沒選日期在和聖壇），站在那站神明的右邊 */
  const homePi = pins.findIndex(p => p.stops.includes(HOME));
  const lastPi = day === null ? -1 : pinOf(days[day].stops[days[day].stops.length - 1].name);
  const walkSeq = day === null ? [] : dayWalk(day);
  const walkStop = walk !== null && walkSeq.length ? walkSeq[Math.min(walk, walkSeq.length - 1)] : null;
  // 點開黃色圖釘＝看和聖壇：她不管走到哪站都回到和聖壇（2026-12-17 廟方：「點黃色圖釘卻不會顯示和聖壇的神明」）
  const homeOpen = openPin === homePi;
  const travelPi = homeOpen ? homePi : walkStop !== null ? pinOf(walkStop) : lastPi >= 0 ? lastPi : homePi;
  /** 正在走（還沒走到當天最後一站、或播放中）：那尊跳動＋頭上廟名；走完就收掉廟名，回到整組一起跳 */
  /** 看今天、走到 GPS 那一段時，媽祖站在兩站中間（地圖是手繪的，所以照路程比例放，不是真實座標） */
  const road = gpsNow?.road && gpsNow.road.a !== gpsNow.road.b && day === today && !playing && !jumped && !homeOpen && walk === liveCi ? gpsNow.road : null;
  const roadAt = road && (() => { const a = anchorOf(road.a), b = anchorOf(road.b); return { x: a.x + (b.x - a.x) * road.f, y: a.y + (b.y - a.y) * road.f }; })();
  const visiting = !road && walkStop !== null && (walk ?? 0) < walkSeq.length ? walkStop : null;
  /**
   * **走到過的站名留著，不再消失**（2026-12-13 廟方：「地名跑出來後不要消失，我們已經只顯示當天了」）：
   * 原本只標「正在走到」的那一站，走到下一站或走完就收掉。現在當天已經走到的站都留著廟名；
   * 換日期或回到「全部」才清掉（walk 跟著 day 重設）。
   */
  const reached = new Set(walk === null ? [] : focus ? [focus] : walkSeq.slice(0, road && beforeFirst ? 0 : Math.min(walk + 1, walkSeq.length)));
  const labelOf = (pi: number): string | null => {
    if (gone.has(pi) && openPin !== pi) return null;
    if (pinKind(pi) === 'landmark') return null;   // 大安媽祖雕像認得出來，地圖上不標地名（2026-12-19 廟方）；點了下面的卡片有站名
    // 地名順序跟合照一樣：排最前面的那尊（FRONT）先寫
    const ns = pins[pi].stops.filter(n => reached.has(n)).sort((a, b) => +(deityFiles[b] ?? []).some(f => FRONT.has(f)) - +(deityFiles[a] ?? []).some(f => FRONT.has(f)));
    return ns.length ? ns.join('、') : null;
  };
  const TRAVEL_H = hOf(deityFiles[HOME][0]);
  const TRAVEL_W = wOf(deityFiles[HOME][0]);
  /**
   * **和聖壇媽祖跟當站神明站在一起拍合照**（2026-12-14 廟方：「像去拜訪老朋友拍照，應該站在一起，而不是有間隔」）：
   * 緊貼在那組的右邊、疊一點點（同組內的 OVERLAP），整組（含媽祖）在避讓時當成一個框一起移動，
   * 所以合照不會被拆開、也不會蓋到地名。在家（沒選日期或最後一天走完）時站在和聖壇定位點上。
   */
  const hostFaces = facesOf(travelPi);
  const attached = !road && travelPi !== homePi && hostFaces.length > 0;
  /**
   * 回到和聖壇（沒選日期、或最後一天走完）：**站在和聖壇的定位點上**、小旗移到她頭上
   * （2026-12-14 廟方：「和聖壇神明要回到和聖壇地名定位點」；原本站在小旗右邊 74px）
   */
  const atHome = !road && travelPi === homePi;
  const travelOff = attached ? groupW(hostFaces) / 2 + TRAVEL_W / 2 - TRAVEL_H * OVERLAP : 0;
  /** 和聖壇的合照離定位點多高：在圖釘＋地名上方；媽祖在家時在她頭上的地名上方 */
  const HOME_PHOTO_UP = atHome ? TRAVEL_H + 38 : 78;
  /** 地名離神明頭頂的距離：神明會歪、會抬高（LIFTS 最多 14），地名要高過它們才不會被擋（2026-12-14 廟方） */
  const LABEL_GAP = 18;

  /**
   * 神明不互相遮住（2026-12-13 廟方：「地圖上的神明不要互相遮住，和聖壇的也是」）。
   * 神明在畫面上大小固定、地圖會縮放，所以在畫面座標裡算：每尊（一組）當一個框，
   * 重疊就往重疊比較少的方向各推一半，反覆幾次。回傳要多移的量（原圖像素）。
   *
   * **當天的位置一開始就排定，媽祖走到哪都不再變**（2026-12-19 廟方：「1/19 的動畫怪怪的，華懿慈馨閣跑來跑去」）：
   * 原本媽祖走到、地名出現時才加寬那組的框，旁邊的神明就被推開一次。現在當天每一組從頭就留好
   * 「媽祖站旁邊＋全部地名」的空間（plan），框只跟日期、縮放有關，跟走到第幾站無關。改這裡不要再用 walk 或 reached。
   *
   * **例外：媽祖所在那組不被推開（lead）**（2026-12-31 廟方選的）：台南到新竹宮廟相距約 50、一組神明約 160 高，
   * 兩組一起推開時先到的往南、後到的往北，隔天重排又往南——自動出發時媽祖上上下下像繞路（實測 10 段、1/14→1/15 還走反）。
   * 現在媽祖站的那組留在真實位置、同一天其他組讓開她，所以媽祖的路線跟一間一間點一樣；代價是她走到下一站時旁邊那組會挪一下。
   */
  const plan = new Set(focus ? [focus] : walkSeq.filter(n => !gone.has(pinOf(n))));
  const planLabel = (pi: number): string | null => pinKind(pi) === 'landmark' ? null : pins[pi].stops.filter(n => plan.has(n)).join('、') || null;
  const shift = (() => {
    type B = Box & { key: string; bx?: number; by?: number };
    const bs: B[] = [];
    const LABEL_H = 24;
    pins.forEach((p, pi) => {
      const n = facesOf(pi).length;
      // 媽祖不能蓋到地點名稱（2026-12-13 廟方）：有廟名小標的那組，框往上加高、寬度至少蓋住小標
      const lab = planLabel(pi), mine = p.stops.some(x => plan.has(x));
      const a = anchorOf(pi);
      const ph = photosOf(pi).length;
      if (!n) {
        // 當天會走到和聖壇（1/3、1/24）：她站的位置整段留著
        if (pi === homePi && (mine || atHome)) return;
        // 沒有神明圖的站（大安雕像）：媽祖固定站在定位點上跟雕像並肩，別人讓開
        if (mine) { bs.push({ key: `t${pi}`, x: a.x * view.s, y: a.y * view.s, w: TRAVEL_W * k, h: (TRAVEL_H + 16 + (ph ? PHOTO_H + 4 : 0)) * k, fixed: true }); return; }
        // 和聖壇（1/3、1/24）的合照掛在地名上方：掛腳下會蓋到三清宮的臉，把三清宮推開又會把媽祖推出畫面
        if (ph) bs.push({ key: `h${pi}`, x: a.x * view.s, y: a.y * view.s - HOME_PHOTO_UP * k, w: ph * PHOTO_W * k, h: (PHOTO_H + 4) * k, fixed: true });
        if (lab) bs.push({ key: `l${pi}`, x: a.x * view.s, y: (a.y - 34) * view.s, w: labelW(lab) * k, h: LABEL_H * k });   // 不固定：地點名稱彼此也不能遮住（2026-12-13 廟方），會被推開
        return;
      }
      const h = Math.max(...facesOf(pi).map(hOf), mine || (attached && pi === travelPi) ? TRAVEL_H : 0);
      // 和聖壇媽祖站在這組旁邊時，框往右加寬把她包進來（中心也跟著右移），整組一起避讓
      const extra = mine || (attached && pi === travelPi) ? TRAVEL_W - TRAVEL_H * OVERLAP : 0;
      // 框要同時包住：合照（以錨點為中心、右邊多出媽祖）與地名（以合照為中心，可能比合照寬）
      const gw = groupW(facesOf(pi)) + 6, lw = lab ? labelW(lab) : 0;
      const pw = ph * PHOTO_W;
      const left = Math.min(-gw / 2, -lw / 2, -pw / 2), right = Math.max(gw / 2 + extra, lw / 2, pw / 2);
      const cx = (a.x * view.s) + ((left + right) / 2) * k;
      // 合照掛在腳下：框往下加高，下緣記在 by，推開的量才算得對
      const by = a.y * view.s + (ph ? PHOTO_H + 4 : 0) * k;
      bs.push({ key: `p${pi}`, x: cx, y: by, w: (right - left) * k, h: (h + 14 + (lab ? LABEL_H + LABEL_GAP : 0) + (ph ? PHOTO_H + 4 : 0)) * k, bx: cx, by, lead: attached && pi === travelPi });
    });
    // 和聖壇的「起點・終點」小旗
    const ta = roadAt ?? anchorOf(travelPi);
    // 「像家的媽祖廟」小旗 2026-12-14 廟方要求移除（跟「台北和聖壇」重複、又會被擋住）。媽祖在家時站在定位點上、當固定框
    // 走到和聖壇（1/3 出發、1/24 回到）時她頭上標「台北和聖壇」，框一起加高、加寬（2026-12-14 廟方：1/24 最後台北和聖壇要顯示）
    if (atHome || planLabel(homePi)) {
      const hl = planLabel(homePi) ?? (homeOpen ? HOME : null), hp = photosOf(homePi).length ? (PHOTO_H + 4) * k : 0, h = anchorOf(homePi);
      bs.push({ key: 'home', x: h.x * view.s, y: h.y * view.s, w: Math.max(TRAVEL_W, hl ? labelW(hl) : 0) * k, h: (TRAVEL_H + 16 + (hl ? 28 : 0)) * k + hp, fixed: true });
    }
    const spot = bs.some(b => b.key === `t${travelPi}`) && !road;
    if (!atHome && !attached && !spot) bs.push({ key: 'travel', x: ta.x * view.s + travelOff * k, y: ta.y * view.s, w: TRAVEL_W * k, h: (TRAVEL_H + 8) * k });
    relax([...bs, ...artBoxes(view.s, day)]);
    const out = new Map<string, { dx: number; dy: number }>();
    bs.forEach(b => {
      if (b.fixed) return;
      const base = b.key === 'travel' ? { x: ta.x * view.s + travelOff * k, y: ta.y * view.s }
        : (() => { const a = anchorOf(+b.key.slice(1)); return { x: b.bx ?? a.x * view.s, y: b.by ?? (b.key[0] === 'l' ? a.y - 34 : a.y) * view.s }; })();
      out.set(b.key, { dx: (b.x - base.x) / view.s, dy: (b.y - base.y) / view.s });
    });
    // 站在合照裡的媽祖跟著那組一起移動
    if (attached || spot) out.set('travel', out.get(`${attached ? 'p' : 't'}${travelPi}`) ?? { dx: 0, dy: 0 });
    return out;
  })();

  /** 前一天的終點不在今天的畫面裡：出現這一段時鏡頭多框住它，不然媽祖在畫面外 */
  const roadFrom = road && day !== null && !dayPins(day).includes(road.a) ? road.a : null;
  useEffect(() => {
    if (roadFrom !== null && day !== null && openPin === null && !sheetOpen) focusPins([roadFrom, ...dayPins(day)], day);
    // 只在這一段開始時拉一次，之後使用者自己拖到哪就留在哪
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roadFrom, day]);

  // ── 面板內容 ──────────────────────────────────────────────────
  const togglePanel = () => {
    setPanelOpen(o => !o);
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  };

  // 「回到今天／今日行程」按鈕都拿掉了（2026-12-13 廟方）：活動期間一進頁面就自動停在當天，
  // 其他天用日期列或清單自己點、自己滑。

  /** 點了圖釘：那根釘旁的站名、第幾天（當天的站直接看全部行程清單裡亮起來的那天） */
  const current = pop ? (
    <div className="relative rounded-xl border border-temple-gold/40 bg-white p-3">
      <button type="button" onClick={() => setOpenPin(null)} aria-label="關閉" className="absolute top-1.5 right-1.5 p-1 text-gray-400 hover:text-gray-700">
        <X className="w-4 h-4" />
      </button>
      {/* 站名卡要省版面（2026-12-15 廟方：「日期重複顯示二次……Google 地圖連結可以接到地名後面，省一行；
          上面已經有 1/17 的藥丸，下面的日期一個都不用顯示，地圖可以露出更多」）：
          - **Google 地圖只剩站名後面一個小導航圖示**（同日廟方：「根本不是導引去 Google 地圖，這樣就不用一個地點佔二行」，
            討論後採這個折衷）：「Google 地圖」四個字接在站名後，站名長、手機字放大時會折成兩行；整個拿掉又讓想去
            廟口迎接的信眾少了一鍵導航。圖示很窄、不會折行。**刻意不用「出發」那個菱形轉彎圖示**——那顆是自動播放，
            同一個圖示兩種意思會按錯；這裡用紙飛機形的 Navigation
          - 已經選了某天、這站就是那天的：不再列日期（日期列的藥丸已經亮著）；
            只有「全部」或這站不在選的那天時才列，因為那時日期是唯一能告訴人「哪天去」的地方
          - 從清單點某一站（獨照）時，同一個圖釘的別站也不列，跟地圖上只剩那尊一致
          - **2026-12-17 導航圖示也拿掉**（廟方：「要把流量都倒在官網」「有新的信眾會自己查」）。整頁不放任何 Google 地圖連結，不要再加回來 */}
      <ul className="space-y-1.5 pr-6">
        {pop.stops.filter(name => !jumped || name === jumped).map(name => {
          const ds = daysOf.get(name) ?? [];
          const showDates = day === null || !ds.includes(day);
          return (
            // 神明只畫在地圖上，卡片與按鈕裡不放（2026-12-13 廟方：有圖沒圖混排會跑版）
            <li key={name} className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-bold text-temple-dark inline-flex items-center gap-1 min-w-0">
                  <MapPin className="w-4 h-4 shrink-0 text-temple-red" aria-hidden="true" />{name}
                </span>
              </div>
              {showDates && (
                <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 pl-5">
                  {ds.length === 0 ? <span className="text-xs text-gray-400">日期待確認</span>
                    : ds.map(di => (
                      <button key={di} type="button" onClick={() => showDay(di)} className="text-sm text-temple-red underline underline-offset-2 decoration-temple-red/40">
                        {homeTag(name, di) && <b className="no-underline mr-1">{homeTag(name, di)}</b>}{dayLabel(di)}
                      </button>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;

  /** 每日行程：選到的那天（沒選就是今天）有底色，展開時自動捲到那一天；點日期＝在地圖上看那天 */
  const listDay = day ?? today;
  const dayList = (
    // 「全部行程」小標拿掉（2026-12-13 廟方：手機桌機都多餘，滑就看得到）；讀屏仍用 aria-label 知道這是什麼
    <section aria-label="全部行程">
      <ol className="space-y-1">
        {days.map((d, di) => {
          const f = fmt(d.date);
          const sel = di === listDay;
          // 淨灘報名放在那一天的日期後面，不放標題區（2026-12-21 廟方：「這樣比較清爽」）；那一場截止就不出現
          const cleanup = cleanupSessions.some(c => cleanupRecruiting(c.key) && c.date === d.date);
          return (
            <li key={d.date} id={`tour-day-${di}`} className={`relative pl-10 pr-2 py-2.5 rounded-xl ${sel ? 'ring-1 ring-temple-gold/50' : ''}`} style={sel ? { background: '#FFF6E2' } : undefined}>
              {di < days.length - 1 && <span className="absolute left-[13px] top-10 -bottom-3 border-l-2 border-dashed border-temple-red/30" aria-hidden="true" />}
              <span className="mourning-keep absolute left-0 top-2.5 w-7 h-7 rounded-full bg-temple-red text-white text-xs font-bold flex items-center justify-center" aria-hidden="true">{di + 1}</span>
              <div className="flex flex-wrap items-center gap-x-3 mb-1.5">
              <button type="button" onClick={() => showDay(di)} className="flex items-center gap-2 text-left min-h-[44px] -my-2">
                <span className="font-bold text-temple-dark font-serif">{f.m}/{f.d}（{f.w}）</span>
                {di === today && <span className="mourning-keep px-2 py-0.5 rounded-full bg-temple-red text-white text-xs">今天</span>}
              </button>
              {cleanup && (
                <a href="/beach-cleanup" onClick={e => { e.preventDefault(); onCleanup(); }}
                  className="inline-flex items-center gap-0.5 min-h-[44px] -my-2.5 text-sm font-bold text-sky-800 underline underline-offset-4">
                  淨灘志工報名<ChevronRight className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
              </div>
              {d.note && <p className="text-xs text-gray-500 mb-1.5">{d.note}</p>}
              <ul className="flex flex-wrap gap-1.5">
                {d.stops.map((st, si) => (
                  <li key={`${st.name}-${si}`}>
                    {/* 媽祖正走到這站：清單裡這顆也亮起來，地圖和清單對得上 */}
                    {/* **點站名留在官網、在地圖上看那一站**（2026-12-13 廟方：「點地點就導去 Google 地圖，應該留在官網讓使用者多停留」）：
                        切到那天、鏡頭移到那站並打開站名卡（卡片已不放 Google 地圖連結，2026-12-15）。手機會收起面板回到地圖 */}
                    <button type="button" aria-current={di === day && visiting === st.name ? 'step' : undefined}
                      onClick={() => {
                        const pi = pinOf(st.name);
                        if (pi < 0) { if (day !== di) showDay(di); setSheetOpen(false); return; }
                        // 不走整天：直接把媽祖帶到這一站（walk＝這站在 dayWalk 裡的位置；同名站出現兩次時認點的那一個），
                        // hold 讓她停在這，不再往下一站走
                        setDay(di);
                        setWalk(d.stops.slice(0, si).filter(x => pinOf(x.name) >= 0).length);
                        setHold(true);
                        setJumped(st.name);
                        setFinale(false);
                        setPlaying(false);
                        requestAnimationFrame(() => requestAnimationFrame(() => selectPin(pi)));
                      }}
                      className={`${chipCls(st, true)} ${di === day && visiting === st.name ? 'mourning-keep !bg-temple-red !text-white !border-temple-red' : ''}`}>
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />{st.name}
                      {st.home && <span className="text-[11px] font-normal">（{di === 0 ? '出發' : '回到'}）</span>}
                      {st.tbd && <span className="text-[11px] text-gray-400">（待定）</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {/* 當天的合照（2026-12-23 廟方：「每日打卡的照片不會在手機上看到嗎？」）：原本只掛在地圖上那站神明腳下，
                  手機上要先選那一天、照片也只有約 67px。這裡在每天的站名下面排一列縮圖，手機滑行程就看得到，點了看大張。 */}
              {(() => {
                const dps = photos.filter(p => p.day === d.date).sort((a, b) => d.stops.findIndex(x => x.name === a.stop) - d.stops.findIndex(x => x.name === b.stop));
                if (!dps.length) return null;
                return (
                  <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 -mr-2 pr-2" aria-label={`${f.m}/${f.d} 的合照`}>
                    {dps.map(p => (
                      <li key={p.path} className="shrink-0">
                        <button type="button" onClick={() => { setPlaying(false); holdWas.current = hold; setHold(true); setBigPhoto(p.path); }}
                          aria-label={`看${p.stop}的合照`} className="block text-left group">
                          <img src={tourPhotoUrl(p.path)} alt="" loading="lazy" draggable={false}
                            className="mourning-keep block w-28 h-20 object-cover rounded-md bg-white shadow-sm ring-1 ring-black/5 group-focus-visible:ring-2 group-focus-visible:ring-temple-red" />
                          <span className="mt-0.5 block w-28 truncate text-[11px] text-gray-600">{p.stop}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </li>
          );
        })}
      </ol>
      {/* 看得到的問答才能標 FAQPage（2026-12-19 廟方：強化「承心環島」的 GEO 與 AI SEO） */}
      <section className="mt-8" aria-labelledby="tour-faq">
        <h2 id="tour-faq" className="font-serif font-bold text-lg text-temple-dark mb-1">關於承心環島</h2>
        <FaqList items={tour.faq} />
      </section>
      <div className="mt-8 mb-2">
        <a href={getLineUrl()} target="_blank" rel="noopener noreferrer" onClick={() => trackLine('island-tour')}
          className="mourning-keep inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#06C755] text-white font-bold hover:bg-[#05B04B] transition-colors">
          加入和聖壇 LINE 詢問
        </a>
        <p className="text-xs text-gray-400 mt-3">行程依天候與路況調整，以本壇公告為準</p>
      </div>
    </section>
  );

  /** 展開每日行程（桌機一直展開）時捲到那一天 */
  useEffect(() => {
    if (listDay === null) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`tour-day-${listDay}`);
      const box = el?.closest<HTMLElement>('[data-scroll]');
      if (!el || !box) return;
      box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12, behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [listDay, sheetOpen, wide]);

  const zoomCtl = (
    <div className="flex flex-col rounded-xl bg-white/95 shadow-lg border border-temple-gold/30 overflow-hidden"
      onPointerDown={ev => ev.stopPropagation()}>
      <button type="button" aria-label="放大" onClick={() => zoomBtn(1.4)} className="w-10 h-10 flex items-center justify-center text-temple-dark hover:bg-temple-gold/10"><Plus className="w-5 h-5" /></button>
      <button type="button" aria-label="縮小" onClick={() => zoomBtn(1 / 1.4)} className="w-10 h-10 flex items-center justify-center text-temple-dark hover:bg-temple-gold/10 border-t border-temple-gold/20"><Minus className="w-5 h-5" /></button>
      <button type="button" aria-label="看整張地圖" onClick={() => { setPlaying(false); fitAll(); }} className="w-10 h-10 flex items-center justify-center text-temple-dark hover:bg-temple-gold/10 border-t border-temple-gold/20"><Maximize2 className="w-4 h-4" /></button>
    </div>
  );

  /**
   * 出發（自動播放）：學 Google 地圖——「路線」菱形轉彎圖示，跟縮放鈕一起放在右下角（2026-12-13 廟方）。
   * 圖示是 Material Icons 的 directions（Apache 2.0）。播放中換成暫停＋日期。
   */
  const playBtn = (
    <button type="button" aria-pressed={playing} aria-label={playing ? '暫停' : '出發（自動一天一天播放）'}
      onClick={() => {
        if (playing) { setPlaying(false); setHold(true); return; }
        setHold(false);
        setJumped(null);
        if (day === null || (day === days.length - 1 && (walk === null || walk >= dayWalk(day).length - 1))) { setDay(0); setWalk(0); }
        setPlaying(true);
      }}
      className="mourning-keep w-10 h-12 rounded-xl bg-temple-red text-white shadow-lg flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
      {playing
        ? <Pause className="w-5 h-5" fill="currentColor" aria-hidden="true" />
        : <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true"><path d="M21.71 11.29l-9-9a.996.996 0 0 0-1.41 0l-9 9a.996.996 0 0 0 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 0 0 0-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z" /></svg>}
      <span className="text-[10px] font-bold leading-none">
        {playing ? (day !== null ? `${fmt(days[day].date).m}/${fmt(days[day].date).d}` : '暫停') : '出發'}
      </span>
    </button>
  );
  /** 右下角一欄：出發在上、縮放在下（Google 地圖的排法） */
  const mapCtl = (
    <div className="flex flex-col items-end gap-3" onPointerDown={ev => ev.stopPropagation()}>{playBtn}{zoomCtl}</div>
  );

  /** 標題與說明放在面板裡（一般網頁的寫法），地圖上不放標題 */
  const summary = (
    <div>
      <div className="flex flex-wrap items-center">
        {/* 手機右邊有「查看行程／回到地圖」按鈕，標題縮一級，分享圖示才不會被擠到下一行 */}
        <h1 className={`${!wide ? 'text-lg' : 'text-xl'} sm:text-2xl font-bold text-temple-dark font-serif`}>2027 承心環島路線圖</h1>
        <ShareTour className="w-10 h-11 -my-2 text-temple-red hover:bg-temple-gold/15" />
      </div>
      {/* 日期、距離在日期列與每日行程都看得到，這裡只講重點（2026-12-13 廟方） */}
      <p className="text-sm text-temple-red font-bold mt-0.5">承願而行，參拜 {templeCount} 間宮廟、{cleanupCount} 場淨灘</p>
      {PREVIEW && previewNote && <p className="mt-1 text-sm font-bold text-amber-700" role="status">測試預覽・{previewNote}</p>}
      {/* 活動中才出現：車隊現在在哪（GPS 較新就用 GPS，否則用後台打卡） */}
      {gpsNow ? (
        <p className="mt-1 text-sm text-gray-700" role="status">
          <span className="mourning-keep inline-block mr-1.5 align-middle w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
          {gpsResting(gpsNow.at) && '最後位置：'}{gpsNow.near ? `在 ${gpsNow.near} 附近` : `前往 ${gpsNow.road!.to} 途中`}
          <span className="text-gray-500">・{hmTaipei(gpsNow.at)}{gpsResting(gpsNow.at) ? '' : ' 的位置'}</span>
        </p>
      ) : liveNow && (
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-gray-700" role="status">
          <span className="mourning-keep w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
          {liveNow.end ? '今日行程已圓滿' : `已抵達 ${liveNow.stop}`}
          <span className="text-gray-400">・{hmTaipei(liveNow.at)}</span>
        </p>
      )}
    </div>
  );

  /** 地圖上看到淨灘那一站（點了藍色圖釘，或選了那一天）時，日期列下面出現這一場的報名鈕；那一場截止就不出現 */
  const cleanupHere = cleanupSessions.find(c => cleanupRecruiting(c.key)
    && (openPin !== null ? pins[openPin].stops.includes(c.stop) : day !== null && days[day].stops.some(x => x.name === c.stop)));

  return (
    // 導覽列 h-20 是固定的，地圖佔它以下的整個畫面；svh：手機網址列收合時高度不會跳
    <div className="mt-20 h-[calc(100svh-5rem)] flex overflow-hidden" style={{ background: SEA }}>
      <style>{CSS}</style>
      {/* 桌機：左側面板（Google 地圖的排法）：上面標題與按鈕固定，下面全部行程自己捲 */}
      {wide && panelOpen && (
        <aside className="w-[380px] lg:w-[408px] shrink-0 border-r border-temple-gold/30 bg-temple-bg flex flex-col shadow-[4px_0_16px_rgba(60,35,10,.08)] z-20">
          <div className="shrink-0 p-5 pb-4 space-y-3 border-b border-temple-gold/20">
            {summary}
          </div>
          <div data-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4">
            {/* 點開的圖釘放最上面；選到的那天在清單裡有底色 */}
            {pop && current}
            {dayList}
          </div>
        </aside>
      )}
      {/* 地圖 */}
      <div
        ref={boxRef}
        className="relative flex-1 overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onPointerUpCapture={onPointerUpCapture} onClickCapture={onClickCapture}
        // overflow-hidden 的盒子仍會被瀏覽器捲動（面板展開、焦點移動時），整個地圖和面板被往上推：一捲就歸零
        onScroll={ev => { const el = ev.currentTarget; if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: MAP_W, height: MAP_H,
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`,
            transition: animate ? 'transform 450ms cubic-bezier(.2,.7,.2,1)' : undefined,
          }}
        >
          <img
            src="/island-tour/route-map-1400.webp"
            width={MAP_W} height={MAP_H}
            alt="2027 台北和聖壇承心環島路線圖：台北出發順時針，經宜蘭、花蓮、台東繞過南端，沿西部北上回台北"
            className="mourning-keep w-full h-full pointer-events-none"
            draggable={false}
            fetchPriority="high"
          />
          {/* 標記位置被推開時（擠在一起），畫細線連回宮廟真實位置 */}
          <svg className="absolute left-0 top-0 pointer-events-none" width={MAP_W} height={MAP_H} aria-hidden="true">
            {pins.map((p, pi) => facesOf(pi).length > 0 && Math.hypot(p.x - p.gx, p.y - p.gy) > 25 && (
              <g key={pi}>
                <line x1={p.x} y1={p.y} x2={p.gx} y2={p.gy} stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 9" />
                <circle cx={p.gx} cy={p.gy} r="7" fill={pinKind(pi) === 'cleanup' ? PIN_BLUE : PIN_RED} stroke="#fff" strokeWidth="3" />
              </g>
            ))}
          </svg>
          {pins.map((p, pi) => {
            const kind = pinKind(pi);
            const isCur = curPins.has(pi);
            const isOpen = openPin === pi;
            const past = day !== null && !isCur && pinMinDay(pi) < day;
            const future = day !== null && !isCur && !past;
            const ds = daysOf.get(p.stops[0]);
            const isHome = kind === 'home', isStatue = kind === 'landmark';
            /** 原圖像素 → 這個按鈕裡的座標（按鈕整個縮放了 k / view.s） */
            const u = view.s / k;
            const color = kind === 'cleanup' ? PIN_BLUE : isHome ? PIN_GOLD : PIN_RED;
            // 和聖壇媽祖站在這根釘上時：她在圖釘前面、地名放在她頭上，不要蓋到臉
            const onHost = isHome && atHome;
            const faces = facesOf(pi);
            const an = anchorOf(pi), sh = shift.get(`p${pi}`);
            const px = an.x + (sh?.dx ?? 0), py = an.y + (sh?.dy ?? 0);
            return (
              <button
                key={pi}
                type="button"
                aria-label={`${p.stops.join('、')}${isHome ? '（起點與終點）' : ''}${ds ? '，' + ds.map(dayLabel).join('、') : ''}`}
                aria-pressed={isOpen}
                onClick={() => { setJumped(null); selectPin(isOpen ? null : pi); }}
                onPointerEnter={ev => { if (ev.pointerType === 'mouse') setHoverPin(pi); }}
                onPointerLeave={() => setHoverPin(h => (h === pi ? null : h))}
                onFocus={() => setHoverPin(pi)}
                onBlur={() => setHoverPin(h => (h === pi ? null : h))}
                className={`absolute flex items-end justify-center focus:outline-none group before:content-[''] before:absolute before:-inset-x-2.5 before:-inset-y-2 ${isStatue ? 'pointer-events-none' : ''}`}
                // 腳底對到座標；標記跟著地圖移動，但大小不跟著縮放：反向縮回去（再乘上 k），手指一直點得到
                style={{
                  left: px, top: py,
                  transformOrigin: '50% 100%',
                  transform: `translate(-50%, -100%) scale(${k / view.s})`,
                  transition: animate ? 'transform 450ms cubic-bezier(.2,.7,.2,1)' : undefined,
                  // 紅藍黃圖釘一律在神明下面（2026-12-19 廟方：「怎麼會神明顯示在紅色圖釘後面」）：
                  // 圖釘 10–211（和聖壇金釘在家時 299）、神明 300、走路的和聖壇媽祖 350。站名泡泡另外一層，不要為了它把整根釘抬上來
                  zIndex: faces.length ? 300 : onHost ? 299 : isCur || isOpen ? 211 : 10 + Math.round(p.y / 10),
                }}
              >
                {/* 腳下原本有一條同色的短橫線（小影子），2026-12-13 廟方：「紅黃藍圖釘下面的線都是重複的視覺干擾」→ 移除。
                    只留當天那圈擴散動畫 */}
                {/* 當天的標記：原本腳下一圈圈擴散的光圈（廟方 2026-12-13：「很奇怪」）改成整個標記外圍一層柔和的白光 */}
                <span className={`relative flex items-end ${(isCur || isOpen) && visiting === null ? 'tour-hop' : visiting !== null && isCur ? '' : 'tour-drop'}`}
                  style={{ animationDelay: isCur || isOpen ? undefined : `${(pi % 12) * 70 + 200}ms`,
                    filter: isCur ? 'drop-shadow(0 0 6px rgba(255,255,255,.95)) drop-shadow(0 0 12px rgba(255,236,170,.8))' : undefined }}>
                  {faces.length > 0 ? faces.map((f, fi) => {
                    const here = visiting !== null && fileStop(f) === visiting;
                    /**
                     * 不要排排站（2026-12-13 廟方：「桌機的神明排排站，有沒有更活潑的方式」）：
                     * 一組裡每尊稍微歪一點、高低錯開、彼此疊一點點，像擠在一起拍照；只有一尊時也微微歪。
                     * 角度與高低依「第幾尊＋第幾根圖釘」輪替（固定，不隨機），重畫才不會跳。
                     * transform 放在 img 上：外層 span 的 tour-hop 動畫也用 transform，同一層會互相蓋掉。
                     */
                    const n = faces.length;
                    const rot = n === 1 ? TILT1[pi % TILT1.length] : TILTS[(fi + pi) % TILTS.length];
                    const lift = n === 1 ? 0 : LIFTS[(fi + pi) % LIFTS.length];
                    return (
                      <span key={f} className={`relative block ${here ? 'tour-hop' : ''}`}
                        style={{ marginLeft: fi === 0 ? 1 : -hOf(f) * OVERLAP, zIndex: FRONT.has(f) ? 3 : n > 2 && fi === Math.floor(n / 2) ? 2 : 1 }}>
                        <img src={deityUrl(f)} alt="" draggable={false} onLoad={noteAspect(f)}
                          style={{ height: hOf(f), width: 'auto', filter: STICKER, transform: `translateY(${-lift}px) rotate(${rot}deg)${FLIP.has(f) ? ' scaleX(-1)' : ''}`, transformOrigin: '50% 100%' }}
                          className="mourning-keep block max-w-none" />
                      </span>
                    );
                  }) : <>
                    {/* 雕像那站圖釘只留位置、不顯示（廟名小標的位置靠它算） */}
                    <span className={isStatue ? 'opacity-0' : undefined}><PinIcon color={color} ring={isCur || isOpen} big={isHome} /></span>
                  </>}
                </span>
                {/* 「像家的媽祖廟」常駐小旗已移除（2026-12-14 廟方：重複、被擋、資訊過多） */}
                {isStatue && <span className="absolute pointer-events-auto cursor-pointer" style={{ width: (STATUE.x1 - STATUE.x0) * u, height: (STATUE.y1 - STATUE.y0) * u, left: `calc(50% + ${(STATUE.x0 - p.gx) * u}px)`, bottom: (p.gy - STATUE.y1) * u }} />}
              </button>
            );
          })}
          {/* 走到過的地名：**自己一層、疊在所有神明上面**（2026-12-19 廟方：「還是有地點名稱被遮住」）。
              原本包在圖釘按鈕裡，媽祖（zIndex 350）走路經過時會踩在地名上 */}
          {pins.map((_, pi) => {
            // 沒有走到過的廟名時，滑鼠指到／點開也顯示站名（同一種格式；已經有廟名的不重複）
            const reachedLab = labelOf(pi);
            const lab = reachedLab ?? ((hoverPin === pi || openPin === pi) && pinKind(pi) !== 'landmark' ? pins[pi].stops.join('、') : null);
            if (!lab) return null;
            const n = facesOf(pi).length, onHost = pi === homePi && atHome;
            const a = anchorOf(pi), sh = n ? shift.get(`p${pi}`) : undefined, ls = n || onHost ? undefined : shift.get(`l${pi}`);
            // 離定位點多高：神明頭頂、和聖壇媽祖頭頂，或圖釘頂端（大 48、小 38）
            const up = n ? Math.max(...facesOf(pi).map(hOf)) + LABEL_GAP : onHost ? TRAVEL_H + 12 : (pi === homePi ? 48 : 38) + 4;
            return (
              <div key={pi} className="absolute w-0 h-0 pointer-events-none"
                style={{ left: a.x + (sh?.dx ?? ls?.dx ?? 0), top: a.y + (sh?.dy ?? ls?.dy ?? 0), zIndex: reachedLab ? 380 : 400, transformOrigin: '0 0', transform: `scale(${k / view.s})`,
                  transition: animate ? 'transform 450ms cubic-bezier(.2,.7,.2,1)' : undefined }}>
                <span style={{ bottom: up }} className="mourning-keep absolute left-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-temple-red text-white text-[11px] font-bold px-2 py-0.5 shadow ring-2 ring-white">{lab}</span>
              </div>
            );
          })}
          {/* 合照：像拍立得掛在那站神明腳下，媽祖走到那站才出現；點了看大張。圖釘本身是 button，不能包在裡面 */}
          {pins.map((_, pi) => {
            const ps = photosOf(pi).filter(p => !curPins.has(pi) || walk === null || reached.has(p.stop) || openPin === pi);
            if (!ps.length) return null;
            const a = anchorOf(pi), sh = shift.get(`p${pi}`);
            const up = pi === homePi;
            return (
              <div key={pi} className="absolute flex justify-center"
                style={{
                  left: a.x + (sh?.dx ?? 0), top: a.y + (sh?.dy ?? 0), zIndex: 360, transformOrigin: up ? '50% 100%' : '50% 0',
                  transform: up ? `translate(-50%, -100%) scale(${k / view.s}) translateY(${-HOME_PHOTO_UP}px)` : `translate(-50%, 0) scale(${k / view.s})`,
                  transition: animate ? 'transform 450ms cubic-bezier(.2,.7,.2,1)' : undefined,
                }}>
                {ps.map((p, n) => (
                  <button key={p.path} type="button" onClick={() => { setPlaying(false); holdWas.current = hold; setHold(true); setBigPhoto(p.path); }} aria-label={`看${p.stop}的合照`}
                    className="shrink-0 pt-1 px-[3px] focus:outline-none group min-h-[44px]">
                    <img src={tourPhotoUrl(p.path)} alt="" draggable={false}
                      className="mourning-keep tour-drop block object-cover bg-white border-[3px] border-b-[7px] border-white rounded-[2px] shadow-[0_2px_6px_rgba(0,40,30,.45)] group-focus-visible:ring-2 group-focus-visible:ring-temple-red"
                      style={{ width: PHOTO_W - 6, height: PHOTO_H - 4, maxWidth: 'none', rotate: `${[-3, 2, -2][n % 3]}deg` }} />
                  </button>
                ))}
              </div>
            );
          })}
          {/* 和聖壇的神明跟著環島走：沒選日期時在和聖壇，選了哪天就走到那天最後一站（當晚所在）的旁邊（播放時一站一站移動） */}
          {(() => {
            const a = roadAt ?? anchorOf(travelPi), sh = shift.get('travel');
            // 出門時貼在當站那組右邊（travelOff）；在家時 0＝站在和聖壇定位點上、小旗在她頭上
            const off = travelOff;
            const move = 'left 1.1s cubic-bezier(.45,.05,.3,1), top 1.1s cubic-bezier(.45,.05,.3,1)';
            return (
              <div aria-hidden="true" className="absolute pointer-events-none"
                style={{
                  left: a.x + (sh?.dx ?? 0), top: a.y + (sh?.dy ?? 0), zIndex: 350,
                  transformOrigin: '50% 100%',
                  transform: `translate(-50%, -100%) scale(${k / view.s}) translateX(${off}px)`,
                  transition: animate ? `${move}, transform 450ms cubic-bezier(.2,.7,.2,1)` : move,
                }}>
                <img src={deityUrl(deityFiles[HOME][0])} alt="" draggable={false} onLoad={noteAspect(deityFiles[HOME][0])}
                  className={`mourning-keep relative block max-w-none ${day !== null || homeOpen ? 'tour-hop' : ''}`} style={{ height: TRAVEL_H, width: 'auto', filter: HOME_STICKER }} />
              </div>
            );
          })()}
        </div>

        {/* 日期列：橫向滑動，像 Google 地圖上方的類別按鈕；選了就移到那天 */}
        <div
          ref={chipsRef}
          className="absolute left-0 right-0 top-3 z-10 flex gap-2 overflow-x-auto px-3 pb-2 touch-pan-x cursor-auto select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onPointerDown={onChipDown} onPointerMove={onChipMove} onPointerUp={onChipUp} onPointerCancel={onChipUp}
          role="group" aria-label="選日期"
        >
          <button type="button" data-day="all" onClick={() => showDay(null)} aria-pressed={day === null}
            className={`shrink-0 rounded-full px-4 h-10 text-sm font-bold shadow-md ring-1 ring-black/5 ${day === null ? 'mourning-keep bg-temple-red text-white' : 'bg-white text-temple-dark'}`}>全部</button>
          {days.map((d, di) => {
            const f = fmt(d.date);
            const sel = day === di;
            return (
              <button key={d.date} type="button" data-day={di} onClick={() => showDay(di)} aria-pressed={sel} aria-label={dayLabel(di)}
                className={`shrink-0 rounded-full px-3.5 h-10 text-sm font-bold shadow-md ring-1 ring-black/5 whitespace-nowrap ${sel ? 'mourning-keep bg-temple-red text-white' : 'bg-white text-temple-dark'}`}>
                {di === today && <span className={`mourning-keep inline-block w-2 h-2 rounded-full mr-1 align-middle ${sel ? 'bg-white' : 'bg-temple-red'}`} aria-hidden="true" />}
                {f.m}/{f.d}
              </button>
            );
          })}
        </div>

        {cleanupHere && (
          <a href="/beach-cleanup" onClick={e => { e.preventDefault(); onCleanup(); }} onPointerDown={e => e.stopPropagation()}
            className="absolute z-20 top-16 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sky-700 text-white font-bold text-[15px] pl-5 pr-4 min-h-[44px] shadow-lg ring-2 ring-white hover:bg-sky-800">
            報名 {cleanupDay(cleanupHere.date)}{cleanupHere.short}淨灘<ChevronRight className="w-4 h-4" aria-hidden="true" />
          </a>
        )}

        {/* 桌機：日期列兩端的箭頭，還有沒看到的日期才出現（手機用手指滑就好） */}
        {wide && ([[-1, chipEdge.l], [1, chipEdge.r]] as const).map(([dir, show]) => show && (
          <button key={dir} type="button" onClick={() => chipPage(dir)} onPointerDown={ev => ev.stopPropagation()}
            aria-label={dir < 0 ? '前面的日期' : '後面的日期'}
            className={`absolute top-3 z-20 w-9 h-9 rounded-full bg-white text-temple-dark shadow-md ring-1 ring-black/10 flex items-center justify-center hover:bg-temple-gold/10 ${dir < 0 ? 'left-2' : 'right-2'}`}>
            {dir < 0 ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </button>
        ))}

        {/* 縮放鈕：在地圖右下角（2026-12-13 廟方：放右上會擋到日期列）。手機放在底部面板正上方 */}
        {wide && <div className="absolute right-4 bottom-4 z-10">{mapCtl}</div>}
        {finale && (
          <>
            <Fireworks />
            <div role="status" className="fw-card mourning-keep absolute left-1/2 top-[38%] z-30 pointer-events-none flex flex-col items-center rounded-2xl bg-white/95 px-6 pt-3 pb-4 shadow-2xl ring-2 ring-temple-gold/60">
              <img src={deityUrl(deityFiles[HOME][0])} alt="" className="h-16 w-auto -mt-10 tour-hop" style={{ filter: HOME_STICKER }} />
              <span className="mt-1 text-2xl font-bold font-serif text-temple-red tracking-widest">環島圓滿</span>
              <span className="mt-1 text-sm text-temple-dark whitespace-nowrap">{days.length} 天・{templeCount} 間宮廟</span>
              <span className="text-sm text-temple-dark whitespace-nowrap">平安回到和聖壇</span>
            </div>
          </>
        )}
        {wide && (
          <button type="button" onClick={togglePanel} onPointerDown={ev => ev.stopPropagation()}
            aria-label={panelOpen ? '收起側邊面板' : '展開側邊面板'} aria-expanded={panelOpen}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-6 h-12 rounded-r-lg bg-white shadow-md border border-l-0 border-temple-gold/30 flex items-center justify-center text-temple-dark hover:bg-temple-gold/10">
            {panelOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        )}

        {/* 手機：底部面板 */}
        {!wide && (
          <div
            ref={sheetRef}
            className={`absolute inset-x-0 bottom-0 z-10 rounded-t-2xl bg-white shadow-[0_-8px_30px_rgba(60,35,10,.18)] border-t border-temple-gold/30 flex flex-col touch-auto cursor-auto ${sheetOpen ? 'h-[78%]' : ''}`}
            onPointerDown={ev => ev.stopPropagation()}
          >
            {/* 面板拉高時按鈕會被擠到日期列附近，Google 地圖也是展開就收起地圖按鈕 */}
            {!sheetOpen && <div className="absolute right-3 bottom-full mb-3">{mapCtl}</div>}
            {/* 上緣固定：拖拉條＋標題＋按鈕；可以上下滑開合，清單在下面自己捲 */}
            <div className="shrink-0 px-4 pb-3 border-b border-temple-gold/15 touch-none" onPointerDown={onSheetDown} onPointerUp={onSheetUp}>
              <button type="button" onClick={() => { if (!sheetDrag.current?.moved) setSheetOpen(o => !o); sheetDrag.current = null; }}
                aria-label={sheetOpen ? '收起' : '展開全部行程'} className="w-full pt-2 pb-2 flex justify-center">
                <span className="w-10 h-1 rounded-full bg-gray-300" aria-hidden="true" />
              </button>
              <div className="flex items-start justify-between gap-2">
                {summary}
                {/* 同一個位置：收合時「查看行程」、展開時「回到地圖」（2026-12-27 廟方：原本收合時下面另有一行
                    「往上滑，看每日行程」，移到跟「回到地圖」同位置，少一行地圖更大、兩顆也對得上）。
                    「回到地圖」是 2026-12-13 廟方要的：看完行程要收折看地圖，在手機上找不到回去的地方 */}
                <button type="button" onClick={() => setSheetOpen(o => !o)}
                  className="mourning-keep shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-temple-red text-white text-sm font-bold shadow">
                  {sheetOpen
                    ? <><MapIcon className="w-4 h-4" aria-hidden="true" />回到地圖</>
                    : <><CalendarDays className="w-4 h-4" aria-hidden="true" />查看行程</>}
                </button>
              </div>
            </div>
            {/* 收合時清單不畫；點開的圖釘照樣顯示（點了神明要看得到站名與日期） */}
            {(sheetOpen || pop) && (
            <div data-scroll className={`${sheetOpen ? 'flex-1 min-h-0' : 'max-h-[30svh]'} overflow-y-auto overscroll-contain px-4 pt-3 pb-4 space-y-3`}>
              {/* 點開的圖釘放最上面；下面就是全部行程，選的那天有底色、自動捲到那天（不另外再列一次當天） */}
              {pop && current}
              {sheetOpen && dayList}
            </div>
            )}
          </div>
        )}
      </div>
      {bigAt >= 0 && <PhotoBox photos={photos} at={bigAt} onGo={i => setBigPhoto(photos[i].path)} onClose={() => { setBigPhoto(null); setHold(holdWas.current); }} />}
    </div>
  );
};

export default IslandTourPage;
