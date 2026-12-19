/**
 * 後台「志工報名」專頁（2026-12-19 廟方：「以後會有各式各樣的活動都需要志工報名」）。
 *
 * - 上面一排選活動，再選場次；一場一份名單，因為現場就是一場一場點名。
 * - 「新增活動」＝新增一場：活動名稱一樣的場次會收在同一個活動底下。
 * - 名額、截止日、停收在這裡改，前台立刻跟著變。取消報名會放出名額；報兩場的人可以只取消一場。
 * - 2026 年法會的志工（舊表 volunteer_registrations，欄位不同）由 AdminDashboard 的 VolunteerTab 畫，放在最後一個選項。
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { VolunteerSession, VolunteerSignup, cleanupDay, cleanupSessions, deleteVolunteerSession, deleteVolunteerSignup, getVolunteerSessions, saveVolunteerSession, updateVolunteerSignup } from '../services/volunteer';
import { LineName } from './AdminLineName';

const when = (iso: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const digits = (p: string) => p.replace(/\D/g, '');
const LEGACY = '\u0000legacy';
const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-temple-red/20 focus:border-temple-red outline-none';
const small = 'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50';
const chip = (on: boolean) => `px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${on ? 'bg-temple-red text-white border-temple-red' : 'bg-white text-gray-600 border-gray-300 hover:border-temple-red'}`;

type Draft = { key?: string; activity: string; title: string; event_date: string; time_text: string; place: string; quota: string; deadline: string };
const blank = (activity = ''): Draft => ({ activity, title: '', event_date: '', time_text: '', place: '', quota: '30', deadline: '' });

type Props = {
  signups: VolunteerSignup[];
  /** 重新讀名單（父層也用同一份算紅點與流量來源） */
  reload: () => Promise<void>;
  exportExcel: (file: string, rows: (string | number)[][], headers: string[]) => void;
  /** null＝這一組看不到舊的法會志工 */
  legacy: React.ReactNode | null;
  legacyPending: number;
};

