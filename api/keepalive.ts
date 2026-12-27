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

// 環島頁的 HTML 也由這支出（2026-12-28 廟方：分享到 LINE／臉書時要看到當天進度與合照；合照也要寫進網頁，搜尋與 AI 才讀得到）。
// vercel.json 把 /island-tour 轉到 ?job=tour-page：拿預渲染好的 /island-tour.html，有合照時換掉分享圖與說明、在 noscript 補上每日合照。
// 還沒有合照（出發前）或任何一步失敗，就原樣回傳；連靜態檔都拿不到才轉址到 /island-tour.html。CDN 快取 5 分鐘。
const TOUR_START = Date.UTC(2027, 0, 3);
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
const dayNo = (ymd: string) => Math.round((Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) - TOUR_START) / 86_400_000) + 1;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
type TourPhoto = { day: string; stop: string; path: string; test?: boolean };

/** 換掉一個 meta 的 content；找不到就不動（寧可維持原本的分享圖，也不要整頁失敗） */
const setMeta = (html: string, attr: string, name: string, value: string) =>
  html.replace(new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`), (_m, a, b) => a + esc(value) + b);

export function withTourPhotos(html: string, photos: TourPhoto[], supaUrl: string): string {
  const ok = photos.filter(p => p && !p.test && /^\d{4}-\d{2}-\d{2}$/.test(p.day) && /^tour\/[0-9a-f-]{36}\.jpg$/.test(p.path) && typeof p.stop === 'string');
  if (!ok.length) return html;
  const src = (p: TourPhoto) => `${supaUrl}/storage/v1/object/public/site-images/${p.path}`;
  const last = ok[ok.length - 1];   // 資料庫照日期、上傳時間排好
  const n = dayNo(last.day);
  const title = `承心環島第 ${n} 天｜${last.stop}｜和聖壇`;
  const lead = `第 ${n} 天（${md(last.day)}），和聖壇媽祖來到${last.stop}。一起看媽祖走到哪裡。`;
  let out = html;
  for (const [attr, name, v] of [
    ['property', 'og:title', title], ['name', 'twitter:title', title],
    ['property', 'og:description', lead], ['name', 'twitter:description', lead],
    ['property', 'og:image', src(last)], ['name', 'twitter:image', src(last)],
    ['property', 'og:image:alt', `和聖壇與${last.stop}的合照`],
    // 臉書以 og:url 當快取的鍵：帶上日期，每天的預覽才會重抓（canonical 維持乾淨網址，見 ShareTour 的 ?d=）
    ['property', 'og:url', `https://heshengtan.tw/island-tour?d=${last.day.replace(/-/g, '')}`],
  ] as const) out = setMeta(out, attr, name, v);
  // 合照尺寸不固定，原本寫的 1200×630 是路線圖的，留著會讓預覽裁錯
  out = out.replace(/\s*<meta property="og:image:(width|height)" content="\d+" \/>/g, '');
  // noscript 補上每日合照（新的一天在前）
  const days = [...new Set(ok.map(p => p.day))].sort().reverse();
  const block = `<h2 style="font-size:1.25rem;margin:2rem 0 .5rem">每日合照</h2>` + days.map(d =>
    `<h3 style="font-size:1.05rem;margin:1.25rem 0 .5rem">第 ${dayNo(d)} 天（${md(d)}）</h3>` +
    ok.filter(p => p.day === d).map(p =>
      `<figure style="margin:0 0 1rem"><img src="${esc(src(p))}" alt="${esc(`和聖壇與${p.stop}的合照（${md(d)}）`)}" loading="lazy" style="max-width:100%;height:auto" /><figcaption>${esc(p.stop)}</figcaption></figure>`).join('')).join('');
  const end = out.indexOf('</noscript>');
  const at = end < 0 ? -1 : out.lastIndexOf('</div>', end);
  if (at > 0) out = out.slice(0, at) + block + out.slice(at);
  return out;
}

async function tourPage(req: any, res: any): Promise<void> {
  const host = String(req.headers?.['x-forwarded-host'] ?? req.headers?.host ?? 'heshengtan.tw').split(',')[0].trim();
  let html = '';
  try {
    const r = await fetch(`https://${host}/island-tour.html`);
    if (!r.ok) throw new Error(String(r.status));
    html = await r.text();
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/island-tour.html');
    res.status(302).end();
    return;
  }
  try {
    const { url, key } = env();
    const r = await rpc(url, key, 'get_tour_photos', {});
    const photos = r.ok ? await r.json() : null;
    if (Array.isArray(photos)) html = withTourPhotos(html, photos as TourPhoto[], url);
  } catch { /* 讀不到合照就用原本的頁面 */ }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  res.status(200).send(html);
}

export default async function handler(req: any, res: any): Promise<void> {
  if (req?.query?.job === 'tour-gps') { await tourGps(req, res); return; }
  if (req?.query?.job === 'tour-page') { await tourPage(req, res); return; }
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
