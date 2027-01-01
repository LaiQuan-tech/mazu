/**
 * 後台「環島打卡」——2027 承心環島活動中，讓環島頁的媽祖跟著車隊走（2026-12-14 廟方；2026-12-17 加做 GPS，打卡是備援）。
 *
 * - **抵達**：每到一間廟按一下，環島頁看「今天」時媽祖從第一站走到這一站就停，標題下顯示「已抵達 ○○」。
 *   隨行同工在手機上按，所以按鈕要大。
 * - **今日行程結束**：環島頁改顯示「今日行程已圓滿」，媽祖走完當天全部的站。
 * - **合照**（2026-12-16 廟方）：每站一張，上傳後出現在地圖那站神明的下方。活動開始前上傳的算測試，信眾看不到。
 * - **保母車 GPS**：車上手機的 OwnTracks 自動回報。信眾看到的是 15 分鐘前、兩站之間的大概位置；這裡看到的是即時狀態。
 *   到宮廟附近只提醒、不自動打卡（路過也可能被當成抵達）。
 * - **測試預覽**：活動前按了打卡，前台因為日期不對不會有變化；/island-tour?preview=1 讓登入的管理員先看效果。
 * - **手機優先**（2026-12-23 廟方：「環島時多用手機操作…特別是上傳照片」）：按鈕至少 44px 高；
 *   上傳時先顯示自己選的照片、轉圈，完成或失敗就在那一站的卡片上說，不必捲回頂端找訊息；
 *   上傳不鎖住「抵達」，一邊傳照片一邊還能打卡。成功／失敗另在畫面底部跳一條提示。
 * 權限與資料：supabase/migrations/tour_live_2026_12.sql。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ExternalLink, Flag, ImagePlus, Loader2, MapPin, RefreshCw, Smartphone, Trash2, Undo2, X } from 'lucide-react';
import tour from '../content/island-tour.json';
import { ymdTaipei } from '../services/tourSeason';
import { nearStopOf } from './TourArrivalBanner';
import { TOUR_END, getTourCheckins, tourCheckin, tourCheckinUndo, tourClearAll, TourCheckins, TourPhoto, getTourPhotos, uploadTourPhoto, deleteTourPhoto, clearTestPhotos, tourPhotoUrl, TourGpsStatus, getTourGpsStatus, ownTracksLink, tourGpsClear } from '../services/tourLive';

type Day = { date: string; stops: { name: string }[] };
const days = (tour as { days: Day[] }).days;

const taipeiYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const hm = (iso: string) => new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const dayText = (d: Day) => { const [, m, dd] = d.date.split('-').map(Number); return `${m}/${dd}`; };

/**
 * canManage：GPS 設定（含密碼）與全部清空，活動組不給（資料庫也擋）
 * compact：放在後台總覽最上面的精簡版（2027-01-02 廟方：「環島打卡、保母車 GPS 位置加入總覽的 Dashboard 最上面，其他不用」）——
 * 只有打卡（含合照）與 GPS 狀態；說明、「到了嗎」提醒（每頁上方 TourArrivalBanner 已有）、最近的打卡、手機設定、清空都不放。
 */
