/**
 * 承心淨灘 /beach-cleanup（2026-12-19 廟方：環島有兩場淨灘，要志工報名表、活動源流、場次與時程）。
 *
 * - 順序：主視覺（一句話講緣起）→ 場次與流程 → 行前須知 → 報名 → 完整緣起。多數人從 LINE 點進來，先要知道哪天、在哪、怎麼報；
 *   緣起的重點已放進主視覺，並有連結跳到完整那段。
 * - 一張表可以一次報完全家：聯絡人（滿 18 歲）＋同行的人。未成年只能當同行者，等於一定有大人帶。
 * - 剩幾位、截止、額滿都由資料庫決定（volunteer_seats），畫面只是照著顯示；送出時資料庫會再把關一次。
 * - 不做成卡片（docs/handbook/ui.md「少用卡片」）：主視覺是環島地圖的海，兩場用細線分隔。
 * - 內容在 content/beach-cleanup.json，與 prerender、後台共用。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import content from '../content/beach-cleanup.json';
import { VolunteerSeat, CleanupSession, Companion, cleanupDay, cleanupSessions, getVolunteerSeats, submitVolunteerSignup } from '../services/volunteer';
import { isValidPhone, PHONE_FORMAT_HINT } from '../services/phone';
import { getLineUrl, trackLine } from '../services/lineLink';
import LineLinkCard from './LineLinkCard';
import LineLoginHint from './LineLoginHint';

const SEA = '#90ccb8';
const SKY = '#d8eee2';
const MAX_COMPANIONS = 9;   // 與資料庫的上限一致
const input = 'w-full px-4 py-3 min-h-[48px] bg-white border border-gray-300 rounded-lg text-base text-gray-900 focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none';

const Ripple: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 60 16" aria-hidden="true" className={`absolute pointer-events-none ${className}`}>
    <path d="M2 8q7-6 14 0t14 0 14 0 14 0" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M12 14q7-5 14 0t14 0" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** 主視覺的海邊：遠山、海、浪花、沙灘。貼齊底部，沙灘往下淡進頁面底色。
 *  手機與電腦各畫一份（電腦橫向拉滿）；漸層 id 要分開，共用的話被隱藏的那份會讓另一份變白 */
const Shore: React.FC<{ className: string; fit: 'slice' | 'none' }> = ({ className, fit }) => (
  <svg viewBox="0 0 1600 470" preserveAspectRatio={fit === 'slice' ? 'xMidYMax slice' : 'none'} aria-hidden="true" className={`mourning-keep absolute inset-x-0 bottom-0 w-full pointer-events-none ${className}`}>
    <defs>
      <linearGradient id={`bc-sea-${fit}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fc1ad" /><stop offset="1" stopColor="#a9dccb" /></linearGradient>
      <linearGradient id={`bc-sand-${fit}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ecd8ac" /><stop offset=".55" stopColor="#f1e2c2" /><stop offset="1" stopColor="#F5F0E8" /></linearGradient>
    </defs>
    <path d="M0 92C120 60 190 40 300 66C380 30 470 22 560 62C650 44 720 70 800 92Z" fill="#b3d9c4" />
    <path d="M900 92C1010 62 1090 58 1160 74C1260 34 1370 40 1440 64C1500 50 1560 58 1600 70V92Z" fill="#b3d9c4" />
    <path d="M0 90H1600V300H0Z" fill={`url(#bc-sea-${fit})`} />
    <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="3" strokeOpacity=".65">
      <path d="M150 130q14-9 28 0t28 0 28 0" /><path d="M520 118q12-8 24 0t24 0 24 0" /><path d="M690 160q14-9 28 0t28 0" /><path d="M880 124q12-8 24 0t24 0 24 0" /><path d="M1230 142q14-9 28 0t28 0 28 0" /><path d="M1480 120q12-8 24 0t24 0" /><path d="M360 172q14-9 28 0t28 0" />
    </g>
    <path d="M0 222C160 196 300 232 470 214C650 194 780 238 960 216C1130 196 1290 232 1600 204V470H0Z" fill="#fff" fillOpacity=".55" />
    <path d="M0 236C160 210 300 246 470 228C650 208 780 252 960 230C1130 210 1290 246 1600 218V470H0Z" fill="#fff" />
    <path d="M0 250C160 224 300 262 470 244C650 224 780 268 960 246C1130 226 1290 262 1600 234V470H0Z" fill={`url(#bc-sand-${fit})`} />
  </svg>
);

const Title: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-center mb-8 sm:mb-10">
    <h2 className="text-3xl sm:text-4xl font-bold text-temple-dark font-serif">{children}</h2>
    <div className="flex items-center justify-center gap-3 mt-3" aria-hidden="true">
      <span className="w-12 h-px bg-temple-gold/70" /><span className="w-2 h-2 rotate-45 bg-temple-gold inline-block" /><span className="w-12 h-px bg-temple-gold/70" />
    </div>
  </div>
);

