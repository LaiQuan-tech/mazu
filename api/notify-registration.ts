// 有人報名就寄一封信到廟方信箱
//
// ── 為什麼需要 ──
// 工作人員還沒有習慣每天開後台（廟方 2026-10-11）。報名資料進了資料庫沒人知道，
// 信眾等不到回電。這支讓每一筆報名立刻變成一封信，推到他們本來就會看的 Gmail。
//
// ── 為什麼由後端寄、前端只送一個 id ──
// 前端手上只有使用者自己填的那份資料，直接把內容送過來等於「誰都能叫這支寄任意內容」，
// 那是一台公開的垃圾信發射器。改成前端只送 `{ table, id }`，**信的內容由這支自己去
// 資料庫撈**——撈不到就不寄，所以寄出去的一定是真的存在的報名。
// 撈取要用 service role key：報名表的 RLS 不讓 anon 讀回自己剛寫的那筆（見 CLAUDE.md）。
//
// ── 一筆訂單只寄一封 ──
// 一次報好幾個人（家人一起點燈、揪團）在廟方眼中是**同一筆訂單**（廟方 2026-10-12）。
// 所以 `id` 收得下一整批：前端多人路徑先不寄，收齊之後一次送過來，這裡合成一封信。
//
// ── 防重送 ──
// 就算有人猜到某筆報名的 UUID，也只能讓廟方收到那一筆的重複通知。再加一道
// 「建立超過 NOTIFY_WINDOW_MIN 分鐘就不寄」：正常流程是寫入後幾秒內呼叫，
// 而要重送就得在十分鐘內不斷打同一個 id，收益極低。
//
// ── 寄信服務用 Resend ──
// 需要 RESEND_API_KEY 與 NOTIFY_TO 兩個環境變數（**都不要加 VITE_ 前綴**，
// 加了會被 Vite 內嵌進前端 JS，等於把金鑰公開——同 VERCEL_DEPLOY_HOOK_URL 的理由）。
// 沒設定時這支回 204 而不是 500：通知失敗絕對不可以讓報名流程看起來壞掉。

interface ResLike {
  status: (code: number) => ResLike;
  json: (body: unknown) => void;
  end?: () => void;
}
interface ReqLike {
  method?: string;
  body?: unknown;
  /** `?domains=1` 的判斷要用。Vercel 的 Node 函式給的是含 query 的路徑 */
  url?: string;
}

/** 允許通知的表。白名單而不是黑名單——日後多一張表要明確加進來才會寄 */
const TABLES: Record<string, { label: string; title: (r: Record<string, any>) => string }> = {
  bookings:                { label: '預約問事', title: r => `${r.name}　${r.type ?? ''}` },
  lamp_registrations:      { label: '點燈登記', title: r => `${r.name}` },
  blessing_registrations:  { label: '祈福活動報名', title: r => `${r.name}　${r.package_name ?? ''}` },
  fahui_registrations:     { label: '法會報名', title: r => `${r.name}　共 NT$${Number(r.total_amount ?? 0).toLocaleString()}` },
  volunteer_registrations: { label: '志工報名', title: r => `${r.name}` },
  volunteer_signups:       { label: '活動志工報名', title: r => `${r.name}　${r.people ?? 1} 位　${r.session_text ?? ''}` },
  donations:               { label: '隨喜捐獻', title: r => `${r.name}　${r.type ?? ''} NT$${Number(r.amount ?? 0).toLocaleString()}` },
  // 緊急祈願：主旨要一眼看出是哪一種急事。這是這幾張表裡唯一「晚一天就沒意義」的
  urgent_prayers:          { label: '緊急祈願', title: r => `${r.name}　${URGENT_KIND[r.kind as string] ?? ''}` },
};

const URGENT_KIND: Record<string, string> = {
  hospital: '手術或住院',
  exam:     '升學考試或考證照',
  memorial: '冥福接引',
};

