// Supabase 保活：由 Vercel Cron 每天呼叫一次。
// 免費方案的 Supabase 專案閒置數日會自動暫停，屆時所有請求變 521，
// 報名表會「靜默停擺」（頁面正常但資料全部抓不到）。每天打一次真實的資料庫查詢即可保持活躍。
//
// 用既有的 SECURITY DEFINER RPC（anon 可呼叫、且會真的查資料庫），
// 不用單純的健康檢查端點——那不一定算資料庫活動。

//
// 另外兼收環島保母車的 GPS（Vercel Hobby 最多 12 支函式，api/ 已滿，所以共用這支）：
// 手機 OwnTracks（HTTP 模式）POST 到 /api/tour-gps → vercel.json 轉到這裡 ?job=tour-gps。
// 密碼由資料庫的 tour_gps_push() 核對（app_secrets 的 tour_gps_key），這裡不存、不記錄密碼與位置。

const env = () => ({
  url: (process.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  key: (process.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
});
const rpc = (url: string, key: string, fn: string, body: unknown) => fetch(`${url}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** OwnTracks 收到 2xx 才當作送達；其他狀態會留著之後重送，所以「資料不能用」也要回 200 */
async function tourGps(req: any, res: any): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }
  const { url, key } = env();
  if (!url || !key) { res.status(500).json({ error: 'missing env' }); return; }
  const auth = String(req.headers?.authorization ?? '');
  const pass = auth.startsWith('Basic ') ? Buffer.from(auth.slice(6), 'base64').toString('utf8').split(':').slice(1).join(':') : '';
  if (!pass) { res.status(401).json({ error: 'unauthorized' }); return; }
  let b: any = req.body;
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  // 手機還會送 status、waypoint 之類的訊息，只收位置
  if (!b || b._type !== 'location' || ![b.lat, b.lon, b.tst].every(Number.isFinite)) { res.status(200).json([]); return; }
  const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
  try {
    const r = await rpc(url, key, 'tour_gps_push', {
      p_key: pass, p_at: new Date(b.tst * 1000).toISOString(), p_lat: b.lat, p_lon: b.lon, p_acc: int(b.acc), p_batt: int(b.batt),
    });
    if (r.ok) { res.status(200).json([]); return; }
    const e = await r.json().catch(() => null) as { message?: string } | null;
    if (e?.message === 'bad key') { res.status(401).json({ error: 'unauthorized' }); return; }
    res.status(503).json({ error: 'store failed', status: r.status });
  } catch { res.status(503).json({ error: 'store failed' }); }
}

export default async function handler(req: any, res: any): Promise<void> {
  if (req?.query?.job === 'tour-gps') { await tourGps(req, res); return; }
  const { url, key } = env();

  if (!url || !key) {
    res.status(500).json({ ok: false, error: 'missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY' });
    return;
  }

  const startedAt = Date.now();
  try {
    const r = await rpc(url, key, 'get_booking_session_counts', {});
    // 環島結束、手機不再回報後，舊的 GPS 位置靠這裡刪（SQL 沒建時會失敗，不影響保活）
    await rpc(url, key, 'tour_gps_cleanup', {}).catch(() => null);
    const ms = Date.now() - startedAt;
    // 521 = 專案已被暫停（此時仍回報，方便從 Vercel 的 cron 紀錄看出異常）
    res.status(r.ok ? 200 : 502).json({ ok: r.ok, supabaseStatus: r.status, ms });
  } catch (e) {
    res.status(502).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
}