const AdminTourTab: React.FC<{ canManage: boolean; compact?: boolean; onOpenFull?: () => void }> = ({ canManage, compact = false, onOpenFull }) => {
  const todayI = days.findIndex(d => d.date === taipeiYmd());
  const [di, setDi] = useState(todayI >= 0 ? todayI : 0);
  const [st, setSt] = useState<TourCheckins | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  /** null＝讀不到（SQL 還沒跑），這時不給上傳 */
  const [photos, setPhotos] = useState<TourPhoto[] | null>(null);
  /** 正在上傳的站：手機上傳要幾秒，按鈕要看得出在動 */
  const [uploading, setUploading] = useState('');
  /** 上傳中先顯示選的照片（本機預覽，不是網址） */
  const [preview, setPreview] = useState('');
  /** 每站自己的上傳結果，顯示在那張卡片上 */
  const [photoMsg, setPhotoMsg] = useState<{ stop: string; ok: boolean; text: string } | null>(null);
  /** 畫面底部的提示：手機上捲到下面時看不到頂端的訊息 */
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (!toast?.ok) return; const t = window.setTimeout(() => setToast(null), 3000); return () => window.clearTimeout(t); }, [toast]);

  /** null＝還沒讀到或 SQL 還沒跑 */
  const [gps, setGps] = useState<TourGpsStatus | null>(null);
  const [gpsErr, setGpsErr] = useState('');

  const load = useCallback(async () => {
    if (canManage) getTourGpsStatus().then(g => { setGps(g); setGpsErr(''); }).catch(e => setGpsErr((e as { message?: string })?.message ?? String(e)));
    getTourPhotos().then(p => { if (p) setPhotos(p); });
    try { setSt(await getTourCheckins()); setErr(''); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [canManage]);
  useEffect(() => { load(); const t = window.setInterval(load, 30000); return () => window.clearInterval(t); }, [load]);

  const errText = (e: unknown) => (e as { message?: string })?.message ?? String(e);
  const run = async (f: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await f(); await load(); if (done) setToast({ ok: true, text: done }); }
    catch (e) { const m = errText(e); await load(); setErr(m); setToast({ ok: false, text: m }); }
    finally { setBusy(false); }
  };

  const pickPhoto = (stop: string) => (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';   // 同一張再選一次也要觸發
    if (!file) return;
    const day = days[di].date;
    const url = URL.createObjectURL(file);
    setUploading(stop); setPreview(url); setPhotoMsg(null);
    uploadTourPhoto(day, stop, file, photos?.find(p => p.day === day && p.stop === stop)?.path)
      .then(async () => { await load(); setPhotoMsg({ stop, ok: true, text: '合照已上傳' }); setToast({ ok: true, text: `「${stop}」合照已上傳` }); })
      .catch(async e => { const m = errText(e); await load(); setPhotoMsg({ stop, ok: false, text: `上傳失敗：${m}。請再試一次` }); setToast({ ok: false, text: `合照上傳失敗：${m}` }); })
      .finally(() => { setUploading(''); setPreview(''); URL.revokeObjectURL(url); });
  };
  const testPhotos = (photos ?? []).filter(p => p.test);

  /** 選中的日期捲到橫列中間（只捲橫向，不動整頁）：1/24 在最右邊，手機上一開始看不到 */
  const pills = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = pills.current, b = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && b) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
  }, [di]);

  const latest = st?.recent[0];
  const d = days[di];
  const gpsMin = gps?.last ? Math.max(0, Math.round((Date.now() - new Date(gps.last.at).getTime()) / 60000)) : null;
  /** 今天到了某站附近、那站還沒按抵達（今天按過就不再提醒） */
  const nearStop = nearStopOf(gps, st);   // 跟後台每頁最上面那條共用同一個判斷

  return (
    <div className={compact ? 'space-y-4 max-w-2xl mb-6' : 'space-y-4 lg:space-y-6 max-w-2xl -mx-1 sm:mx-0 pb-24 lg:pb-0'}>
      {compact ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-gray-800">環島打卡</h2>
          {onOpenFull && <button type="button" onClick={onOpenFull} className="inline-flex items-center gap-1 min-h-[44px] text-sm font-bold text-temple-red">打卡紀錄與設定<ExternalLink className="w-4 h-4" /></button>}
        </div>
      ) : <div>
        <h2 className="text-xl font-bold text-gray-800 hidden lg:block">環島打卡</h2>
        {/* 手機上說明收起來，打開頁面先看到今天的站 */}
        <details>
          <summary className="inline-flex items-center min-h-[44px] text-sm font-bold text-temple-red cursor-pointer">怎麼用？</summary>
          <p className="text-sm text-gray-500">到了一間廟就按「抵達」，環島頁的媽祖會走到那一站，標題下顯示「已抵達」。當天行程走完按「今日行程結束」。</p>
          <p className="text-sm text-gray-500 mt-1">合照每站一張，會公開在環島地圖上，上傳前請先確認照片裡的人都同意。</p>
        </details>
        <a href="/island-tour?preview=1" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 min-h-[44px] text-sm font-bold text-temple-red"><ExternalLink className="w-4 h-4" />測試預覽：看打卡後的地圖</a>
        {todayI < 0 && <p className="text-xs text-gray-400 mt-1">活動還沒開始，現在的打卡和合照都是測試，只有從這個連結、在登入後台的瀏覽器才看得到。</p>}
      </div>}
      {err && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">讀取或寫入失敗：{err}{/function|does not exist|schema cache/i.test(err) ? '（資料庫還沒建好環島打卡，請先執行 SQL）' : ''}</p>}

      {!compact && nearStop && (
        <div className="rounded-xl border-2 border-temple-red bg-red-50 p-4 flex items-center justify-between gap-3" role="status">
          <p className="font-bold text-gray-800">保母車在「{nearStop}」附近，到了嗎？</p>
          <button type="button" disabled={busy} onClick={() => run(() => tourCheckin(nearStop), `已抵達「${nearStop}」`)}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-temple-red text-white font-bold px-5 min-h-[48px] disabled:opacity-40"><Check className="w-4 h-4" />抵達</button>
        </div>
      )}

      <section className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4">
        <div className="relative flex gap-2 overflow-x-auto pb-2 -mx-1 px-1" ref={pills}>
          {days.map((x, i) => (
            <button key={x.date} type="button" onClick={() => setDi(i)} aria-current={i === di}
              className={`shrink-0 rounded-full px-4 min-h-[44px] text-base font-bold border ${i === di ? 'bg-temple-red text-white border-temple-red' : 'bg-white text-gray-700 border-gray-200'}`}>
              {dayText(x)}{i === todayI ? '・今天' : ''}
            </button>
          ))}
        </div>
        <ul className="mt-3 space-y-2">
          {d.stops.map(s => {
            const here = latest?.stop_name === s.name;
            const photo = photos?.find(p => p.day === d.date && p.stop === s.name);
            return (
              <li key={s.name} className={`rounded-xl border p-3 ${here ? 'border-temple-red bg-red-50' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-lg text-gray-800 min-w-0">{s.name}{here && <span className="block text-sm text-temple-red font-normal">目前在這裡・{hm(latest!.checked_at)}</span>}</span>
                  <button type="button" disabled={busy || here} onClick={() => run(() => tourCheckin(s.name), `已抵達「${s.name}」`)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-temple-red text-white text-base font-bold px-5 min-h-[48px] disabled:opacity-40">
                    <Check className="w-5 h-5" />{here ? '已抵達' : '抵達'}
                  </button>
                </div>
                {photos && (() => {
                  const mine = uploading === s.name;
                  const msg = photoMsg?.stop === s.name ? photoMsg : null;
                  const shown = mine ? preview : photo ? tourPhotoUrl(photo.path) : '';
                  const lock = !!uploading || busy;
                  /* 不加 capture：手機才會同時給「拍照」和「照片圖庫」 */
                  const input = <input type="file" accept="image/*" className="sr-only" disabled={lock} onChange={pickPhoto(s.name)} aria-label={`${s.name}${photo ? '更換' : '上傳'}合照`} />;
                  return (
                    <div className="mt-3">
                      {shown ? (
                        <div className="relative rounded-lg overflow-hidden border border-gray-200 bg-gray-100 sm:max-w-sm">
                          <img src={shown} alt={`${s.name}合照`} className={`w-full aspect-[4/3] object-cover ${mine ? 'opacity-60' : ''}`} />
                          {mine && <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white font-bold bg-black/30"><Loader2 className="w-8 h-8 animate-spin" />上傳中，請不要關掉畫面</span>}
                          {!mine && photo?.test && <span className="absolute top-2 left-2 rounded bg-amber-500 text-white text-xs font-bold px-2 py-0.5">測試</span>}
                        </div>
                      ) : (
                        <label className={`flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 min-h-[96px] text-gray-700 font-bold focus-within:ring-2 focus-within:ring-temple-red ${lock ? 'opacity-40' : 'cursor-pointer active:bg-gray-100'}`}>
                          <ImagePlus className="w-7 h-7 text-gray-500" />拍照或選照片上傳
                          <span className="text-xs font-normal text-gray-500">會公開在環島地圖，請先確認照片裡的人都同意</span>
                          {input}
                        </label>
                      )}
                      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-sm font-bold ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.ok ? '✓ ' : ''}{msg.text}</p>}
                      {photo && !mine && (
                        <div className="mt-2 grid grid-cols-2 gap-2 sm:max-w-sm">
                          <label className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white min-h-[44px] text-sm font-bold text-gray-700 focus-within:ring-2 focus-within:ring-temple-red ${lock ? 'opacity-40' : 'cursor-pointer active:bg-gray-100'}`}>
                            <Camera className="w-4 h-4" />更換合照{input}
                          </label>
                          <button type="button" disabled={lock} onClick={() => { if (window.confirm(`刪除「${s.name}」的合照？`)) run(() => deleteTourPhoto(photo), `「${s.name}」合照已刪除`); }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white min-h-[44px] text-sm font-bold text-gray-600 disabled:opacity-40"><Trash2 className="w-4 h-4" />刪除</button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={busy || latest?.stop_name === TOUR_END} onClick={() => run(() => tourCheckin(TOUR_END), '今日行程結束')}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-gray-700 text-gray-800 text-base font-bold min-h-[48px] disabled:opacity-40">
          <Flag className="w-4 h-4" />今日行程結束
        </button>
      </section>

      {!compact && <section className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-gray-800">最近的打卡</h3>
          <button type="button" onClick={load} className="-mr-2 p-3 text-gray-500 hover:text-gray-800" aria-label="重新整理"><RefreshCw className="w-5 h-5" /></button>
        </div>
        {!st?.recent.length ? <p className="text-sm text-gray-400 mt-2">還沒有</p> : (
          <ul className="mt-2 divide-y divide-gray-100">
            {st.recent.slice(0, 10).map(c => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span><span className="text-gray-500 mr-2">{hm(c.checked_at)}</span>{c.stop_name === TOUR_END ? '今日行程結束' : c.stop_name}</span>
                <button type="button" disabled={busy} onClick={() => { if (window.confirm('撤銷這筆打卡？')) run(() => tourCheckinUndo(c.id)); }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg px-3 min-h-[44px] text-gray-500 hover:text-temple-red active:bg-gray-100"><Undo2 className="w-4 h-4" />撤銷</button>
              </li>
            ))}
          </ul>
        )}
      </section>}

      {canManage && <><section className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="font-bold text-gray-800 flex items-center gap-1.5"><MapPin className="w-4 h-4" />保母車 GPS</h3>
        {gpsErr ? <p className="text-sm text-red-700 mt-2">{/function|does not exist|schema cache/i.test(gpsErr) ? '資料庫還沒建好 GPS，請先執行 SQL。' : `讀不到 GPS 狀態：${gpsErr}`}</p> : !gps ? <p className="text-sm text-gray-400 mt-2">讀取中…</p> : (
          <>
            {!gps.last ? <p className="text-sm text-gray-600 mt-2">還沒收到手機的位置。</p> : (
              <div className="mt-2 text-sm text-gray-700 space-y-1">
                <p className={gpsMin! > 60 ? 'text-red-700 font-bold' : ''}>最後回報：{hm(gps.last.at)}（{gpsMin! < 1 ? '剛剛' : gpsMin! < 60 ? `${gpsMin} 分鐘前` : `${Math.floor(gpsMin! / 60)} 小時 ${gpsMin! % 60} 分鐘前，請檢查手機`}）</p>
                {gps.closest && <p>離「{gps.closest.name}」約 {gps.closest.m < 1000 ? `${gps.closest.m} 公尺` : `${(gps.closest.m / 1000).toFixed(1)} 公里`}（直線）</p>}
                {gps.last.batt !== null && <p className={gps.last.batt < 30 ? 'text-red-700 font-bold' : ''}>手機電量 {gps.last.batt}%</p>}
                <p className="text-gray-500">信眾現在看到：{!gps.live || ymdTaipei(gps.live.at) !== ymdTaipei() ? '不顯示位置' : 'near' in gps.live ? `在 ${gps.live.near} 附近` : `前往 ${gps.live.to} 途中`}</p>
              </div>
            )}
            {!compact && <><details className="mt-3">
              <summary className="flex items-center min-h-[44px] text-sm font-bold text-temple-red cursor-pointer">設定車上的手機</summary>
              <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-sm text-gray-700">
                <li>用那支手機安裝免費的 OwnTracks，打開一次，位置權限選「永遠允許」。</li>
                <li>先打開匯入開關（新版預設關閉）：OwnTracks 左上角 <b>i</b> → Settings → 最下面 Remote Control → 打開第一個「Allow external configuration」，跳出警告選同意，再退回地圖。沒開會出現「URI or file configuration not allowed」。</li>
                <li>在那支手機登入後台、回到這一頁，按下面的按鈕，OwnTracks 會問要不要匯入設定，選同意。完成後把剛才的開關關回去。</li>
                <li>手機插著車充，不要把 OwnTracks 滑掉關閉，也不要開省電模式。大約每 15 分鐘回報一次；停不到 15 分鐘的宮廟請按打卡。</li>
              </ol>
              {gps.key && <a href={ownTracksLink(gps.key)} className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg bg-temple-red text-white font-bold px-4 min-h-[48px] w-full sm:w-auto"><Smartphone className="w-4 h-4" />把設定帶進 OwnTracks</a>}
              <p className="text-xs text-gray-500 mt-2">按鈕裡含密碼，不要截圖或轉傳連結。晚上 8 點到早上 5 點、離開住宿地 2 公里內，信眾都看不到位置。位置紀錄 3 天後自動刪除。</p>
            </details>
            {gps.total > 0 && <button type="button" disabled={busy} onClick={() => { if (window.confirm('刪除目前所有的 GPS 位置紀錄？刪掉就救不回來。')) run(tourGpsClear); }}
              className="mt-2 inline-flex items-center gap-1 min-h-[44px] text-sm text-gray-500 hover:text-temple-red"><Trash2 className="w-4 h-4" />清空位置紀錄（{gps.total} 筆）</button>}
            </>}
          </>
        )}
      </section>

      {!compact && <section className="rounded-xl border border-dashed border-gray-300 p-4">
        <p className="text-sm text-gray-500">出發前測試完，把打卡紀錄全部清掉（目前 {st ? st.total : '…'} 筆{testPhotos.length ? `、測試合照 ${testPhotos.length} 張` : ''}）。活動期間上傳的合照不會被清掉。</p>
        <button type="button" disabled={busy} onClick={() => { if (window.confirm('確定清空全部的環島打卡紀錄和測試合照？清掉就救不回來。')) run(async () => { await tourClearAll(); if (photos) await clearTestPhotos(); }); }}
          className="mt-1 inline-flex items-center gap-1 min-h-[44px] text-sm text-red-700 font-bold"><Trash2 className="w-4 h-4" />全部清空</button>
      </section>}</>}

      {toast && (
        <div role={toast.ok ? 'status' : 'alert'} className={`fixed inset-x-3 bottom-4 z-[60] mx-auto max-w-md rounded-xl shadow-lg px-4 py-3 flex items-center gap-3 text-white font-bold ${toast.ok ? 'bg-green-700' : 'bg-red-700'}`}>
          <span className="flex-1">{toast.ok ? '✓ ' : ''}{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="-mr-2 p-2.5" aria-label="關閉提示"><X className="w-6 h-6" /></button>
        </div>
      )}
    </div>
  );
};

export default AdminTourTab;