/** 超過這麼久的紀錄不再寄通知。擋重送，也擋「拿舊 id 一直打」 */
const NOTIFY_WINDOW_MIN = 10;

/** 一封信最多帶幾筆。同一團再多也不會到這個數，這是防灌不是業務限制 */
const MAX_IDS = 50;

/** 信裡要列出來的欄位。刻意不是整列傾倒——地址生日這些在後台看就好 */
const FIELDS: { key: string; label: string }[] = [
  { key: 'name',          label: '姓名' },
  { key: 'phone',         label: '電話' },
  { key: 'type',          label: '項目' },
  { key: 'session_text',  label: '場次' },
  { key: 'people',        label: '人數' },
  { key: 'package_name',  label: '方案' },
  // 遷址護持（donations，type = '遷址護持'）專用。這兩欄只有那一種捐獻有值，
  // 其餘的捐獻是 null 就不會印出來——而廟方第一眼要知道的就是「選了哪一級」。
  { key: 'relocation_plan', label: '遷址方案' },
  { key: 'relocation_tier', label: '級距' },
  { key: 'amount',        label: '金額' },
  { key: 'total_amount',  label: '金額' },
  { key: 'booking_date',  label: '預約日期' },
  { key: 'booking_time',  label: '預約時段' },
  { key: 'notes',         label: '備註' },
  { key: 'source',        label: '報名來源' },
];

const esc = (v: unknown): string => String(v ?? '').slice(0, 200);

/** Resend 的錯誤訊息，遮掉信箱後截短。用途見下方 502 那段的註解 */
const resendReason = (detail: string): string => {
  let msg = detail;
  try {
    const j = JSON.parse(detail) as { message?: string; name?: string };
    msg = String(j.message || j.name || detail);
  } catch { /* 不是 JSON 就用原文 */ }
  return msg.replace(/[\w.+-]+@[\w.-]+\.[\w.-]+/g, '***@***').slice(0, 300);
};