/** open：可報；full：額滿；closed：截止。seat 讀不到時當作可報，送出時資料庫會再擋 */
const stateOf = (seat?: VolunteerSeat) => {
  const left = seat ? Math.max(seat.quota - seat.taken, 0) : null;
  return { left, state: seat && !seat.open ? 'closed' as const : left === 0 ? 'full' as const : 'open' as const };
};

type Props = { defaults?: { name?: string; phone?: string }; onTour: () => void };

const BeachCleanupPage: React.FC<Props> = ({ defaults, onTour }) => {
  const [seats, setSeats] = useState<VolunteerSeat[] | null>(null);
  /** null＝確認中；false＝讀不到，改請人用 LINE 報名 */
  const [ready, setReady] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState(defaults?.name ?? '');
  const [phone, setPhone] = useState(defaults?.phone ?? '');
  const [lineId, setLineId] = useState('');
  const [mates, setMates] = useState<Companion[]>([]);
  const [agree, setAgree] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: string; sessions: string[]; people: number } | null>(null);
  const formRef = useRef<HTMLElement>(null);

  const load = useCallback(() => getVolunteerSeats().then(s => { setSeats(s); setReady(!!s); }).catch(() => setReady(false)), []);
  useEffect(() => { load(); }, [load]);
  // 會員資料比畫面晚到：只補空欄位，不蓋掉已經打的字
  useEffect(() => { if (defaults?.name) setName(v => v || defaults.name!); if (defaults?.phone) setPhone(v => v || defaults.phone!); }, [defaults?.name, defaults?.phone]);

  const seatOf = (key: string) => seats?.find(s => s.key === key);
  const people = 1 + mates.length;
  const deadlineOf = (s: CleanupSession) => seatOf(s.key)?.deadline ?? s.deadline;
  const allClosed = ready === true && cleanupSessions.every(s => stateOf(seatOf(s.key)).state !== 'open');

  const toForm = (key?: string) => {
    if (key) setPicked(p => p.includes(key) ? p : [...p, key]);
    setError('');
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    formRef.current?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  };

  const check = (): string => {
    if (picked.length === 0) return '請選擇要參加的場次';
    if (!name.trim()) return '請填寫聯絡人姓名';
    if (!isValidPhone(phone)) return PHONE_FORMAT_HINT;
    if (mates.some(m => !m.name.trim())) return '同行的人還有姓名沒填；不需要的那一格可以按右邊的叉刪掉';
    for (const k of picked) {
      const s = cleanupSessions.find(x => x.key === k)!, { left, state } = stateOf(seatOf(k));
      if (state === 'closed') return `${s.short}這場已經截止報名`;
      if (left !== null && people > left) return left === 0 ? `${s.short}這場已經額滿` : `${s.short}這場只剩 ${left} 位，您選了 ${people} 位`;
    }
    if (!agree) return '請勾選同意行前須知與個人資料使用說明';
    return '';
  };

  // 完成頁比表單短很多，一定要等畫面換好才捲到頂端，不然會停在頁尾、看不到「報名完成」（2026-12-19 正式站測到）
  const doneRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!done) return;
    doneRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [done]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const why = check();
    if (why) { setError(why); return; }
    setSending(true);
    setError('');
    try {
      const id = await submitVolunteerSignup({ name, phone, lineId, sessions: picked, companions: mates });
      setDone({ id, sessions: picked, people });
    } catch (err) {
      const m = String((err as { message?: string })?.message ?? err);
      const hit = /VOLUNTEER_(FULL|CLOSED):(\w+)(?::(\d+))?/.exec(m);
      const s = hit && cleanupSessions.find(x => x.key === hit[2]);
      if (hit && s) {
        const left = Number(hit[3] ?? 0);
        setError(hit[1] === 'CLOSED' ? `${s.short}這場已經截止報名` : left > 0 ? `剛剛有人先報名了，${s.short}這場只剩 ${left} 位` : `剛剛有人先報名了，${s.short}這場已經額滿`);
        load();
      } else if (m.includes('太多筆')) {
        setError(m);   // 同一網路短時間送太多（guard_insert_rate），再按也沒用，要照實說
      } else {
        console.error(err);
        setError('沒有送出成功，可能是網路不穩，請再按一次。您填的資料都還在。');
      }
    } finally { setSending(false); }
  };

  const lineBtn = (text: string) => (
    <a href={getLineUrl()} target="_blank" rel="noopener noreferrer" onClick={() => trackLine('beach-cleanup')}
      className="inline-flex items-center justify-center px-7 py-3 min-h-[48px] rounded-full bg-[#06C755] text-white text-base font-bold hover:bg-[#05B04B] transition-colors">{text}</a>
  );

  if (done) {
    return (
      <section className="pt-20 bg-temple-bg">
        <div className="max-w-2xl mx-auto px-5 py-14 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5"><Check className="w-9 h-9 text-green-600" aria-hidden="true" /></div>
          <h1 ref={doneRef} tabIndex={-1} className="text-3xl sm:text-4xl font-bold text-temple-dark font-serif outline-none">報名完成，海邊見</h1>
          <p className="mt-3 text-lg text-gray-700">{name.trim()}，共 {done.people} 位</p>
          <div className="mt-6 divide-y divide-temple-gold/40 border-y border-temple-gold/40 text-left">
            {cleanupSessions.filter(s => done.sessions.includes(s.key)).map(s => (
              <p key={s.key} className="py-4 text-base text-gray-800 leading-relaxed">
                <strong className="font-serif text-xl text-temple-dark">{cleanupDay(s.date)} {s.start}</strong><br />
                {s.city}・{s.meet}集合
              </p>
            ))}
          </div>
          <p className="mt-5 text-gray-700 leading-relaxed">活動前 5 天會通知您詳細的集合位置。</p>
          <LineLinkCard table="volunteer_signups" ids={[done.id]} className="mt-7" fallback={<div className="mt-7">{lineBtn('加入和聖壇 LINE，收行前通知')}</div>} />
          <button type="button" onClick={onTour} className="mt-8 px-6 py-3 min-h-[48px] rounded-full border border-temple-gold text-temple-dark font-bold hover:bg-temple-gold/10 transition-colors">看環島路線</button>
        </div>
      </section>
    );
  }

  return (
    <div className="bg-temple-bg text-gray-800">
      {/* ── 主視覺：環島地圖的海，兩場的淨灘人物 ── */}
      <section className="relative overflow-hidden pt-20" style={{ backgroundColor: SKY }}>
        <Shore className="md:hidden h-[430px]" fit="slice" />
        <Shore className="hidden md:block h-[400px]" fit="none" />
        <div className="relative z-10 max-w-5xl mx-auto px-6 pt-10 md:pt-16 md:grid md:grid-cols-[1.1fr_1fr] md:items-end text-[#3D2800]">
          <div className="md:pb-[250px]">
            <p className="font-serif font-bold tracking-[.2em] text-base sm:text-lg">2027 承心環島</p>
            <h1 className="mt-1 font-serif font-bold text-5xl sm:text-6xl tracking-wider">{content.title}</h1>
            <p className="mt-4 font-serif font-bold text-xl sm:text-2xl leading-snug">{content.lead}</p>
            <p className="mt-4 text-base sm:text-lg leading-relaxed max-w-md">{content.intro}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <button type="button" onClick={() => toForm()}
              className="tap inline-flex items-center justify-center rounded-full bg-[#7C5C1E] text-white font-bold text-lg px-9 py-3 min-h-[52px] shadow-lg hover:bg-[#5C4310] transition-colors">
              我要報名
            </button>
            <a href="#why" onClick={e => { e.preventDefault(); document.getElementById('why')?.scrollIntoView({ behavior: 'smooth' }); }}
              className="inline-flex items-center min-h-[48px] text-base font-bold underline underline-offset-4 decoration-[#3D2800]/40 hover:decoration-[#3D2800]">為什麼環島要淨灘</a>
            </div>
          </div>
          {/* 一張完整的畫：媽祖踏雲在前面帶路，大家在同一片沙灘上跟著走、邊走邊撿（2026-12-19 廟方：「不是三張不相干的圖，要跟著媽祖」）。
              產生方式見 docs/handbook/media.md「淨灘主視覺」；神明圖只縮放、不重畫、不被擋住 */}
          <img src="/beach-cleanup/follow.webp" width={1250} height={880} alt="媽祖踏雲走在前面，志工跟在後面沿著海邊淨灘" draggable={false} fetchPriority="high"
            className="mourning-keep w-[calc(100%+2rem)] max-w-none -mx-4 md:w-[104%] lg:w-[122%] md:mx-0 lg:-ml-[12%] h-auto mt-2 md:mt-0 mb-10 md:mb-12" />
        </div>
      </section>

      {/* ── 場次與當天流程 ── */}
      <section className="max-w-5xl mx-auto px-6 pt-10 pb-16">
        <Title>一南一北，海邊有約</Title>
        <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-temple-gold/40">
          {cleanupSessions.map(s => {
            const { left, state } = stateOf(seatOf(s.key));
            return (
              <article key={s.key} id={s.key} className="py-10 first:pt-0 last:pb-0 md:py-0 md:first:pr-12 md:last:pl-12 flex flex-col scroll-mt-24">
                <p className="mourning-keep font-serif font-bold text-temple-red"><span className="text-4xl sm:text-5xl">{cleanupDay(s.date)}</span></p>
                <h3 className="mt-2 font-serif font-bold text-2xl text-temple-dark">{s.city}・{s.name}</h3>
                <p className="mt-1 text-lg font-bold">{s.start}－{s.end}</p>
                <dl className="mt-4 grid grid-cols-[5.5em_1fr] gap-y-1.5 text-base leading-relaxed">
                  <dt className="text-gray-500">集合</dt><dd>{s.meet}</dd>
                  {s.area && <><dt className="text-gray-500">淨灘區域</dt><dd>{s.area}</dd></>}
                  <dt className="text-gray-500">費用</dt><dd>免費{s.note && `，${s.note}`}</dd>
                  <dt className="text-gray-500">名額</dt><dd>{seatOf(s.key)?.quota ?? s.quota} 位，報名到 {cleanupDay(deadlineOf(s))}，額滿提前截止</dd>
                </dl>
                <h4 className="mt-7 mb-3 font-bold text-temple-dark">當天流程</h4>
                <ol className="relative before:absolute before:left-[4.35rem] before:top-2.5 before:bottom-2.5 before:w-px before:bg-temple-gold/50 mb-7">
                  {s.flow.map(([t, what]) => (
                    <li key={t} className="relative flex gap-7 py-1.5 text-base before:absolute before:left-[4.35rem] before:top-[.95rem] before:-translate-x-1/2 before:w-2 before:h-2 before:rounded-full before:bg-temple-gold">
                      <span className="w-[3.4rem] shrink-0 font-bold tabular-nums text-temple-dark">{t}</span><span className="pl-1">{what}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3">
                  {state === 'open' ? (
                    <>
                      <button type="button" onClick={() => toForm(s.key)}
                        className="tap rounded-full bg-temple-red text-white font-bold text-lg px-7 py-3 min-h-[48px] hover:bg-[#5C4310] transition-colors">報名這一場</button>
                      {left !== null && <span className="text-base font-bold text-temple-red">還有 {left} 位</span>}
                    </>
                  ) : <span className="text-lg font-bold text-gray-500">{state === 'full' ? '已額滿' : '已截止報名'}</span>}
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-10 text-center text-sm text-gray-600">詳細集合位置會在活動前 5 天通知。流程依天候、潮汐與現場狀況調整。</p>
      </section>

      {/* ── 行前須知 ── */}
      <section className="bg-white">
        <div className="max-w-5xl mx-auto px-6 py-14 sm:py-16">
          <Title>行前須知</Title>
          <dl className="grid md:grid-cols-2 md:gap-x-16">
            {content.notes.map(([k, v]) => (
              <div key={k} className="flex gap-5 py-4 border-t border-temple-gold/40">
                <dt className="w-[5.2em] shrink-0 font-serif font-bold text-lg text-temple-red leading-snug">{k}</dt>
                <dd className="text-base leading-relaxed">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── 報名 ── */}
      <section ref={formRef} id="signup" className="scroll-mt-20 max-w-2xl mx-auto px-5 py-14 sm:py-16">
        <Title>我要報名</Title>
        {ready === null ? <p className="text-center text-gray-500 py-10" role="status">讀取名額中…</p>
        : ready === false || allClosed ? (
          <div className="text-center">
            <p className="text-lg leading-relaxed mb-6">{allClosed ? '兩場都已經截止或額滿，謝謝大家。想候補的話，請用 LINE 告訴我們。' : '線上報名暫時讀不到名額，請用 LINE 告訴我們您要參加哪一場、幾個人。'}</p>
            {lineBtn('用 LINE 聯絡和聖壇')}
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-8">
            <LineLoginHint />
            <fieldset>
              <legend className="font-bold text-lg text-temple-dark mb-3">參加哪一場？<span className="text-base font-normal text-gray-500">兩場都來也可以</span></legend>
              <div className="grid sm:grid-cols-2 gap-3">
                {cleanupSessions.map(s => {
                  const { left, state } = stateOf(seatOf(s.key)), on = picked.includes(s.key), off = state !== 'open';
                  return (
                    <label key={s.key} className={`relative flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 focus-within:ring-2 focus-within:ring-temple-red/40 ${off ? 'opacity-60 border-gray-200' : 'cursor-pointer'} ${on ? 'border-temple-red bg-[#F8F1E3]' : 'border-gray-300 bg-white'}`}>
                      <input type="checkbox" className="sr-only" checked={on && !off} disabled={off} onChange={() => setPicked(p => on ? p.filter(k => k !== s.key) : [...p, s.key])} />
                      <span aria-hidden="true" className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${on ? 'bg-temple-red border-temple-red text-white' : 'border-gray-400'}`}>{on && <Check className="w-4 h-4" strokeWidth={3} />}</span>
                      <span><span className="block font-bold text-lg text-temple-dark">{cleanupDay(s.date)} {s.start}</span>
                        <span className="block text-sm text-gray-600">{s.short}・{state === 'closed' ? '已截止' : state === 'full' ? '已額滿' : `還有 ${left} 位`}</span></span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="font-bold text-lg text-temple-dark mb-3">聯絡人<span className="text-base font-normal text-gray-500">（須滿 18 歲，也會一起參加）</span></legend>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block"><span className="block text-base mb-1">姓名<span className="text-temple-red"> *</span></span>
                  <input className={input} value={name} maxLength={60} autoComplete="name" onChange={e => setName(e.target.value)} /></label>
                <label className="block"><span className="block text-base mb-1">手機<span className="text-temple-red"> *</span></span>
                  <input className={input} value={phone} maxLength={30} type="tel" inputMode="tel" autoComplete="tel" placeholder="0912345678" onChange={e => setPhone(e.target.value)} /></label>
              </div>
              <label className="block"><span className="block text-base mb-1">LINE ID（選填）</span>
                <input className={input} value={lineId} maxLength={60} autoCapitalize="none" onChange={e => setLineId(e.target.value)} /></label>
            </fieldset>

            <fieldset>
              <legend className="font-bold text-lg text-temple-dark mb-1">有人一起來嗎？</legend>
              <p className="text-base text-gray-600 mb-3">家人、朋友、小孩都填在這裡，不用每個人重填一張。</p>
              <div className="space-y-3">
                {mates.map((m, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <input className={`${input} flex-1 min-w-[9rem]`} value={m.name} maxLength={60} placeholder="姓名" aria-label={`同行第 ${i + 1} 位姓名`} autoFocus
                      onChange={e => setMates(ms => ms.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                    <label className="inline-flex items-center gap-2 min-h-[44px] text-base cursor-pointer">
                      <input type="checkbox" className="w-5 h-5 accent-[#7C5C1E]" checked={m.minor} onChange={e => setMates(ms => ms.map((x, j) => j === i ? { ...x, minor: e.target.checked } : x))} />未滿 18 歲
                    </label>
                    <button type="button" aria-label={`刪除同行第 ${i + 1} 位`} onClick={() => setMates(ms => ms.filter((_, j) => j !== i))}
                      className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-200/70 hover:text-temple-red"><X className="w-5 h-5" /></button>
                  </div>
                ))}
              </div>
              {mates.length < MAX_COMPANIONS
                ? <button type="button" onClick={() => setMates(ms => [...ms, { name: '', minor: false }])}
                    className="mt-3 inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[48px] rounded-full border-2 border-dashed border-temple-gold text-temple-dark font-bold hover:bg-temple-gold/10"><Plus className="w-5 h-5" aria-hidden="true" />加一位</button>
                : <p className="mt-3 text-sm text-gray-600">一張表最多 10 位，超過請用 LINE 聯絡我們。</p>}
            </fieldset>

            <div className="border-t border-temple-gold/40 pt-6">
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" className="mt-1 w-5 h-5 shrink-0 accent-[#7C5C1E]" checked={agree} onChange={e => setAgree(e.target.checked)} />
                <span className="text-base leading-relaxed">我已看過行前須知，也同意下面的個人資料使用說明。帶未滿 18 歲的人參加時，我會全程陪同。</span>
              </label>
              <p className="mt-3 text-sm text-gray-600 leading-relaxed">
                姓名、聯絡方式、場次與是否成年，只用在這次活動的報名、行前通知與現場聯絡。活動中會拍照記錄，可能放在和聖壇的官網與社群；不希望出現特寫的人，請當天告訴工作人員。
              </p>
            </div>

            {error && <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-base font-bold text-red-800">{error}</p>}
            <button type="submit" disabled={sending}
              className="tap w-full rounded-full bg-temple-red text-white font-bold text-xl px-6 py-4 min-h-[56px] shadow-md hover:bg-[#5C4310] transition-colors disabled:opacity-60">
              {sending ? '送出中…' : `送出報名（共 ${people} 位）`}
            </button>
          </form>
        )}
      </section>

      {/* ── 緣起 ── */}
      <section id="why" className="relative overflow-hidden scroll-mt-10" style={{ backgroundColor: SEA }}>
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-20 sm:h-32" style={{ background: 'linear-gradient(#F5F0E8 0%, rgb(245 240 232 / .85) 25%, rgb(245 240 232 / .45) 60%, rgb(245 240 232 / 0) 100%)' }} />
        <Ripple className="w-14 left-[6%] bottom-[18%]" />
        <Ripple className="w-12 right-[10%] top-[34%]" />
        <div className="relative z-10 max-w-2xl mx-auto px-6 pt-24 sm:pt-36 pb-16 sm:pb-20 text-[#3D2800]">
          <div>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl mb-5">為什麼環島要淨灘</h2>
            {content.story.map((t, i) => <p key={t} className={i === content.story.length - 1 ? 'mt-5 font-serif font-bold text-xl sm:text-2xl leading-snug' : 'mb-3 text-lg leading-loose'}>{t}</p>)}
            <button type="button" onClick={onTour} className="mt-6 px-6 py-3 min-h-[48px] rounded-full bg-white/85 text-temple-dark font-bold hover:bg-white transition-colors">看環島路線</button>
            <p className="mt-8 text-base leading-relaxed">{content.credits.map(([k, v]) => <span key={k} className="block">{k}　{v}</span>)}</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default BeachCleanupPage;
