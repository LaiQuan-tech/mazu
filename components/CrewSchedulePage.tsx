/**
 * 幹部行程 /crew（2026-12-26 廟方：「讓幹部只要簡單輸入（四位數密碼）就可以快速查看行程，最好打開時直接顯示當天的行程」）。
 *
 * - 行程有信徒家、民宿、幹部住處，**不放 repo、不放前端**：存在 crew_schedules，
 *   輸入密碼後由 RPC get_crew_schedule 回傳（crew_schedule_2026_12.sql）。行程有改就給廟方 SQL 更新那一列。
 * - 密碼對過一次就記在這支手機，下次打開直接看；右上「登出」清掉。
 * - 打開時跳到今天；還沒出發看第一天、結束了看最後一天。
 * - 不掛網站導覽、不給搜尋引擎收錄（meta＋vercel.json 的 X-Robots-Tag）。
 * - 手機：日期一排左右滑、可以左右滑行程換天；桌機：左邊日期清單、右邊當天行程。
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Map as MapIcon, MapPin, Route } from 'lucide-react';
import { supabase } from '../services/supabase';
import storyList from '../content/temple-stories.json';

/**
 * 46 間宮廟的沿革小故事（2026-12-26 廟方：「可以再加上當天 47 家宮廟的歷史資料、故事嗎」）。
 * 都是公開資料，放 repo 沒關係；每則附查證來源。行程上的寫法跟正式名稱常常不一樣
 * （「華榮慈惠堂」／「花蓮吉安華榮慈惠堂」），所以兩邊互相包含就算同一間，對不上的寫在 aliases。
 */
type Story = {
  name: string; aliases?: string[]; deity?: string; also?: string; founded?: string;
  story?: string; legends?: string[]; highlights?: string[]; sources?: string[];
  /** 相關新聞（2026-12-26 廟方：「新聞也上」），新的在前 */
  news?: { title: string; date?: string; source?: string; url: string }[];
  /** 建醮、出巡、遶境、進香等大型公共祭典（2026-12-27 廟方要求）。
   *  沒 year＝每年／固定週期；有 year＝前後十年內辦過或已排定的那一次（projected＝依週期推算或已公告的未來場次） */
  festivals?: { name: string; when?: string; note?: string; year?: number; projected?: boolean }[];
};

/** 字級：跟手機＝iOS 用系統「文字大小」(-apple-system-body)，Android 瀏覽器本來就跟系統字級 */
type Fs = 'auto' | 'l' | 'xl';
const FS_KEY = 'crew-fs';
const FS_LABEL: Record<Fs, string> = { auto: '跟手機', l: '大', xl: '特大' };
const FS_CSS = `.crew-fs-auto{font-size:16px}
@supports (font: -apple-system-body){.crew-fs-auto{font:-apple-system-body;font-family:inherit;line-height:inherit}}
.crew-fs-l{font-size:19px}.crew-fs-xl{font-size:22px}`;
/** 有主祀或有故事的才收；只查到主祀的宮廟顯示神明、不給「故事」按鈕 */
const STORIES = (storyList as Story[]).filter(x => x.story || x.deity);
const findStory = (place: string): Story | undefined => {
  const p = place.replace(/（.*?）|\(.*?\)/g, '').trim();
  return STORIES.find(x => [x.name, ...(x.aliases ?? [])].some(n => p.includes(n) || (p.length >= 4 && n.includes(p))));
};

/** map／route：Google 地圖連結，依總行程表（試算表）的「網址」欄。含私人住處，所以只放在要密碼的資料庫，不進 repo */
type Row = { time: string; place: string; hi?: boolean; map?: string };
type Day = { date: string; rows: Row[]; route?: string };
const isMap = (u?: string) => !!u && /^https:\/\/(www\.)?(google\.com\/maps|maps\.app\.goo\.gl)\//.test(u);
type Schedule = { title?: string; note?: string; days: Day[] };

const KEY = 'tour2027';
const SAVED = 'crew-code';
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const NAVY = '#1B3350';
const ORANGE = '#B5481F';

const todayTaipei = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const wk = (d: string) => WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()];
/** 週末集合／出發／返家那幾天（行程表上整天標橘色） */
const isHi = (d: Day) => d.rows.some(r => r.hi);

const load = async (code: string): Promise<Schedule | null> => {
  const { data, error } = await supabase.rpc('get_crew_schedule', { p_key: KEY, p_code: code });
  if (error) throw error;
  return (data as Schedule | null) ?? null;
};