const AdminVolunteerTab: React.FC<Props> = ({ signups, reload, exportExcel, legacy, legacyPending }) => {
  const [sessions, setSessions] = useState<VolunteerSession[] | null>(null);
  const [err, setErr] = useState('');
  const [activity, setActivity] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = async () => {
    try { setSessions(await getVolunteerSessions()); setErr(''); }
    catch (e) { setSessions([]); setErr(`讀不到志工活動：${(e as { message?: string })?.message ?? e}`); }
  };
  useEffect(() => { load(); }, []);

  /** 還沒辦的在前（近的先），辦過的在後（新的先） */
  const activities = useMemo(() => {
    const t = today(), m = new Map<string, VolunteerSession[]>();
    (sessions ?? []).forEach(s => m.set(s.activity, [...(m.get(s.activity) ?? []), s]));
    const next = (xs: VolunteerSession[]) => xs.find(s => s.event_date >= t)?.event_date;
    return [...m.entries()].map(([name, xs]) => ({ name, xs, next: next(xs), last: xs[xs.length - 1].event_date }))
      .sort((a, b) => a.next && b.next ? a.next.localeCompare(b.next) : a.next ? -1 : b.next ? 1 : b.last.localeCompare(a.last));
  }, [sessions]);
  const act = activity === LEGACY ? undefined : activities.find(a => a.name === activity) ?? activities[0];
  const ses = act?.xs.find(s => s.key === key) ?? act?.xs.find(s => s.event_date >= today()) ?? act?.xs[0];

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try { await f(); await Promise.all([load(), reload()]); return true; }
    catch (e) { alert((e as { message?: string })?.message ?? '沒有存成功'); await Promise.all([load(), reload()]); return false; }
    finally { setBusy(false); }
  };

  if (!sessions) return <p className="py-16 text-center text-gray-500">載入中…</p>;

  const liveOf = (k: string) => signups.filter(r => r.status !== 'cancelled' && r.sessions.includes(k));
  const total = (k: string) => liveOf(k).reduce((n, r) => n + r.people, 0);
  const pendingOf = (xs: VolunteerSession[]) => signups.filter(r => r.status === 'pending' && xs.some(s => r.sessions.includes(s.key))).length;
  /** 承心淨灘的日期地點同時寫在活動頁上，後台改了兩邊會對不起來 */
  const pageBound = (k?: string) => !!k && cleanupSessions.some(c => c.key === k);
  const badge = (n: number) => n > 0 && <span className="ml-2 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">{n}</span>;

  const saveDraft = async () => {
    if (!draft) return;
    const d = { ...draft, activity: draft.activity.trim(), title: draft.title.trim() };
    if (!d.activity || !d.title || !d.event_date || !d.deadline) { alert('請填活動名稱、場次、日期與報名截止日'); return; }
    if (!/^\d{1,3}$/.test(d.quota) || Number(d.quota) > 500) { alert('名額請填 0 到 500'); return; }
    if (d.deadline > d.event_date) { alert('報名截止日不能晚於活動日期'); return; }
    const row = pageBound(d.key) ? { quota: Number(d.quota), deadline: d.deadline }
      : { activity: d.activity, title: d.title, event_date: d.event_date, time_text: d.time_text.trim(), place: d.place.trim(), quota: Number(d.quota), deadline: d.deadline };
    if (await run(() => saveVolunteerSession(row, d.key))) { setActivity(d.activity); if (d.key) setKey(d.key); setDraft(null); }
  };

  const form = draft && (
    <div className="mb-6 rounded-xl border border-temple-gold/40 bg-white p-4 sm:p-5">
      <h3 className="font-bold text-gray-800 mb-3">{draft.key ? '修改這一場' : draft.activity && activities.some(a => a.name === draft.activity) ? '加一場' : '新增活動'}</h3>
      {pageBound(draft.key) && <p className="text-sm text-gray-600 mb-3">這一場的日期與地點也寫在淨灘活動頁上，這裡只能改名額與截止日。</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        {([['activity', '活動名稱 *', '例：新春法會', 'text'], ['title', '場次 *', '例：上午場、台南台江', 'text'], ['event_date', '活動日期 *', '', 'date'],
          ['time_text', '時間', '例：08:00－11:00', 'text'], ['place', '集合地點', '', 'text'], ['quota', '名額（人） *', '', 'number'], ['deadline', '報名截止日 *', '', 'date']] as const).map(([k, label, ph, type]) => (
          <label key={k} className="block"><span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
            <input type={type} className={`${field} disabled:bg-gray-100 disabled:text-gray-500`} value={draft[k]} placeholder={ph} maxLength={40} disabled={pageBound(draft.key) && k !== 'quota' && k !== 'deadline'}
              onChange={e => { const v = e.target.value; setDraft(d => d && { ...d, [k]: v }); }} /></label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        <button type="button" disabled={busy} onClick={saveDraft} className="px-5 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50">儲存</button>
        <button type="button" onClick={() => setDraft(null)} className="px-5 py-2 rounded-lg border border-gray-300 text-gray-600 text-sm">取消</button>
        {draft.key && !pageBound(draft.key) && !signups.some(r => r.sessions.includes(draft.key!)) && (
          <button type="button" disabled={busy} onClick={async () => { if (confirm('刪除這一場？') && await run(() => deleteVolunteerSession(draft.key!))) setDraft(null); }}
            className="px-4 py-2 text-sm text-gray-500 hover:text-red-600">刪除這一場</button>)}
      </div>
    </div>
  );

  const body = () => {
    if (!ses || !act) return <p className="py-16 text-center text-gray-400">{err || '還沒有志工活動，按右上角「新增活動」'}</p>;
    const mine = signups.filter(r => r.sessions.includes(ses.key));
    const live = liveOf(ses.key);
    const minors = live.reduce((n, r) => n + r.companions.filter(c => c.minor).length, 0);
    const dup = (r: VolunteerSignup) => live.some(x => x.id !== r.id && digits(x.phone) === digits(r.phone));
    /** 一人一列，現場點名用 */
    const download = () => exportExcel(`志工_${act.name}_${ses.title}.xlsx`.replace(/[\\/:*?"<>|]/g, ''), live.flatMap(r => [
      [r.name, '', r.phone, r.line_id ?? '', '聯絡人', r.status === 'contacted' ? '已聯絡' : '待聯絡', r.note ?? '', when(r.created_at), r.source ?? ''],
      ...r.companions.map(c => [c.name, c.minor ? '未滿 18 歲' : '', r.phone, '', `${r.name} 同行`, '', '', '', '']),
    ]), ['姓名', '年齡', '聯絡電話', 'LINE ID', '身分', '狀態', '備註', '報名時間', '報名來源']);
    const cancel = (r: VolunteerSignup) => {
      const more = r.sessions.length > 1;
      if (!confirm(`取消 ${r.name}（${r.people} 位）的「${ses.title}」報名？名額會放出來。${more ? '其他場次不受影響。' : ''}`)) return;
      run(() => updateVolunteerSignup(r, more ? { sessions: r.sessions.filter(s => s !== ses.key) } : { status: 'cancelled' }));
    };
    const ended = today() > ses.deadline;
    return (
      <>
        <div className="flex flex-wrap items-center gap-2 mb-4" role="group" aria-label="選場次">
          {act.xs.map(s => <button key={s.key} type="button" aria-pressed={s.key === ses.key} onClick={() => setKey(s.key)} className={chip(s.key === ses.key)}>{cleanupDay(s.event_date)} {s.title}　{total(s.key)} 位</button>)}
          {!pageBound(ses.key) && <button type="button" onClick={() => setDraft(blank(act.name))} className="px-3 py-2 text-sm text-temple-red hover:underline">加一場</button>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5 text-sm text-gray-700">
          <span className="text-base"><strong className="text-temple-red text-xl">{total(ses.key)}</strong> / {ses.quota} 位{minors > 0 && `，其中 ${minors} 位未滿 18 歲`}</span>
          <span className="text-gray-500">{[ses.time_text, ses.place].filter(Boolean).join('　')}</span>
          <span className="text-gray-500">報名到 {cleanupDay(ses.deadline)}{ended && '，已截止'}</span>
          <button type="button" onClick={() => setDraft({ ...ses, quota: String(ses.quota) })} className="inline-flex items-center gap-1 text-temple-red hover:underline"><Pencil className="w-3.5 h-3.5" aria-hidden="true" />修改</button>
          {!ended && <button type="button" disabled={busy} onClick={() => { if (ses.closed || confirm(`停止「${ses.title}」的線上報名？`)) run(() => saveVolunteerSession({ closed: !ses.closed }, ses.key)); }}
            className={`${small} border ${ses.closed ? 'border-temple-red text-temple-red' : 'border-gray-300 text-gray-600 hover:border-temple-red'}`}>{ses.closed ? '已停收，重新開放' : '停止收件'}</button>}
          <button type="button" onClick={download} disabled={live.length === 0}
            className="sm:ml-auto flex items-center gap-2 px-4 py-2 bg-white border border-temple-red/40 text-temple-red rounded-lg text-sm hover:bg-temple-red/5 disabled:opacity-50"><Download className="w-4 h-4" /> 匯出 Excel</button>
        </div>
        {mine.length === 0 ? <p className="py-16 text-center text-gray-400">這一場還沒有人報名</p> : (
          <ul className="divide-y divide-gray-200 bg-white rounded-xl border border-gray-100">
            {[...mine].sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled')).map(r => {
              const off = r.status === 'cancelled';
              return (
                <li key={r.id} className={`px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 ${off ? 'opacity-50' : ''}`}>
                  <div className="flex-1 min-w-[14rem] text-sm">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-base text-gray-800">{r.name}</span>
                      <span className="text-temple-red font-medium">{r.people} 位</span>
                      <a href={`tel:${r.phone}`} className="text-gray-600 hover:underline">{r.phone}</a>
                      <LineName table="volunteer_signups" id={r.id} />
                      {r.line_id && <span className="text-xs text-gray-500">LINE ID：{r.line_id}</span>}
                      {!off && dup(r) && <span className="text-xs font-medium text-amber-700">同一支電話報了不只一次</span>}
                    </p>
                    {r.companions.length > 0 && <p className="mt-1 text-gray-600">同行：{r.companions.map(c => c.name + (c.minor ? '（未滿 18）' : '')).join('、')}</p>}
                    {r.note && <p className="mt-1 text-gray-600">備註：{r.note}</p>}
                    <p className="mt-1 text-xs text-gray-400">報名 {when(r.created_at)}{r.sessions.length > 1 && `・共報 ${r.sessions.length} 場`}{r.source && `・${r.source === 'admin/line' ? '代為報名' : r.source}`}</p>
                  </div>
                  {off ? <span className="text-xs text-gray-500">已取消</span> : (
                    <button type="button" disabled={busy} onClick={() => run(() => updateVolunteerSignup(r, { status: r.status === 'contacted' ? 'pending' : 'contacted' }))}
                      className={`${small} ${r.status === 'contacted' ? 'bg-green-100 text-green-800' : 'bg-temple-red text-white hover:bg-[#5C4310]'}`}>{r.status === 'contacted' ? '已聯絡' : '標記已聯絡'}</button>)}
                  {off ? (
                    <button type="button" aria-label={`刪除 ${r.name}`} disabled={busy} onClick={() => { if (confirm(`確定刪除 ${r.name} 的報名？此動作無法復原。`)) run(() => deleteVolunteerSignup(r.id)); }}
                      className="p-1.5 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  ) : <button type="button" disabled={busy} onClick={() => cancel(r)} className={`${small} border border-gray-300 text-gray-600 hover:border-temple-red`}>取消報名</button>}
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 mb-5 border-b border-gray-200">
        <div className="flex flex-wrap gap-x-6" role="group" aria-label="選活動">
          {[...activities.map(a => [a.name, a.name, pendingOf(a.xs)] as const), ...(legacy ? [[LEGACY, '2026 法會志工', legacyPending] as const] : [])].map(([k, text, n]) => {
            const on = k === LEGACY ? activity === LEGACY || !act : activity !== LEGACY && act?.name === k;
            return <button key={k} type="button" aria-pressed={on} onClick={() => { setActivity(k); setKey(''); setDraft(null); }}
              className={`pb-2.5 -mb-px border-b-2 text-base font-medium inline-flex items-center ${on ? 'border-temple-red text-temple-red' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{text}{badge(n)}</button>;
          })}
        </div>
        <button type="button" disabled={!!err} onClick={() => setDraft(blank())} className="mb-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-temple-red text-white text-sm font-medium hover:bg-[#5C4310] disabled:opacity-50"><Plus className="w-4 h-4" aria-hidden="true" />新增活動</button>
      </div>
      {form}
      {activity === LEGACY || (!act && !err && legacy) ? legacy : body()}
    </div>
  );
};

export default AdminVolunteerTab;