export default async function handler(req: ReqLike, res: ResLike): Promise<void> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey  = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey      = process.env.RESEND_API_KEY;
  const to          = process.env.NOTIFY_TO;
  const from        = process.env.NOTIFY_FROM || '和聖壇網站 <noreply@heshengtan.tw>';

  /**
   * GET ＝自我檢查：**只回「設了沒」的布林值，不回任何內容**。
   * 設定這支要跨 Vercel 與 Supabase 兩個後台、四個變數，漏一個的症狀都是
   * 「信沒來」，從外面完全看不出是漏哪一個（2026-10-11 第一次設定就卡在這）。
   * 布林值本身沒有洩漏風險，但省掉的是一來一回的猜測。
   */
  if ((req.method || 'GET').toUpperCase() === 'GET') {
    /**
     * `?domains=1` ＝再往下問一層：**Resend 自己認為哪一筆 DNS 還沒過**。
     * 「網域沒驗證」這句話對廟方沒有可執行性——要知道的是「少哪一筆、要填什麼」。
     * 回傳的都是本來就該公開的 DNS 記錄與狀態，沒有金鑰也沒有信箱。
     * 另外做成要帶參數才查，一般的自我檢查就不必每次都打 Resend 一次。
     */
    /**
     * `?email=<id>` ＝查某一封信的投遞結果。id 由寄送成功時的回應給。
     * 收件者遮掉——這支是公開端點。
     */
    let 投遞 : unknown;
    const mid = /[?&]email=([0-9a-f-]{36})/i.exec(String((req as { url?: string }).url ?? ''))?.[1];
    if (apiKey && mid) {
      try {
        const e = await fetch(`https://api.resend.com/emails/${mid}`, {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        const j = await e.json() as { last_event?: string; created_at?: string; subject?: string; to?: string[] };
        投遞 = e.ok
          ? { 狀態: j.last_event, 主旨: j.subject, 寄出時間: j.created_at, 收件者數: (j.to ?? []).length }
          : { error: `Resend 回 ${e.status}` };
      } catch { 投遞 = { error: '查詢失敗' }; }
    }

    let 網域 : unknown;
    if (apiKey && /(?:^|[?&])domains=1(?:&|$)/.test(String((req as { url?: string }).url ?? ''))) {
      try {
        const d = await fetch('https://api.resend.com/domains', {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        type Rec = { type?: string; name?: string; value?: string; status?: string; priority?: number };
        type Dom = { id?: string; name?: string; status?: string; region?: string; records?: Rec[] };
        const j = await d.json() as { data?: Dom[] };
        const slim = (x: Dom) => ({
          name: x.name, status: x.status, region: x.region,
          // 值要完整才貼得進 GoDaddy（DKIM 那串兩百多字）。都是本來就要公開的 DNS 記錄
          records: (x.records ?? []).map(r => ({
            type: r.type, name: r.name, priority: r.priority, status: r.status,
            value: String(r.value ?? '').slice(0, 500),
          })),
        });
        if (!d.ok) {
          網域 = { error: `Resend 回 ${d.status}` };
        } else {
          // 清單不含 records，要逐一再問。只問還沒過的那個——已驗證的不需要對 DNS
          網域 = await Promise.all((j.data ?? []).map(async x => {
            if (x.status === 'verified' || !x.id) return slim(x);
            try {
              const one = await fetch(`https://api.resend.com/domains/${x.id}`, {
                headers: { Authorization: `Bearer ${apiKey}` },
              });
              return slim(one.ok ? await one.json() as Dom : x);
            } catch { return slim(x); }
          }));
        }
      } catch { 網域 = { error: '查詢失敗' }; }
    }
    res.status(200).json({
      ok: true,
      ...(投遞 ? { 投遞 } : {}),
      ...(網域 ? { 網域 } : {}),
      設定狀態: {
        VITE_SUPABASE_URL: !!supabaseUrl,
        SUPABASE_SERVICE_ROLE_KEY: !!serviceKey,
        RESEND_API_KEY: !!apiKey,
        NOTIFY_TO: !!to,
        NOTIFY_FROM: process.env.NOTIFY_FROM ? '自訂' : `預設（${from}）`,
      },
      就緒: !!(supabaseUrl && serviceKey && apiKey && to),
    });
    return;
  }

  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.status(405).json({ ok: false, error: '只接受 GET（檢查）或 POST（寄送）' });
    return;
  }

  // 還沒設定好就安靜跳過。報名已經寫進資料庫了，通知寄不出去不是信眾的問題
  if (!supabaseUrl || !serviceKey || !apiKey || !to) {
    res.status(204).json({ ok: true, skipped: 'not configured' });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) as
    { table?: string; id?: string | string[] } | undefined;
  const table = body?.table ?? '';
  const spec  = TABLES[table];
  // 上限擋的是「一次塞一千個 id 進來」，不是正常的報名——實際最多就是一團的人數
  const ids = (Array.isArray(body?.id) ? body!.id as string[] : [body?.id ?? ''])
    .filter(x => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x))
    .slice(0, MAX_IDS);
  if (!spec || ids.length === 0) {
    res.status(400).json({ ok: false, error: '參數不正確' });
    return;
  }

  try {
    // service role 繞過 RLS。一次把整團撈回來，依報名順序排（名單順序＝填表順序）
    const load = async (t: string, extra = ''): Promise<Record<string, any>[]> => {
      const r = await fetch(
        `${supabaseUrl}/rest/v1/${t}?id=in.(${ids.join(',')})${extra}&order=created_at.asc,id.asc&limit=${MAX_IDS}`,
        { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
      );
      const got = r.ok ? await r.json() : [];
      return Array.isArray(got) ? got : [];
    };
    // 法會報名單併在 blessing_registrations（entries 有值）；還沒搬走的才在舊表。理由同 notify-confirm
    let all: Record<string, any>[] = [];
    if (table === 'fahui_registrations') {
      all = (await load('blessing_registrations', '&entries=not.is.null'))
        .map(x => ({ ...x, contact_gender: x.gender, contact_birth_date: x.birth_date, contact_zodiac: x.zodiac }));
      if (all.length === 0) all = await load(table);
    } else {
      all = (await load(table)).filter(x => table !== 'blessing_registrations' || x.entries == null);
    }
    // 太舊的不寄。整批裡混進舊 id 時只丟掉那幾筆，不要讓整團都收不到通知
    const rows = all.filter(x => {
      const t = Date.parse(x.created_at ?? '');
      return Number.isNaN(t) || Date.now() - t <= NOTIFY_WINDOW_MIN * 60000;
    });
    if (all.length === 0) {
      // 查無此筆＝不是真的報名，不寄
      res.status(404).json({ ok: false, error: '查無此筆' });
      return;
    }
    if (rows.length === 0) {
      res.status(409).json({ ok: false, error: '這筆太舊了，不再通知' });
      return;
    }

    const row = rows[0];
    const fieldLines = (x: Record<string, any>): string[] => FIELDS
      .filter(f => x[f.key] !== null && x[f.key] !== undefined && String(x[f.key]).trim() !== '')
      .map(f => `${f.label}：${esc(x[f.key])}`);
    const when = new Date(Date.parse(row.created_at ?? '') || Date.now())
      .toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' });

    // 一個人就照原樣；多人是同一筆訂單，列成一張名單而不是把信拆成好幾封
    const 多人 = rows.length > 1;
    const 標題 = 多人 ? `${esc(row.name)} 等 ${rows.length} 人` : esc(spec.title(row));
    const text = [
      `【${spec.label}】${標題}`,
      '',
      ...(多人
        ? rows.flatMap((x, i) => [`${i + 1}. ${esc(x.name)}`, ...fieldLines(x).map(l => `   ${l}`), ''])
        : fieldLines(row)),
      `報名時間：${when}`,
      '',
      '— 完整資料請到後台查看 —',
      'https://heshengtan.tw/?admin=1',
    ].join('\n');

    const send = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json',
        // 同一筆報名 24 小時內只寄一次：這支是公開端點，拿同一個 id 狂打會把寄信額度用完
        'Idempotency-Key': `notify-${table}-${row.id}`,
      },
      // 主旨要讓人在手機通知列上就看得懂是哪一種、誰報的
      body: JSON.stringify({ from, to: to.split(',').map(s => s.trim()), subject: `[和聖壇] ${spec.label}　${標題}`, text }),
    });
    // 409＝這一筆已經寄過（或正在寄），不是失敗
    if (send.status === 409) { res.status(200).json({ ok: true, skipped: '已通知過' }); return; }
    if (!send.ok) {
      const detail = await send.text();
      console.error('notify send failed', send.status, detail.slice(0, 300));
      // 把 Resend 說的原因帶回來。**不這樣做就只剩「信沒來」三個字**：
      // 真正的訊息只進 Vercel 的函式 log，而廟方不會去翻那裡，我也未必有權限看
      // （2026-10-11 第一次設定就卡在這，前後猜了兩輪）。
      // 信箱一律遮掉——這支是公開端點，Resend 的沙盒錯誤會把帳號信箱寫在訊息裡。
      res.status(502).json({ ok: false, error: '寄送失敗', 原因: resendReason(detail) });
      return;
    }
    // 回傳 Resend 的信件 id：**「Resend 收下了」不等於「Gmail 收到了」**。
    // 拿這個 id 去 `?email=<id>` 才看得到真正的投遞結果（delivered／bounced／complained）。
    const sent = await send.json().catch(() => ({})) as { id?: string };
    res.status(200).json({ ok: true, id: sent.id });
  } catch (e) {
    console.error('notify error', e);
    res.status(500).json({ ok: false, error: '通知失敗' });
  }
}