const CrewSchedulePage: React.FC = () => {
  const [code, setCode] = useState('');
  const [data, setData] = useState<Schedule | null>(null);
  const [status, setStatus] = useState<'ask' | 'loading' | 'bad' | 'err' | 'ok'>(() => (localStorage.getItem(SAVED) ? 'loading' : 'ask'));
  const [sel, setSel] = useState(0);
  const today = todayTaipei();

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots'; meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.title = '幹部行程｜和聖壇';
    const saved = localStorage.getItem(SAVED);
    if (saved) open(saved, true);
    return () => { meta.remove(); };
  }, []);

  const open = (c: string, silent = false) => {
    setStatus('loading');
    load(c).then(s => {
      if (!s?.days?.length) {
        localStorage.removeItem(SAVED);
        setCode(''); setStatus(silent ? 'ask' : 'bad');
        return;
      }
      localStorage.setItem(SAVED, c);
      const i = s.days.findIndex(d => d.date === today);
      setSel(i >= 0 ? i : today < s.days[0].date ? 0 : s.days.length - 1);
      setData(s); setStatus('ok');
    }).catch(() => setStatus('err'));
  };

  const type = (v: string) => {
    const c = v.replace(/\D/g, '').slice(0, 4);
    setCode(c);
    if (status === 'bad' || status === 'err') setStatus('ask');
    if (c.length === 4) open(c);
  };

  if (status !== 'ok' || !data) {
    return (
      <main className="min-h-[100dvh] grid place-items-center px-6 py-12" style={{ background: NAVY }}>
        <div className="w-full max-w-xs text-center text-white">
          <img src="/logo.png" alt="" className="mx-auto w-14 h-14 rounded-full bg-white/95 p-1 mb-5" onError={e => { e.currentTarget.style.display = 'none'; }} />
          <p className="text-sm tracking-widest text-white/70">和聖壇｜承心環島</p>
          <h1 className="mt-1 font-serif text-2xl font-bold">幹部行程</h1>
          {status === 'loading'
            ? <p className="mt-10 text-white/80">讀取中…</p>
            : (
              <form className="mt-8" onSubmit={e => { e.preventDefault(); if (code.length === 4) open(code); }}>
                <label htmlFor="crew-code" className="block text-sm text-white/80 mb-3">請輸入四位數密碼</label>
                <input id="crew-code" value={code} onChange={e => type(e.target.value)} autoFocus
                  inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={4} aria-invalid={status === 'bad'}
                  className="w-full rounded-xl bg-white text-[#1B3350] text-center text-3xl font-bold tracking-[0.6em] pl-[0.6em] py-3 outline-none focus:ring-4 focus:ring-[#7FC4B8]" />
                <p role="alert" className="mt-3 min-h-[1.5rem] text-[#FFB59A]">
                  {status === 'bad' ? '密碼不對，請再試一次' : status === 'err' ? '連不上網路，請稍後再試' : ''}
                </p>
              </form>
            )}
        </div>
      </main>
    );
  }

  return <Schedule data={data} sel={sel} setSel={setSel} today={today}
    onLogout={() => { localStorage.removeItem(SAVED); setData(null); setCode(''); setStatus('ask'); }} />;
};

