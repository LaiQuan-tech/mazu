/**
 * 後台「環島打卡」——2027 承心環島活動中，讓環島頁的媽祖跟著車隊走（2026-12-14 廟方：「打卡就好」，不做 GPS）。
 *
 * - **抵達**：每到一間廟按一下，環島頁看「今天」時媽祖從第一站走到這一站就停，標題下顯示「已抵達 ○○」。
 *   隨行同工在手機上按，所以按鈕要大。
 * - **今日行程結束**：環島頁改顯示「今日行程已圓滿」，媽祖走完當天全部的站。
 * 權限與資料：supabase/migrations/tour_live_2026_12.sql。
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Check, Flag, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import tour from '../content/island-tour.json';
import { TOUR_END, getTourCheckins, tourCheckin, tourCheckinUndo, tourClearAll, TourCheckins } from '../services/tourLive';

type Day = { date: string; stops: { name: string }[] };
const days = (tour as { days: Day[] }).days;

const taipeiYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const hm = (iso: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const dayText = (d: Day) => { const [, m, dd] = d.date.split('-').map(Number); return `${m}/${dd}`; };

const AdminTourTab: React.FC = () => {
  const todayI = days.findIndex(d => d.date === taipeiYmd());
  const [di, setDi] = useState(todayI >= 0 ? todayI : 0);
  const [st, setSt] = useState<TourCheckins | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setSt(await getTourCheckins()); setErr(''); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { load(); const t = window.setInterval(load, 30000); return () => window.clearInterval(t); }, [load]);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try { await f(); await load(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const latest = st?.recent[0];
  const d = days[di];

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-gray-800">環島打卡</h2>
        <p className="text-sm text-gray-500 mt-1">到了一間廟就按「抵達」，環島頁的媽祖會走到那一站，標題下顯示「已抵達」。當天行程走完按「今日行程結束」。</p>
      </div>
      {err && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">讀取或寫入失敗：{err}{/function|does not exist|schema cache/i.test(err) ? '（資料庫還沒建好環島打卡，請先執行 SQL）' : ''}</p>}

      <section className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
          {days.map((x, i) => (
            <button key={x.date} type="button" onClick={() => setDi(i)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold border ${i === di ? 'bg-temple-red text-white border-temple-red' : 'bg-white text-gray-700 border-gray-200'}`}>
              {dayText(x)}{i === todayI ? '・今天' : ''}
            </button>
          ))}
        </div>
        <ul className="mt-3 space-y-2">
          {d.stops.map(s => {
            const here = latest?.stop_name === s.name;
            return (
              <li key={s.name} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${here ? 'border-temple-red bg-red-50' : 'border-gray-200'}`}>
                <span className="font-bold text-gray-800">{s.name}{here && <span className="block text-xs text-temple-red font-normal">目前在這裡・{hm(latest!.checked_at)}</span>}</span>
                <button type="button" disabled={busy || here} onClick={() => run(() => tourCheckin(s.name))}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-temple-red text-white font-bold px-4 py-2.5 disabled:opacity-40">
                  <Check className="w-4 h-4" />抵達
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={busy || latest?.stop_name === TOUR_END} onClick={() => run(() => tourCheckin(TOUR_END))}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-lg border-2 border-gray-700 text-gray-800 font-bold py-2.5 disabled:opacity-40">
          <Flag className="w-4 h-4" />今日行程結束
        </button>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-gray-800">最近的打卡</h3>
          <button type="button" onClick={load} className="text-gray-500 hover:text-gray-800" aria-label="重新整理"><RefreshCw className="w-4 h-4" /></button>
        </div>
        {!st?.recent.length ? <p className="text-sm text-gray-400 mt-2">還沒有</p> : (
          <ul className="mt-2 divide-y divide-gray-100">
            {st.recent.slice(0, 10).map(c => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span><span className="text-gray-500 mr-2">{hm(c.checked_at)}</span>{c.stop_name === TOUR_END ? '今日行程結束' : c.stop_name}</span>
                <button type="button" disabled={busy} onClick={() => { if (window.confirm('撤銷這筆打卡？')) run(() => tourCheckinUndo(c.id)); }}
                  className="inline-flex items-center gap-1 text-gray-500 hover:text-temple-red"><Undo2 className="w-4 h-4" />撤銷</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-dashed border-gray-300 p-4">
        <p className="text-sm text-gray-500">出發前測試完，把打卡紀錄全部清掉（目前 {st ? st.total : '…'} 筆）。</p>
        <button type="button" disabled={busy} onClick={() => { if (window.confirm('確定清空全部的環島打卡紀錄？清掉就救不回來。')) run(() => tourClearAll()); }}
          className="mt-2 inline-flex items-center gap-1 text-sm text-red-700 font-bold"><Trash2 className="w-4 h-4" />全部清空</button>
      </section>
    </div>
  );
};

export default AdminTourTab;
