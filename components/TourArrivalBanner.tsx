/**
 * 「保母車在 ○○ 附近，到了嗎？」——後台每一頁最上面都看得到（2026-12-23 廟方：「可以直接出現在後台的頁面最上面嗎？」）。
 * 原本只在「環島打卡」分頁裡；同工在後台做別的事（看報名、收款）就錯過了。
 *
 * - 只在環島期間（今天是行程中的某一天）、而且 GPS 讀得到時才出現；讀 GPS 要管理組／行政組（資料庫也擋），
 *   所以活動組看不到這條（他們的環島打卡分頁本來也沒有 GPS）。
 * - 判斷與「環島打卡」分頁共用 `nearStopOf`，兩邊說的永遠是同一站。
 * - 一樣只提醒、不自動打卡；按「抵達」等於在環島打卡按抵達。
 * - 在「環島打卡」分頁時不重複顯示（那一頁自己有同一條）。
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import tour from '../content/island-tour.json';
import { TOUR_END, getTourCheckins, tourCheckin, TourCheckins, TourGpsStatus, getTourGpsStatus } from '../services/tourLive';

type Day = { date: string };
const days = (tour as { days: Day[] }).days;
const taipeiYmd = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export const isTourDay = () => days.some(d => d.date === taipeiYmd());

/** 今天到了某站附近（4 小時內的回報）、那站今天還沒按抵達、也還沒按今日行程結束 → 那一站的名字 */
export const nearStopOf = (gps: TourGpsStatus | null, st: TourCheckins | null): string | null => {
  if (!isTourDay() || !gps?.last?.near) return null;
  const min = (Date.now() - new Date(gps.last.at).getTime()) / 60000;
  if (min >= 240) return null;
  const today = taipeiYmd();
  const near = gps.last.near;
  const done = st?.recent.some(c => (c.stop_name === near || c.stop_name === TOUR_END) && taipeiYmd(new Date(c.checked_at)) === today);
  return done ? null : near;
};

const TourArrivalBanner: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const [gps, setGps] = useState<TourGpsStatus | null>(null);
  const [st, setSt] = useState<TourCheckins | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!isTourDay()) return;
    // 讀不到（沒權限、SQL 還沒跑、斷線）就安靜不顯示：這條只是提醒，不該在別的分頁上冒錯誤
    const [g, c] = await Promise.all([getTourGpsStatus().catch(() => null), getTourCheckins().catch(() => null)]);
    setGps(g); setSt(c);
  }, []);
  useEffect(() => { load(); const t = window.setInterval(load, 60000); return () => window.clearInterval(t); }, [load]);
  useEffect(() => { if (!msg) return; const t = window.setTimeout(() => setMsg(''), 4000); return () => window.clearTimeout(t); }, [msg]);

  const near = nearStopOf(gps, st);
  if (msg) return <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-xl bg-green-50 border border-green-300 px-4 py-3 text-green-800 font-bold" role="status">✓ {msg}</div>;
  if (!near) return null;

  const arrive = async () => {
    setBusy(true);
    try { await tourCheckin(near); setMsg(`已抵達「${near}」`); await load(); }
    catch (e) { setMsg(''); window.alert(`打卡失敗：${(e as { message?: string })?.message ?? String(e)}`); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-xl border-2 border-temple-red bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3" role="status">
      <p className="font-bold text-gray-800 flex items-center gap-2"><MapPin className="w-5 h-5 text-temple-red shrink-0" />保母車在「{near}」附近，到了嗎？</p>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onOpen} className="rounded-lg px-3 min-h-[48px] text-sm font-bold text-temple-red hover:bg-red-100">環島打卡</button>
        <button type="button" disabled={busy} onClick={arrive}
          className="inline-flex items-center gap-1 rounded-lg bg-temple-red text-white font-bold px-5 min-h-[48px] disabled:opacity-40"><Check className="w-4 h-4" />抵達</button>
      </div>
    </div>
  );
};

export default TourArrivalBanner;