const Schedule: React.FC<{ data: Schedule; sel: number; setSel: (i: number) => void; today: string; onLogout: () => void }> = ({ data, sel, setSel, today, onLogout }) => {
  const days = data.days;
  const day = days[sel];
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  /** 展開哪一則宮廟故事（日期-第幾列），一次一則 */
  const [open, setOpen] = useState('');
  /**
   * 點「故事」時，點的那一列留在畫面上原本的位置（2027-01-02 廟方：「故事點開，沒有在定位點」）：
   * 一次只開一則，上面已開的故事收起來時整頁變短，點的那間會被捲到畫面外（實測 1/11 點北港朝天宮跑到畫面上方 1400px 外）。
   * 點之前記下那一列離畫面頂端多遠，畫好後把整頁捲回同一個距離。
   */
  const keep = useRef<{ el: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    const a = keep.current;
    keep.current = null;
    if (!a || !a.el.isConnected) return;
    const d = a.el.getBoundingClientRect().top - a.top;
    if (Math.abs(d) > 1) window.scrollBy(0, d);
  }, [open]);
  const [fs, setFs] = useState<Fs>(() => { const v = localStorage.getItem(FS_KEY); return v === 'l' || v === 'xl' ? v : 'auto'; });
  const pickFs = (v: Fs) => { setFs(v); v === 'auto' ? localStorage.removeItem(FS_KEY) : localStorage.setItem(FS_KEY, v); };
  const go = (i: number) => { if (i >= 0 && i < days.length) setSel(i); };

  // 選到的日期捲到那排／那欄的中間。不用 scrollIntoView：它連整頁一起捲，桌機會把標題捲出畫面
  useEffect(() => {
    const box = strip.current, el = box?.querySelector<HTMLElement>(`[data-i="${sel}"]`);
    if (!box || !el) return;
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
    else box.scrollTo({ top: el.offsetTop - (box.clientHeight - el.offsetHeight) / 2, behavior: 'smooth' });
  }, [sel]);

  const status = useMemo(() => (today < days[0].date ? `再 ${Math.round((Date.parse(days[0].date) - Date.parse(today)) / 864e5)} 天出發`
    : today > days[days.length - 1].date ? '行程已結束' : ''), [today, days]);

  return (
    <div className="min-h-[100dvh] bg-[#F4F1EA] text-[#22303F] pb-20">
      <header className="text-white" style={{ background: NAVY }}>
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 sm:py-5 flex items-center gap-3">
          <div className="border-l-4 border-[#7FC4B8] pl-3 min-w-0">
            <p className="text-xs sm:text-sm text-white/70">和聖壇 / 2027{status && <span className="ml-2 text-[#FFC9A8]">{status}</span>}</p>
            <h1 className="font-serif text-xl sm:text-2xl font-bold truncate">{data.title ?? '承心環島｜人員行程總表'}</h1>
          </div>
          <button type="button" onClick={onLogout} className="ml-auto shrink-0 text-sm text-white/75 hover:text-white px-3 py-2 rounded-lg hover:bg-white/10">登出</button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl md:grid md:grid-cols-[13rem_1fr] md:gap-6 md:px-6 md:py-6">
        {/* 日期：手機一排左右滑（黏在上面），桌機左欄清單 */}
        <nav aria-label="選日期" className="sticky top-0 z-10 bg-[#F4F1EA]/95 backdrop-blur border-b border-[#E2DCCD] md:border-0 md:bg-transparent md:self-start md:top-6">
          <div ref={strip} className="relative flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto md:max-h-[calc(100dvh-3rem)] px-4 py-3 md:p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {days.map((d, i) => {
              const on = i === sel, hi = isHi(d), now = d.date === today;
              return (
                <button key={d.date} type="button" data-i={i} onClick={() => go(i)} aria-current={on ? 'date' : undefined}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left md:flex md:items-center md:gap-2 transition-colors border
                    ${on ? 'text-white border-transparent' : 'bg-white border-[#E2DCCD] hover:border-[#B9AE95]'}`}
                  style={on ? { background: hi ? ORANGE : NAVY } : undefined}>
                  <span className="block md:inline font-bold tabular-nums leading-tight">{md(d.date)}</span>
                  <span className={`block md:inline text-xs leading-tight ${on ? 'text-white/85' : hi ? 'text-[#B5481F] font-bold' : 'text-[#6B7480]'}`}>
                    （{wk(d.date)}）{now && <b className="md:ml-1">今天</b>}
                  </span>
                  <span className={`hidden md:inline ml-auto text-xs ${on ? 'text-white/80' : 'text-[#8A919A]'}`}>第 {i + 1} 天</span>
                </button>
              );
            })}
          </div>
        </nav>

        <main className="px-4 py-5 md:p-0"
          onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={e => {
            const t = touch.current; touch.current = null;
            if (!t) return;
            const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(sel + (dx < 0 ? 1 : -1));
          }}>
          <style>{FS_CSS}</style>
          <div className="mb-3 flex items-center justify-end gap-2 text-sm text-[#5B6672]" role="group" aria-label="字級">
            <span>字級</span>
            <span className="inline-flex rounded-full bg-white p-0.5 shadow-[0_1px_4px_rgba(27,51,80,.1)]">
              {(Object.keys(FS_LABEL) as Fs[]).map(v => (
                <button key={v} type="button" onClick={() => pickFs(v)} aria-pressed={fs === v}
                  className={`px-3 py-1.5 rounded-full leading-none transition-colors ${fs === v ? 'bg-[#1B3350] text-white' : 'hover:bg-[#EEF1F4]'}`}>
                  {FS_LABEL[v]}
                </button>
              ))}
            </span>
          </div>
          <section className={`crew-fs-${fs} rounded-2xl bg-white shadow-[0_2px_10px_rgba(27,51,80,.08)] overflow-hidden`} aria-live="polite">
            <div className="flex items-center gap-2 px-4 sm:px-6 py-3 sm:py-4 text-white" style={{ background: isHi(day) ? ORANGE : '#DCE9EA' }}>
              <button type="button" onClick={() => go(sel - 1)} disabled={sel === 0} aria-label="前一天"
                className={`p-2 -ml-2 rounded-full disabled:opacity-30 ${isHi(day) ? 'hover:bg-white/15' : 'text-[#1B3350] hover:bg-black/5'}`}>
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className={`flex-1 min-w-0 flex flex-wrap items-baseline gap-x-3 ${isHi(day) ? '' : 'text-[#1B3350]'}`}>
                <span className="text-2xl sm:text-3xl font-bold tabular-nums">{md(day.date)}（{wk(day.date)}）</span>
                <span className="text-sm opacity-80">第 {sel + 1} 天{day.date === today && '・今天'}</span>
                {isMap(day.route) && (
                  <a href={day.route} target="_blank" rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 text-sm rounded-full px-2.5 py-1 leading-none whitespace-nowrap ${isHi(day) ? 'bg-white/20 hover:bg-white/30' : 'bg-white/70 text-[#1F5E8C] hover:bg-white'}`}>
                    <Route className="w-4 h-4" />整天路線
                  </a>
                )}
              </h2>
              <button type="button" onClick={() => go(sel + 1)} disabled={sel === days.length - 1} aria-label="後一天"
                className={`p-2 -mr-2 rounded-full disabled:opacity-30 ${isHi(day) ? 'hover:bg-white/15' : 'text-[#1B3350] hover:bg-black/5'}`}>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <ol className="divide-y divide-[#EEE9DE]">
              {day.rows.map((r, k) => {
                const edge = k === 0 || k === day.rows.length - 1;
                const st = findStory(r.place), id = `${day.date}-${k}`, on = open === id;
                return (
                  <li key={k} className={`grid grid-cols-[minmax(6.5em,38%)_1fr] sm:grid-cols-[12em_1fr] gap-x-3 sm:gap-x-6 px-4 sm:px-6 py-3 sm:py-3.5
                    ${r.hi ? 'bg-[#FDF0E6] border-l-4 border-[#B5481F] pl-3 sm:pl-5' : ''}`}>
                    <span className={`tabular-nums text-[0.94em] leading-snug ${r.hi ? 'text-[#B5481F] font-bold' : edge ? 'font-bold' : 'text-[#4A5563]'}`}>
                      {r.time.split(' / ').map((t, j) => <span key={j} className="block">{t}</span>)}
                    </span>
                    <span className="min-w-0">
                      {/* 主神與「故事」接在宮名後面（2026-12-26 廟方：「可以放在宮名後面嗎」），宮名長就自動換行 */}
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`text-[1.0625em] sm:text-[1.125em] leading-snug ${r.hi ? 'text-[#B5481F] font-bold' : edge ? 'font-bold' : ''}`}>{r.place}</span>
                        {isMap(r.map) && (
                          <a href={r.map} target="_blank" rel="noopener noreferrer" aria-label={`${r.place} Google 地圖`}
                            className="inline-flex items-center gap-0.5 rounded-full border border-[#C9D3DE] text-[#1F5E8C] text-[0.78em] px-2 py-0.5 leading-tight whitespace-nowrap hover:bg-[#EEF4FA]">
                            <MapPin className="w-[1.1em] h-[1.1em]" />地圖
                          </a>
                        )}
                        {st?.deity && <span className="rounded-full bg-[#F3E9D2] text-[#7A5A1E] text-[0.78em] px-2 py-0.5 leading-tight whitespace-nowrap">{st.deity}</span>}
                        {(st?.story || !!st?.news?.length || !!st?.festivals?.length) && (
                          <button type="button" onClick={e => { const li = e.currentTarget.closest('li'); if (li) keep.current = { el: li, top: li.getBoundingClientRect().top }; setOpen(o => (o === id ? '' : id)); }} aria-expanded={on}
                            className={`inline-flex items-center gap-0.5 rounded-full border text-[0.78em] px-2 py-0.5 leading-tight whitespace-nowrap transition-colors
                              ${on ? 'bg-[#2F6F68] border-[#2F6F68] text-white' : 'border-[#9CC5BF] text-[#2F6F68] hover:bg-[#EAF4F2]'}`}>
                            故事<ChevronDown className={`w-[1.1em] h-[1.1em] transition-transform ${on ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                      </span>
                    </span>
                    {on && (st?.story || !!st?.news?.length || !!st?.festivals?.length) && (
                      // 手機佔滿整列好讀；桌機對齊地點那一欄
                      <div className="col-span-2 sm:col-span-1 sm:col-start-2 mt-3 rounded-xl bg-[#F1F6F5] px-4 py-3.5 sm:px-5 text-[1em] leading-relaxed text-[#2B3A48]">
                        <p className="font-bold text-[#1B3350]">{st.name}</p>
                        <dl className="mt-1 text-[0.875em] text-[#5B6672] space-y-0.5">
                          {st.deity && <div><dt className="inline">主祀：</dt><dd className="inline">{st.deity}</dd></div>}
                          {st.also && <div><dt className="inline">同祀：</dt><dd className="inline">{st.also}</dd></div>}
                          {st.founded && <div><dt className="inline">創建：</dt><dd className="inline">{st.founded}</dd></div>}
                        </dl>
                        {st.story && <p className="mt-3">{st.story}</p>}
                        {!!st.legends?.length && (<>
                          <p className="mt-4 font-bold text-[#1B3350]">傳說軼事</p>
                          <ul className="mt-1 space-y-2">{st.legends.map((t, j) => <li key={j} className="pl-3 border-l-2 border-[#C9DEDA]">{t}</li>)}</ul>
                        </>)}
                        {!!st.highlights?.length && (<>
                          <p className="mt-4 font-bold text-[#1B3350]">參拜看點</p>
                          <ul className="mt-1 space-y-1 list-disc pl-5 marker:text-[#2F6F68]">{st.highlights.map((t, j) => <li key={j}>{t}</li>)}</ul>
                        </>)}
                        {!!st.festivals?.length && (<>
                          <p className="mt-4 font-bold text-[#1B3350]">大型祭典</p>
                          {/* 每年固定的在前，有年份的（前後十年）照年份新到舊接在後面，放同一張清單（2026-12-27 廟方：「直接放在一起即可」） */}
                          <ul className="mt-1 space-y-2">
                            {[...st.festivals].sort((p, q) => (p.year ?? 9999) === (q.year ?? 9999) ? 0 : (q.year ?? 9999) - (p.year ?? 9999)).map((x, j) => (
                              <li key={j} className="rounded-lg px-3 py-2 bg-white/70">
                                {x.year && <span className={`mr-2 align-middle rounded px-1.5 py-0.5 text-[0.8em] tabular-nums ${x.projected ? 'border border-dashed border-[#B5481F] text-[#B5481F]' : 'bg-[#1B3350] text-white'}`}>{x.year}{x.projected ? ' 預定' : ''}</span>}
                                <span className="font-bold align-middle">{x.name}</span>
                                {x.when && <span className="block text-[0.9em] text-[#4A5563]">{x.when}</span>}
                                {x.note && <span className="block text-[0.85em] text-[#6B7480]">{x.note}</span>}
                              </li>
                            ))}
                          </ul>
                        </>)}
                        {!!st.news?.length && (<>
                          <p className="mt-4 font-bold text-[#1B3350]">相關新聞</p>
                          <ul className="mt-1 space-y-2">
                            {[...st.news].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).map((n, j) => (
                              <li key={j}>
                                <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-[#1F5E8C] underline underline-offset-2 leading-snug">{n.title}</a>
                                {(n.source || n.date) && <span className="block text-[0.78em] text-[#7A8590] mt-0.5">{[n.source, n.date?.replace(/-/g, '/')].filter(Boolean).join('・')}</span>}
                              </li>
                            ))}
                          </ul>
                        </>)}
                        {!!st.sources?.length && (
                          <p className="mt-4 text-[0.78em] text-[#7A8590] break-all">資料來源：{st.sources.map((u, j) => (
                            <a key={j} href={u} target="_blank" rel="noopener noreferrer" className="underline mr-2">{(() => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return '連結'; } })()}</a>
                          ))}</p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
          <p className="mt-4 px-1 text-sm text-[#6B7480] flex flex-wrap gap-x-4 gap-y-1">
            <span><span className="inline-block w-2.5 h-2.5 rounded-sm align-middle mr-1.5" style={{ background: ORANGE }} />橘色：週末集合／出發／返家重點</span>
            <span>{data.note ?? '團隊內部行程｜依現場狀況調整'}</span>
          </p>
        </main>
      </div>
      {/* 隨時回環島地圖（2026-12-27 廟方：「可愛與視覺化，好理解多了」）。固定在右下角，捲到哪都按得到；
          同一個分頁打開，按返回就回來（密碼記在這支手機，不用再輸入） */}
      <a href="/island-tour"
        className="fixed right-4 z-20 inline-flex items-center gap-1.5 rounded-full px-4 py-3 text-white font-bold shadow-lg ring-2 ring-white/70 hover:brightness-110"
        style={{ background: NAVY, bottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
        <MapIcon className="w-5 h-5" aria-hidden="true" />環島地圖
      </a>
    </div>
  );
};

export default CrewSchedulePage;
