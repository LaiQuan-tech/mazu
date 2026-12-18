import { createClient } from '@supabase/supabase-js';
import { notifyRegistration } from './notifyRegistration';

/**
 * 產生一個 UUID。
 *
 * **不要直接用 `crypto.randomUUID()`**：它要 Safari 15.4（2022-03）以上才有，
 * 而本站的信眾以長者居多、舊手機比例不低。2026-10-11 把 id 改成客戶端先產之後，
 * 這個函式落在**六個報名表的必經路徑**上——沒有退路的話，舊機子會在按下送出時
 * 丟 TypeError，整筆報名失敗而且畫面上看起來只是「送不出去」。
 * 退路用 `getRandomValues`（支援度遠高於 randomUUID）照 RFC 4122 v4 組字串。
 */
export const newUuid = (): string => {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;   // 版本 4
  b[8] = (b[8] & 0x3f) | 0x80;   // variant 10xx
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
import type { DevoteeOverride } from './devoteeRoster';
import type { LampChoices } from './lampChoice';
import { AboutSection, AboutSectionData, AboutFacts, HomeVideo, DeityFeast, DeityFeastData, FaqItem, FaqItemData, DonationTypeRecord, DonationTypeData, SiteInfo, SectionPage, RelocationPlan, RelocationPlanData, RelocationPlanRow, RelocationHome, AnalyticsSettings, SocialSettings, SOCIAL_KEYS, BlessingAddon, BlessingEventData, BlessingEventPackage, BlessingEventRecord, BlessingOffering, BlessingRegistrationData, BlessingRegistrationRecord, BlessingStatus, ClaimedOffering, BookingData, BookingRecord, BookingSessionData, BookingSessionRecord, BookingStatus, BulletinData, BulletinRecord, DeityData, DeityRecord, DonationData, DonationRecord, DonationStatus, FahuiRegistrationRecord, FahuiReconcilePatch, VolunteerRegistrationRecord, HallData, HallRecord, HeroSlideRecord, LampRegistrationData, LampRegistrationRecord, LampRegistrationStatus, LampServiceConfig, LampServiceConfigData, MemberContact, MemberContactData, MemberProfileRecord, ProfileData, RegistrationData, RegistrationRecord, RegularSession, RegularSessionData, RepairProject, ShowerTruckLocation, ShowerTruckAdmin, RepairProjectData, ScriptureVerseData, ScriptureVerseRecord, SharedEntryData, SharedEntryRecord, SharedServiceType, SharedSessionConfig, SharedSessionData, SharedSessionRecord, SiteImageRecord, SiteImageSection, UrgentPrayerData, UrgentPrayerKind, UrgentPrayerRecord, ZodiacSign } from '../types';
import { UrgentPrayerStatus } from '../types';
import { getSource } from './attribution';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ─── Bookings ────────────────────────────────────────────────────────────────

/**
 * 多人送出時用的選項。
 * `notify: false` ＝這一筆屬於某張訂單的一部分，**先不要寄信**；
 * 呼叫端收齊全部的 id 之後整批寄一封（見 services/notifyRegistration.ts 檔頭）。
 */
export interface SubmitOptions {
  notify?: boolean;
  /**
   * 覆寫這一筆的「報名來源」（`source` 欄，UTM 那一組，不是參與管道）。
   *
   * **後台代為報名一定要帶**（值為 `admin/line`）。不帶的話 `getSource()` 會回
   * `direct`——然後「流量來源」那一頁會告訴廟方「很多人自己直接找上門」，
   * 而實際上是工作人員一筆一筆手動加的。那個數字會被拿來判斷要不要繼續投廣告，
   * 標錯等於拿錯的數字做決定。
   */
  source?: string;
}

/**
 * 把資料庫裡的點燈／祈福狀態折成現行的三個值。
 *
 * ── 為什麼折在讀取端 ──
 * 2026-10-13 之前存的是「處理進度」那一組（`待處理`／`待確認`／`已確認`／`已完成`），
 * 現在講的是收款（`待匯款`／`已收款`／`已取消`，見 types.ts 的註解）。
 * `registration_email.sql` 會把舊資料更新過來，但**不可以假設那支已經跑過**
 * ——廟方後台那顆「重新發布」隨時可能讓程式比 migration 先上線。
 * 折在這裡，後面每一個消費者（徽章、篩選、待辦數字、統計、匯出）就都只看得到新值，
 * **不必各自記得有舊值這件事**；散在各處比對兩組字串，遲早有一處漏掉。
 *
 * `已完成` 折成 `已收款`：那是廟方從來沒在用的狀態，而真的有這個值的紀錄
 * 必然是收過款才會被標的。折成「已收款」是這批資料唯一說得通的解釋。
 */
const LEGACY_PAY_STATUS: Record<string, string> = {
  '待處理': '待匯款',   // 點燈舊值
  '待確認': '待匯款',   // 祈福舊值
  '已確認': '已收款',
  '已完成': '已收款',   // 點燈舊值，廟方未使用
};

const normalizeLampStatus = (raw: unknown): LampRegistrationStatus => {
  const v = String(raw ?? '');
  const mapped = LEGACY_PAY_STATUS[v] ?? v;
  return (Object.values(LampRegistrationStatus) as string[]).includes(mapped)
    ? (mapped as LampRegistrationStatus)
    // 認不出來就當成還沒收款：寧可讓廟方多看一眼，也不要把一筆沒收到錢的當成收到了
    : LampRegistrationStatus.PENDING;
};

/**
 * 捐獻的狀態在資料庫裡有兩種寫法（2026-11-17 查線上資料：`pending` 4 筆、`待匯款` 1 筆）。
 * `pending` 是那一欄**原本就有的預設值**——donation_payment_status.sql 用的是 ADD COLUMN IF NOT EXISTS，
 * 欄位早就存在、預設值沒被換掉，而 submitDonation 又沒有明寫 status，於是每一筆新捐款都是英文的 pending。
 * 後台紅點與捐獻清單比對的是中文列舉，英文那幾筆就整個漏掉（收入管理是用「不是已收款也不是已取消」判斷，所以剛好沒漏）。
 * 讀取端折成中文；NULL 維持 undefined（從未核對過，不是「還沒收到」）。
 */
const normalizeDonationStatus = (raw: unknown): DonationStatus | undefined => {
  if (raw == null || raw === '') return undefined;
  const v = String(raw);
  const mapped = ({ pending: '待匯款', paid: '已收款', cancelled: '已取消' } as Record<string, string>)[v] ?? v;
  return (Object.values(DonationStatus) as string[]).includes(mapped) ? (mapped as DonationStatus) : DonationStatus.PENDING;
};

const normalizeBlessingStatus = (raw: unknown): BlessingStatus => {
  const v = String(raw ?? '');
  const mapped = LEGACY_PAY_STATUS[v] ?? v;
  return (Object.values(BlessingStatus) as string[]).includes(mapped)
    ? (mapped as BlessingStatus)
    : BlessingStatus.PENDING;
};

/**
 * 報名送出用的 insert：遇到「這個欄位不存在」就把選填欄位拿掉再試一次。
 *
 * ── 為什麼需要 ──
 * 這是報名的送出路徑，**擋下來的那一刻就是一筆報名沒了**。而資料庫的欄位是
 * 由人在 Supabase 後台手動跑 migration 加上去的（本專案所有 DDL 都是這樣），
 * 程式與資料庫之間必然有一段時間差——而且那不是「幾分鐘」的事：廟方後台那顆
 * 「重新發布」會從 git 重建正式站，**程式隨時可能比 migration 先上線**。
 * 那段時間裡，少一個**選填**欄位就讓四個表單全部送不出去，代價完全不成比例。
 *
 * 所以：必填欄位照常拋錯（那是真的壞了），選填欄位遇到 schema 不符就捨棄重試。
 * 捨棄的後果只是那個人收不到確認信／感謝信，而不是報不了名。
 *
 * PostgREST 回的是 `PGRST204`（Could not find the 'x' column ... in the schema
 * cache）。訊息也一起比對，因為 supabase-js 不同版本帶的欄位不一樣。
 *
 * ── `fallback`：值被 CHECK 擋下來時改寫成舊值 ──
 * 2026-10-13 點燈／祈福的狀態值從「處理進度」改成收款（`待處理`→`待匯款`）。
 * **如果那兩張表上有 CHECK 限制住舊的那組值，新值會讓每一筆報名都送不出去**
 * ——而 status 是必填的，捨棄不掉。這兩張表是在 Supabase 後台手動建的、
 * repo 裡沒有 CREATE TABLE，所以**從程式這邊看不出來到底有沒有那個 CHECK**。
 * 既然看不出來就不要賭：遇到 23514（check violation）改用舊值再送一次，
 * 讀取端的 `normalizeLampStatus()` 會把它折回來，畫面完全一致。
 * `lamp_blessing_payment_status.sql` 跑過之後這條路就再也不會走到，
 * 屆時可以連同這個參數一起刪掉。
 */
const insertOptional = async (
  table: string,
  row: Record<string, unknown>,
  optional: string[],
  fallback?: Record<string, unknown>,
): Promise<void> => {
  const { error } = await supabase.from(table).insert([row]);
  if (!error) return;
  const text = `${error.code ?? ''} ${error.message ?? ''}`;

  // 值被 CHECK 擋下來（23514）：改寫成舊值再送一次。理由見上面的 fallback 說明
  if (fallback && /23514/.test(text)) {
    console.warn(`${table}: 新的狀態值被資料庫的 CHECK 擋下來，改用舊值送出`
      + '（請執行 supabase/migrations/lamp_blessing_payment_status.sql）');
    const legacy = await supabase.from(table).insert([{ ...row, ...fallback }]);
    if (!legacy.error) return;
    console.error(`Error inserting into ${table} (legacy status):`, legacy.error);
    throw legacy.error;
  }

  const schemaMiss = /PGRST204/.test(text) || /schema cache|column .* does not exist/i.test(text);
  /**
   * **只捨棄錯誤訊息真的指名的那幾欄。**
   * 不比對名字就等於「schema 一有問題就把選填欄位全丟掉再送」——
   * 真正缺的若是必填欄位（表根本沒建、或改了欄位名），第二次照樣失敗，
   * 但錯誤訊息已經換成第二次那個，查起來會指向錯的方向。
   */
  /**
   * **一輪只退一欄是不夠的，要一直退到送得出去為止**（2026-10-23 修）。
   * PostgREST 的 PGRST204 一次只指名**一個**欄位，所以原本「退一次就放棄」的寫法
   * 在「資料庫同時缺兩欄以上」時必然失敗——遷址護持一口氣加了
   * `birth_date`／`relocation_plan`／`relocation_tier` 三欄，migration 還沒跑的話
   * 整張表單會整個送不出去，而這支函式存在的理由正好就是不要發生那件事。
   * 在那之前只有 `email` 一欄是選填的，所以這個缺陷一直沒有顯現。
   * 迴圈上限就是選填欄位的數目：每一輪至少刪掉一欄，不會空轉。
   */
  let attempt: Record<string, unknown> = row;
  let last = error;
  const dropped: string[] = [];
  for (let i = 0; i < optional.length; i++) {
    const t = `${last.code ?? ''} ${last.message ?? ''}`;
    const miss = /PGRST204/.test(t) || /schema cache|column .* does not exist/i.test(t);
    /**
     * **只捨棄錯誤訊息真的指名的那幾欄。**
     * 不比對名字就等於「schema 一有問題就把選填欄位全丟掉再送」——
     * 真正缺的若是必填欄位（表根本沒建、或改了欄位名），第二次照樣失敗，
     * 但錯誤訊息已經換成第二次那個，查起來會指向錯的方向。
     */
    const named = optional.filter(k =>
      !dropped.includes(k) && (t.includes(`'${k}'`) || new RegExp(`\\b${k}\\b`).test(t)));
    if (!miss || named.length === 0) break;
    attempt = { ...attempt };
    named.forEach(k => { delete attempt[k]; dropped.push(k); });
    const again = await supabase.from(table).insert([attempt]);
    if (!again.error) {
      console.warn(`${table}: 資料庫還沒有 ${dropped.join('／')} 欄位，這一筆先不帶那幾欄送出`
        + '（請執行 supabase/migrations/ 底下對應的那一支）');
      return;
    }
    last = again.error;
  }
  console.error(`Error inserting into ${table}:`, last);
  throw last;
};

export const submitBooking = async (data: BookingData, opts?: SubmitOptions): Promise<string> => {
  // id 客戶端先產：anon 只有 INSERT 權限、不能 .select() 讀回，
  // 而報名成功要通知廟方信箱就得知道是哪一筆（見 services/notifyRegistration.ts）
  const id = newUuid();
  await insertOptional('bookings', {
    id,
    name: data.name,
    phone: data.phone,
    gender: data.gender || null,
    birth_date: data.birthDate,
    zodiac: data.zodiac || null,
    address: data.address || null,
    contact_label: data.contactLabel || null,
    booking_date: data.bookingDate,
    booking_time: data.bookingTime,
    session_id: data.sessionId || null,
    type: data.type,
    notes: data.notes || null,
    status: BookingStatus.PENDING,
    email: data.email?.trim() || null,
    source: opts?.source ?? getSource(),
  }, ['email']);
  if (opts?.notify !== false) notifyRegistration('bookings', id);
  return id;
};

export const getBookings = async (): Promise<BookingRecord[]> => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching bookings:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    gender: row.gender || undefined,
    birthDate: row.birth_date,
    zodiac: row.zodiac as ZodiacSign | undefined,
    address: row.address || undefined,
    contactLabel: row.contact_label || undefined,
    bookingDate: row.booking_date,
    bookingTime: row.booking_time,
    sessionId: row.session_id || undefined,
    type: row.type,
    notes: row.notes,
    status: row.status as BookingStatus,
    divineMessage: row.divine_message || undefined,
    createdAt: row.created_at,
    source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
    email: row.email || undefined,
    confirmSentAt: row.confirm_sent_at || undefined,
  }));
};

export const updateBookingDivineMessage = async (id: string, message: string): Promise<boolean> => {
  const { error } = await supabase.from('bookings').update({ divine_message: message }).eq('id', id);
  if (error) throw error;
  return true;
};

export const updateBookingStatus = async (id: string, status: BookingStatus): Promise<boolean> => {
  const { error } = await supabase
    .from('bookings')
    .update({ status })
    .eq('id', id);

  if (error) {
    console.error('Error updating booking status:', error);
    throw error;
  }
  return true;
};

// ─── Booking Sessions ─────────────────────────────────────────────────────────

export const getBookingSessions = async (activeOnly = true): Promise<BookingSessionRecord[]> => {
  let query = supabase
    .from('booking_sessions')
    .select('*')
    .order('session_date', { ascending: true })
    .order('session_time', { ascending: true });
  if (activeOnly) {
    // 前台只顯示今天（含）以後的場次，過期場次不可再報名
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    query = query.eq('is_active', true).gte('session_date', today);
  }
  const { data, error } = await query;
  if (error) { console.error('Error fetching booking sessions:', error); throw error; }
  return (data || []).map(r => ({
    id: r.id,
    sessionDate: r.session_date,
    sessionTime: r.session_time,
    maxSlots: r.max_slots,
    isActive: r.is_active,
    createdAt: r.created_at,
  }));
};

export const getBookingCountsBySession = async (): Promise<Record<string, number>> => {
  // 走 SECURITY DEFINER RPC：RLS 收緊後 anon 不可直接讀 bookings，只回傳統計數
  const { data, error } = await supabase.rpc('get_booking_session_counts');
  if (error) { console.error('Error fetching booking counts:', error); return {}; }
  const counts: Record<string, number> = {};
  (data || []).forEach((r: { session_id: string; cnt: number }) => {
    counts[r.session_id] = Number(r.cnt);
  });
  return counts;
};

export const createBookingSession = async (data: BookingSessionData): Promise<BookingSessionRecord> => {
  const { data: row, error } = await supabase
    .from('booking_sessions')
    .insert([{ session_date: data.sessionDate, session_time: data.sessionTime, max_slots: data.maxSlots, is_active: data.isActive }])
    .select()
    .single();
  if (error) { console.error('Error creating booking session:', error); throw error; }
  return { id: row.id, sessionDate: row.session_date, sessionTime: row.session_time, maxSlots: row.max_slots, isActive: row.is_active, createdAt: row.created_at };
};

export const updateBookingSession = async (id: string, updates: Partial<BookingSessionData>): Promise<boolean> => {
  const payload: any = {};
  if (updates.sessionDate !== undefined) payload.session_date = updates.sessionDate;
  if (updates.sessionTime !== undefined) payload.session_time = updates.sessionTime;
  if (updates.maxSlots !== undefined) payload.max_slots = updates.maxSlots;
  if (updates.isActive !== undefined) payload.is_active = updates.isActive;
  const { error } = await supabase.from('booking_sessions').update(payload).eq('id', id);
  if (error) { console.error('Error updating booking session:', error); throw error; }
  return true;
};

export const deleteBookingSession = async (id: string): Promise<boolean> => {
  const { error } = await supabase.from('booking_sessions').delete().eq('id', id);
  if (error) { console.error('Error deleting booking session:', error); throw error; }
  return true;
};

// ─── Donations ───────────────────────────────────────────────────────────────

export const submitDonation = async (data: DonationData, opts?: SubmitOptions): Promise<string> => {
  const id = newUuid();
  await insertOptional('donations', {
    id,
    name: data.name,
    phone: data.phone,
    gender: data.gender || null,
    address: data.address || null,
    contact_label: data.contactLabel || null,
    amount: data.amount,
    type: data.type,
    notes: data.notes || null,
    repair_project_id:   data.repairProjectId   || null,
    repair_project_name: data.repairProjectName || null,
    birth_date:      data.birthDate      || null,
    relocation_plan: data.relocationPlan || null,
    relocation_tier: data.relocationTier || null,
    email: data.email?.trim() || null,
    // 明寫，不要靠資料庫的預設值：那個預設是英文的 'pending'（見 normalizeDonationStatus）
    status: DonationStatus.PENDING,
    source: getSource(),
  }, ['email', 'birth_date', 'relocation_plan', 'relocation_tier', 'status']);
  if (opts?.notify !== false) notifyRegistration('donations', id);
  return id;
};

/** 後台：改捐獻的收款狀態（財務頁用）。
 *  **寄信不在這裡**：捐獻的感謝信是送出當下就寄的，與收款核對無關
 *  （廟方 2026-10-30 決定維持原樣）。 */
export const updateDonationStatus = async (id: string, status: DonationStatus): Promise<void> => {
  const { error } = await supabase.from('donations').update({ status }).eq('id', id);
  if (error) {
    console.error('Error updating donation status:', error);
    throw error;
  }
};

/** 資料表的一列 → DonationRecord。刪除紀錄（deleted_registrations.data）也用這一支還原 */
export const mapDonationRow = (row: any): DonationRecord => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    gender: row.gender || undefined,
    address: row.address || undefined,
    contactLabel: row.contact_label || undefined,
    amount: row.amount,
    type: row.type,
    notes: row.notes,
    repairProjectId:   row.repair_project_id   || undefined,
    repairProjectName: row.repair_project_name || undefined,
    // 遷址護持才有值；migration 還沒跑時整欄不存在，讀回來是 undefined 而不是爆掉
    birthDate:       row.birth_date      || undefined,
    relocationPlan:  row.relocation_plan || undefined,
    relocationTier:  row.relocation_tier || undefined,
    // NULL＝早於 donation_payment_status.sql，從未核對過（不是「還沒收到」）
    status: normalizeDonationStatus(row.status),
    createdAt: row.created_at,
    source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
    email: row.email || undefined,
    confirmSentAt: row.confirm_sent_at || undefined,
    thanksLetter: typeof row.thanks_letter === 'string' ? (row.thanks_letter || undefined) : undefined,
});

export const getDonations = async (): Promise<DonationRecord[]> => {
  const { data, error } = await supabase
    .from('donations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching donations:', error);
    throw error;
  }

  return (data || []).map(mapDonationRow);
};

// ─── 感謝狀（thanks_certificates.sql，見 components/ThanksCertificate.tsx） ─────

/** 感謝狀對應的報名表。法會與祈福共用 blessing_registrations */
export type ThanksSourceTable = 'lamp_registrations' | 'blessing_registrations' | 'donations';

export interface ThanksCertificateRecord {
  id: string;
  sourceTable: ThanksSourceTable;
  sourceId: string;
  no: string;
  name: string;
  item: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  templeName: string;
  thanksText: string;
  sentAt?: string;
  sentVia?: string;
}

const mapThanksCert = (r: any): ThanksCertificateRecord => ({
  id: r.id, sourceTable: r.source_table, sourceId: String(r.source_id),
  no: r.cert_no, name: r.name, item: r.item, amount: Number(r.amount) || 0,
  date: r.cert_date, templeName: r.temple_name || '和聖壇', thanksText: r.thanks_text || '',
  sentAt: r.sent_at || undefined, sentVia: r.sent_via || undefined,
});

/** SQL 還沒跑：表不存在（42P01／PGRST205）或欄位不存在（42703／PGRST204） */
export const isThanksSchemaMissing = (e: any): boolean =>
  ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(e?.code);

export const THANKS_SQL_HINT = '感謝狀功能的資料表還沒建立：請到 Supabase SQL Editor 執行 supabase/migrations/thanks_certificates.sql。';

/** 後台用：一次抓全部，key 是感謝狀編號（同一個編號＝同一張，見 thanks_certificates_merge.sql）。表還沒建就回空的 */
export const getThanksCertificates = async (): Promise<Map<string, ThanksCertificateRecord>> => {
  const { data, error } = await supabase.from('thanks_certificates').select('*');
  const map = new Map<string, ThanksCertificateRecord>();
  if (error) { if (!isThanksSchemaMissing(error)) console.error('Error fetching thanks certificates:', error); return map; }
  for (const r of data || []) { const c = mapThanksCert(r); map.set(c.no, c); }
  return map;
};

/** 財務填的感謝狀編號。清空存 NULL */
export const updateThanksLetter = async (table: ThanksSourceTable, id: string, no: string): Promise<void> => {
  const { error } = await supabase.from(table).update({ thanks_letter: no.trim() || null }).eq('id', id);
  if (error) {
    console.error('Error updating thanks letter:', error);
    if (isThanksSchemaMissing(error)) throw new Error(THANKS_SQL_HINT);
    throw error;
  }
};

/**
 * 存（或更新）一張感謝狀快照，回傳它的 id（連結用）。**一個編號一張**：同一個號碼再存一次
 * 是更新同一張、id 不變，信眾手上的連結打開就是新的內容。source 是「主要的那一筆」（發送對象）。
 */
export const saveThanksCertificate = async (
  sourceTable: ThanksSourceTable, sourceId: string,
  d: { no: string; name: string; item: string; amount: number; date: string; templeName: string; thanksText: string },
): Promise<ThanksCertificateRecord> => {
  const { data, error } = await supabase.from('thanks_certificates').upsert({
    source_table: sourceTable, source_id: sourceId,
    cert_no: d.no.trim(), name: d.name, item: d.item, amount: Math.max(0, Math.round(d.amount || 0)),
    cert_date: d.date.slice(0, 10), temple_name: d.templeName, thanks_text: d.thanksText || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'cert_no' }).select('*').single();
  if (error) {
    console.error('Error saving thanks certificate:', error);
    if (isThanksSchemaMissing(error)) throw new Error(THANKS_SQL_HINT);
    // 42P10＝沒有 cert_no 的唯一約束，合開那支還沒跑
    if (error.code === '42P10') throw new Error('感謝狀合開的資料庫設定還沒套用：請到 Supabase SQL Editor 執行 supabase/migrations/thanks_certificates_merge.sql。');
    throw error;
  }
  return mapThanksCert(data);
};

/** 信眾打開電子版：走 RPC，只拿得到這一張 */
export const getPublicThanksCertificate = async (id: string): Promise<ThanksCertificateRecord | null> => {
  const { data, error } = await supabase.rpc('get_thanks_certificate', { p_id: id });
  const r = Array.isArray(data) ? data[0] : data;
  if (error || !r) return null;
  return mapThanksCert({ ...r, id, source_table: '', source_id: '' });
};

// ─── Bulletins (公佈欄) ─────────────────────────────────────────────────────

export const getBulletins = async (adminMode = false): Promise<BulletinRecord[]> => {
  let query = supabase
    .from('bulletins')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (!adminMode) {
    // 公開模式：只顯示 publish_at 為 null 或已到時間的公告
    query = query.or(`publish_at.is.null,publish_at.lte.${new Date().toISOString()}`);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching bulletins:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    content: row.content,
    // 2026-12-19 前存的「捐獻公告」一律當一般公告
    category: row.category === '捐獻公告' ? '一般公告' : row.category,
    isPinned: row.is_pinned,
    publishAt: row.publish_at ?? null,
    linkedService: row.linked_service ?? null,
    imageUrl: row.image_url ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    broadcastAt: row.broadcast_at ?? undefined,
  }));
};

/**
 * 上傳前在瀏覽器端縮圖。
 * 手機直出照片動輒 4-8MB、4000px 寬，直接上傳會讓前台載入極慢
 * （實測有一張 4.7MB 的公告照片）。長邊壓到 1600px、JPEG 82% 後
 * 通常落在 200-400KB，網頁顯示尺寸最多也才 1000px 左右，看不出差別。
 */
const shrinkImage = async (file: File, maxEdge = 1600, quality = 0.82): Promise<Blob> => {
  // 動畫 GIF 縮圖會只剩第一張，直接原檔上傳
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file; // 瀏覽器不支援就原檔上傳，不要讓使用者傳不了
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= 800 * 1024) return file; // already small enough
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', quality));
  // 壓不贏原檔就用原檔（例如本來就是小張的 PNG 去背圖）
  return blob && blob.size < file.size ? blob : file;
};

/** 活動照片上傳，回傳公開 URL（與 uploadRepairProjectImage 同慣例） */
export const uploadBulletinImage = async (file: File): Promise<string> => {
  const blob = await shrinkImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const path = `bulletins/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (error) { console.error('Error uploading bulletin image:', error); throw error; }
  const { data } = supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

export const createBulletin = async (data: BulletinData): Promise<boolean> => {
  const { error } = await supabase.from('bulletins').insert([{
    title: data.title,
    content: data.content,
    category: data.category,
    is_pinned: data.isPinned,
    publish_at: data.publishAt ?? null,
    linked_service: data.linkedService ?? null,
    image_url: data.imageUrl ?? null,
  }]);

  if (error) {
    console.error('Error creating bulletin:', error);
    throw error;
  }
  return true;
};

export const updateBulletin = async (id: string, data: Partial<BulletinData>): Promise<boolean> => {
  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.title !== undefined) updateData.title = data.title;
  if (data.content !== undefined) updateData.content = data.content;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.isPinned !== undefined) updateData.is_pinned = data.isPinned;
  if (data.publishAt !== undefined) updateData.publish_at = data.publishAt ?? null;
  if (data.linkedService !== undefined) updateData.linked_service = data.linkedService ?? null;
  if (data.imageUrl !== undefined) updateData.image_url = data.imageUrl ?? null;

  const { error } = await supabase
    .from('bulletins')
    .update(updateData)
    .eq('id', id);

  if (error) {
    console.error('Error updating bulletin:', error);
    throw error;
  }
  return true;
};

export const deleteBulletin = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('bulletins')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting bulletin:', error);
    throw error;
  }
  return true;
};

// ─── Bulletin Registrations (活動報名) ─────────────────────────────────────

export const submitRegistration = async (data: RegistrationData): Promise<boolean> => {
  const { error } = await supabase.from('bulletin_registrations').insert([{
    bulletin_id: data.bulletinId,
    name: data.name,
    phone: data.phone,
    num_people: data.numPeople,
    notes: data.notes || null,
  }]);

  if (error) {
    console.error('Error submitting registration:', error);
    throw error;
  }
  return true;
};

export const getRegistrations = async (bulletinId?: string): Promise<RegistrationRecord[]> => {
  let query = supabase
    .from('bulletin_registrations')
    .select('*')
    .order('created_at', { ascending: false });

  if (bulletinId) {
    query = query.eq('bulletin_id', bulletinId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching registrations:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    bulletinId: row.bulletin_id,
    name: row.name,
    phone: row.phone,
    numPeople: row.num_people,
    notes: row.notes,
    createdAt: row.created_at,
  }));
};

export const deleteRegistration = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('bulletin_registrations')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting registration:', error);
    throw error;
  }
  return true;
};

// ─── Site Images (多媒體管理) ────────────────────────────────────────────────────

const SITE_IMAGES_BUCKET = 'site-images';

export const getSiteImages = async (): Promise<SiteImageRecord[]> => {
  const { data, error } = await supabase
    .from('site_images')
    .select('*');

  if (error) {
    console.error('Error fetching site images:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    sectionKey: row.section_key as SiteImageSection,
    storagePath: row.storage_path,
    originalFilename: row.original_filename,
    updatedAt: row.updated_at,
  }));
};

export const uploadSiteImage = async (
  section: SiteImageSection,
  file: File
): Promise<string> => {
  // 先縮圖（見 shrinkImage）。這裡漏掉過：廟方 2026-08 上傳的「關於我們」照片是
  // 手機直出的 IMG_7606.jpeg，4843KB／3024px 寬，而前台只顯示 358px——
  // 一張圖就佔首頁流量的一半以上。
  const blob = await shrinkImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const storagePath = `${section}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SITE_IMAGES_BUCKET)
    .upload(storagePath, blob, {
      contentType: blob.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    console.error('Error uploading site image:', uploadError);
    throw uploadError;
  }

  const { error: dbError } = await supabase
    .from('site_images')
    .upsert({
      section_key: section,
      storage_path: storagePath,
      original_filename: file.name,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'section_key' });

  if (dbError) {
    console.error('Error updating site_images record:', dbError);
    throw dbError;
  }

  return storagePath;
};

/**
 * 圖片的公開網址。**走我們自己的 `/si/` 代理，不直接給 Supabase 的網址。**
 *
 * Supabase Storage 對每一個公開檔案都送 `X-Robots-Tag: none`（＝noindex），
 * 所以直接連過去的圖 **Google 一張都不會收錄**，而且不會有任何錯誤訊息
 * ——Search Console 只顯示「已檢索，未建立索引」。那個標頭是他們寫死的，
 * 我們這邊沒有設定可以關掉（三種取得方式實測都一樣）。
 * 詳見 `api/si.ts` 與 `vercel.json` 的 `/si/(.*)` rewrite。
 *
 * 回傳相對路徑：同一份部署服務兩個網域（heshengtan.tw 與 17bath.org），
 * 寫死 origin 會讓其中一邊的圖指去另一邊。
 *
 * 空路徑回空字串——給 `<img src="">` 會讓瀏覽器重新請求當前網址。
 */
export const getSiteImagePublicUrl = (storagePath: string): string => {
  const p = (storagePath ?? '').trim().replace(/^\/+/, '');
  if (!p) return '';
  // 存成完整網址的（公告圖就是）也要轉進代理，否則它們照樣帶著 noindex
  const m = p.match(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/site-images\/(.+)$/);
  if (m) return `/si/${m[1].split('/').map(encodeURIComponent).join('/')}`;
  if (/^https?:\/\//.test(p)) return p;   // 真正的外部圖，原樣
  return `/si/${p.split('/').map(encodeURIComponent).join('/')}`;
};

// ─── Deity Halls (殿) ─────────────────────────────────────────────────────────

export const getDeityHalls = async (): Promise<HallRecord[]> => {
  const { data, error } = await supabase
    .from('deity_halls')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data || []).map(row => ({
    id: row.id,
    name: row.name,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};

export const createDeityHall = async (data: HallData): Promise<boolean> => {
  const { error } = await supabase.from('deity_halls').insert([{
    name: data.name,
    display_order: data.displayOrder,
  }]);
  if (error) throw error;
  return true;
};

export const updateDeityHall = async (id: string, data: Partial<HallData>): Promise<boolean> => {
  const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.name !== undefined) upd.name = data.name;
  if (data.displayOrder !== undefined) upd.display_order = data.displayOrder;
  const { error } = await supabase.from('deity_halls').update(upd).eq('id', id);
  if (error) throw error;
  return true;
};

export const deleteDeityHall = async (id: string): Promise<boolean> => {
  const { error } = await supabase.from('deity_halls').delete().eq('id', id);
  if (error) throw error;
  return true;
};

// ─── Deities (神明介紹) ────────────────────────────────────────────────────────

export const getDeities = async (): Promise<DeityRecord[]> => {
  const { data, error } = await supabase
    .from('deities')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Error fetching deities:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    title: row.title || '',
    description: row.description,
    imagePath: row.image_path,
    displayOrder: row.display_order,
    isVisible: row.is_visible !== false,
    hallId: row.hall_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};

export const createDeity = async (data: DeityData): Promise<boolean> => {
  const { error } = await supabase.from('deities').insert([{
    name: data.name,
    title: data.title || null,
    description: data.description,
    image_path: data.imagePath || null,
    display_order: data.displayOrder,
    is_visible: data.isVisible !== false,
    hall_id: data.hallId ?? null,
  }]);

  if (error) {
    console.error('Error creating deity:', error);
    throw error;
  }
  return true;
};

export const updateDeity = async (id: string, data: Partial<DeityData>): Promise<boolean> => {
  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.imagePath !== undefined) updateData.image_path = data.imagePath;
  if (data.displayOrder !== undefined) updateData.display_order = data.displayOrder;
  if (data.isVisible !== undefined) updateData.is_visible = data.isVisible;
  if (data.hallId !== undefined) updateData.hall_id = data.hallId ?? null;

  const { error } = await supabase
    .from('deities')
    .update(updateData)
    .eq('id', id);

  if (error) {
    console.error('Error updating deity:', error);
    throw error;
  }
  return true;
};

export const deleteDeity = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('deities')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting deity:', error);
    throw error;
  }
  return true;
};

export const uploadDeityImage = async (file: File): Promise<string> => {
  // 神明照片同樣先縮圖再上傳（見 shrinkImage 的說明）
  const blob = await shrinkImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg');
  const storagePath = `deities/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(SITE_IMAGES_BUCKET)
    .upload(storagePath, blob, {
      contentType: blob.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.error('Error uploading deity image:', error);
    throw error;
  }

  return storagePath;
};

// ─── Hero Slides (首頁輪播) ──────────────────────────────────────────────────

export const getHeroSlides = async (): Promise<HeroSlideRecord[]> => {
  const { data, error } = await supabase
    .from('hero_slides')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Error fetching hero slides:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    imagePath: row.image_path,
    displayOrder: row.display_order,
    isActive: row.is_active,
    createdAt: row.created_at,
  }));
};

export const uploadHeroSlide = async (file: File): Promise<HeroSlideRecord> => {
  const blob = await shrinkImage(file);   // 見 shrinkImage
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const storagePath = `hero-slides/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SITE_IMAGES_BUCKET)
    .upload(storagePath, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });

  if (uploadError) throw uploadError;

  const { data: existing } = await supabase
    .from('hero_slides')
    .select('display_order')
    .order('display_order', { ascending: false })
    .limit(1)
    .single();

  const nextOrder = existing ? (existing.display_order + 1) : 0;

  const { data, error: dbError } = await supabase
    .from('hero_slides')
    .insert({ image_path: storagePath, display_order: nextOrder })
    .select()
    .single();

  if (dbError) throw dbError;

  return {
    id: data.id,
    imagePath: data.image_path,
    displayOrder: data.display_order,
    isActive: data.is_active,
    createdAt: data.created_at,
  };
};

export const deleteHeroSlide = async (id: string, imagePath: string): Promise<void> => {
  const { error: dbError } = await supabase.from('hero_slides').delete().eq('id', id);
  if (dbError) throw dbError;
  await supabase.storage.from(SITE_IMAGES_BUCKET).remove([imagePath]);
};

// ─── Scripture Verses (聖母經) ──────────────────────────────────────────────

export const getScriptureVerses = async (): Promise<ScriptureVerseRecord[]> => {
  const { data, error } = await supabase
    .from('scripture_verses')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Error fetching scripture verses:', error);
    throw error;
  }

  return (data || []).map(mapScriptureRow);
};

/** scripture_verses 的一列 → 前台格式。/scripture 的 HTML 嵌著的那份（scripture-seed）也走這支 */
export const mapScriptureRow = (row: any): ScriptureVerseRecord => ({
  id: row.id,
  sectionNumber: row.section_number,
  bookPage: row.book_page,
  verse: row.verse,
  annotation: row.annotation,
  imagePath: row.image_path,
  displayOrder: row.display_order,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const updateScriptureVerse = async (id: string, data: Partial<ScriptureVerseData>): Promise<boolean> => {
  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.verse !== undefined) updateData.verse = data.verse;
  if (data.annotation !== undefined) updateData.annotation = data.annotation;
  if (data.imagePath !== undefined) updateData.image_path = data.imagePath;
  if (data.bookPage !== undefined) updateData.book_page = data.bookPage;
  if (data.displayOrder !== undefined) updateData.display_order = data.displayOrder;

  const { error } = await supabase
    .from('scripture_verses')
    .update(updateData)
    .eq('id', id);

  if (error) {
    console.error('Error updating scripture verse:', error);
    throw error;
  }
  return true;
};

export const uploadScriptureImage = async (file: File): Promise<string> => {
  const blob = await shrinkImage(file);   // 見 shrinkImage
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const storagePath = `scripture/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(SITE_IMAGES_BUCKET)
    .upload(storagePath, blob, {
      contentType: blob.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.error('Error uploading scripture image:', error);
    throw error;
  }

  return storagePath;
};

export const deleteScriptureImage = async (imagePath: string): Promise<void> => {
  await supabase.storage.from(SITE_IMAGES_BUCKET).remove([imagePath]);
};

// ─── Lamp Service Configs (新春點燈設定) ──────────────────────────────────────

export const getLampServiceConfigs = async (activeOnly = false): Promise<LampServiceConfig[]> => {
  let query = supabase
    .from('lamp_service_configs')
    .select('*')
    .order('display_order', { ascending: true });

  if (activeOnly) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching lamp service configs:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    fee: row.fee,
    description: row.description,
    imageUrl: row.image_url || undefined,
    isActive: row.is_active,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};

export const createLampServiceConfig = async (data: LampServiceConfigData): Promise<boolean> => {
  const { error } = await supabase.from('lamp_service_configs').insert([{
    name: data.name,
    fee: data.fee,
    description: data.description,
    image_url: data.imageUrl || null,
    is_active: data.isActive,
    display_order: data.displayOrder,
  }]);

  if (error) {
    console.error('Error creating lamp service config:', error);
    throw error;
  }
  return true;
};

export const updateLampServiceConfig = async (id: string, data: Partial<LampServiceConfigData>): Promise<boolean> => {
  const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.fee !== undefined) updateData.fee = data.fee;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.imageUrl !== undefined) updateData.image_url = data.imageUrl || null;
  if (data.isActive !== undefined) updateData.is_active = data.isActive;
  if (data.displayOrder !== undefined) updateData.display_order = data.displayOrder;

  const { error } = await supabase
    .from('lamp_service_configs')
    .update(updateData)
    .eq('id', id);

  if (error) {
    console.error('Error updating lamp service config:', error);
    throw error;
  }
  return true;
};

export const deleteLampServiceConfig = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('lamp_service_configs')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting lamp service config:', error);
    throw error;
  }
  return true;
};

// ─── Lamp Registrations (點燈報名) ───────────────────────────────────────────

/**
 * 燈種的「請信眾選擇」設定（例如專屬神明燈的「指定神明」）。存在 `site_settings.lamp_choices`，
 * 一份 JSON 管全部燈種，不加欄位——理由見 services/lampChoice.ts。讀失敗回空物件：
 * 這是加分的一格，讀不到就當作沒設定，表單照常能送。
 */
export const getLampChoices = async (): Promise<LampChoices> => {
  try {
    const { data, error } = await supabase.from('site_settings').select('value').eq('key', 'lamp_choices').maybeSingle();
    if (error) throw error;
    const raw = data?.value ? JSON.parse(String(data.value)) : {};
    const out: LampChoices = {};
    for (const [id, c] of Object.entries(raw as Record<string, { label?: unknown; options?: unknown }>)) {
      const label = typeof c?.label === 'string' ? c.label : '';
      const options = Array.isArray(c?.options) ? c.options.filter((o): o is string => typeof o === 'string' && !!o.trim()) : [];
      const rawQ = (c as { quotas?: unknown })?.quotas;
      const quotas: Record<string, number> = {};
      if (rawQ && typeof rawQ === 'object') {
        for (const [k, v] of Object.entries(rawQ as Record<string, unknown>)) {
          const n = Number(v);
          if (options.includes(k) && Number.isFinite(n) && n >= 0) quotas[k] = Math.floor(n);
        }
      }
      if (label.trim() && options.length) out[id] = { label: label.trim(), options, ...(Object.keys(quotas).length ? { quotas } : {}) };
    }
    return out;
  } catch (e) {
    console.warn('讀取燈種選項失敗，當作沒有設定:', e);
    return {};
  }
};

/**
 * 這一季每個選項已經登記了幾盞（已取消的不算）。走 `get_lamp_choice_counts` RPC——
 * anon 讀不到 lamp_registrations，這支只回數字。**讀不到回 null，呼叫端就不擋人**：
 * 名額是廟方的管理需求，計數壞掉不可以變成「整個專屬神明燈都報不了名」。
 */
export const getLampChoiceCounts = async (serviceId: string, since: string): Promise<Record<string, number> | null> => {
  const { data, error } = await supabase.rpc('get_lamp_choice_counts', { p_service_id: serviceId, p_since: since });
  if (error) {
    console.warn('讀不到神明燈名額的計數（請執行 supabase/migrations/lamp_choice_counts.sql）：', error.message);
    return null;
  }
  const out: Record<string, number> = {};
  for (const r of (data || []) as { choice: string | null; n: number }[]) {
    if (r.choice) out[r.choice] = Number(r.n) || 0;
  }
  return out;
};

export const saveLampChoices = async (choices: LampChoices): Promise<void> => {
  const { error } = await supabase.from('site_settings')
    .upsert([{ key: 'lamp_choices', value: JSON.stringify(choices), updated_at: new Date().toISOString() }], { onConflict: 'key' });
  if (error) { console.error('Error saving lamp choices:', error); throw error; }
};

export const submitLampRegistration = async (data: LampRegistrationData, opts?: SubmitOptions): Promise<string> => {
  const id = newUuid();
  await insertOptional('lamp_registrations', {
    id,
    service_id: data.serviceId,
    name: data.name,
    phone: data.phone,
    gender: data.gender || null,
    birth_date: data.birthDate,
    zodiac: data.zodiac || null,
    address: data.address || null,
    contact_label: data.contactLabel || null,
    notes: data.notes || null,
    status: LampRegistrationStatus.PENDING,
    email: data.email?.trim() || null,
    source: opts?.source ?? getSource(),   // 後台代為報名標成 admin/line（見 PROXY_SOURCE）
  }, ['email'], { status: '待處理' });
  if (opts?.notify !== false) notifyRegistration('lamp_registrations', id);
  return id;
};

/** 資料表的一列 → LampRegistrationRecord。刪除紀錄（deleted_registrations.data）也用這一支還原 */
export const mapLampRow = (row: any): LampRegistrationRecord => ({
    id: row.id,
    serviceId: row.service_id,
    name: row.name,
    phone: row.phone,
    gender: row.gender || undefined,
    birthDate: row.birth_date,
    zodiac: row.zodiac as ZodiacSign | undefined,
    address: row.address || undefined,
    contactLabel: row.contact_label || undefined,
    notes: row.notes,
    status: normalizeLampStatus(row.status),
    createdAt: row.created_at,
    source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
    email: row.email || undefined,
    confirmSentAt: row.confirm_sent_at || undefined,
    thanksLetter: typeof row.thanks_letter === 'string' ? (row.thanks_letter || undefined) : undefined,
});

export const getLampRegistrations = async (): Promise<LampRegistrationRecord[]> => {
  const { data, error } = await supabase
    .from('lamp_registrations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching lamp registrations:', error);
    throw error;
  }

  return (data || []).map(mapLampRow);
};

export const updateLampRegistrationStatus = async (id: string, status: LampRegistrationStatus): Promise<boolean> => {
  const { error } = await supabase
    .from('lamp_registrations')
    .update({ status })
    .eq('id', id);

  if (error) {
    console.error('Error updating lamp registration status:', error);
    throw error;
  }
  return true;
};

export const deleteLampRegistration = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('lamp_registrations')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting lamp registration:', error);
    throw error;
  }
  return true;
};

// ─── Member Contacts (會員通訊錄) ─────────────────────────────────────────────

/** 後台：取得指定會員的親友通訊錄（需已登入） */
export const getMemberContactsByUserId = async (userId: string): Promise<MemberContact[]> => {
  const { data, error } = await supabase
    .from('member_contacts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching contacts for user:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    contactNumber: row.contact_number ?? undefined,
    label: row.label,
    name: row.name,
    phone: row.phone,
    birthDate: row.birth_date,
    zodiac: row.zodiac || undefined,
    gender: row.gender || undefined,
    address: row.address || undefined,
    createdAt: row.created_at,
  }));
};

export const getMemberContacts = async (): Promise<MemberContact[]> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('member_contacts')
    .select('*')
    .eq('user_id', user.id)   // 明確只取自己的資料，不依賴 RLS
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching member contacts:', error);
    throw error;
  }

  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    contactNumber: row.contact_number ?? undefined,
    label: row.label,
    name: row.name,
    phone: row.phone,
    birthDate: row.birth_date,
    zodiac: row.zodiac || undefined,
    gender: row.gender || undefined,
    address: row.address || undefined,
    createdAt: row.created_at,
  }));
};

/** 後台信眾管理用：取「全部會員」的通訊錄（需管理員權限；RLS 由 is_admin 政策把關） */
export const getAllMemberContactsAdmin = async (): Promise<MemberContact[]> => {
  // 一次最多回 1000 列，超過要分頁抓，不然親友人數會少算
  const data: any[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await supabase.from('member_contacts').select('*')
      .order('created_at', { ascending: true }).order('id').range(from, from + 999);
    if (page.error) { console.error('Error fetching all member contacts:', page.error); return []; }
    data.push(...(page.data ?? []));
    if ((page.data?.length ?? 0) < 1000) break;
  }
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    contactNumber: row.contact_number ?? undefined,
    label: row.label,
    name: row.name,
    phone: row.phone,
    birthDate: row.birth_date,
    zodiac: row.zodiac || undefined,
    gender: row.gender || undefined,
    address: row.address || undefined,
    createdAt: row.created_at,
  }));
};

export const createMemberContact = async (data: MemberContactData): Promise<boolean> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase.from('member_contacts').insert([{
    user_id: user.id,
    label: data.label,
    name: data.name,
    phone: data.phone,
    birth_date: data.birthDate,
    zodiac: data.zodiac || null,
    gender: data.gender || null,
    address: data.address || null,
  }]);

  if (error) {
    console.error('Error creating member contact:', error);
    throw error;
  }
  return true;
};

/** 報名送出後自動將表單人員存入通訊錄（依姓名去重，靜默失敗） */
export const autoSaveContactsForMember = async (
  persons: Array<{
    name: string;
    birthDate?: string;
    zodiac?: ZodiacSign;
    address?: string;
    gender?: string;
    contactLabel?: string;
  }>,
  fallbackPhone: string,
  existingNames: Set<string>,
): Promise<void> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const toInsert = persons
    .filter(p => p.name.trim() && !existingNames.has(p.name.trim()))
    .map(p => ({
      user_id:    user.id,
      // **沒選就留空，不要預設成「朋友」**：關係欄不是必填（表單上新增的人員
      // 預設是空字串），原本的 `|| '朋友'` 會把「沒說」寫成一筆看起來有根據的
      // 朋友關係。這一欄現在會出現在後台的信眾／會員名冊上，假關係比留白糟。
      label:      p.contactLabel || '',
      name:       p.name.trim(),
      phone:      fallbackPhone,
      birth_date: p.birthDate || '',
      zodiac:     p.zodiac    || null,
      gender:     p.gender    || null,
      address:    p.address   || null,
    }));

  if (!toInsert.length) return;
  const { error } = await supabase.from('member_contacts').insert(toInsert);
  if (error) console.error('autoSaveContacts error:', error);
};

export const updateMemberContact = async (id: string, data: MemberContactData): Promise<boolean> => {
  const { error } = await supabase
    .from('member_contacts')
    .update({
      label: data.label,
      name: data.name,
      phone: data.phone,
      birth_date: data.birthDate,
      zodiac: data.zodiac || null,
      gender: data.gender || null,
      address: data.address || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    console.error('Error updating member contact:', error);
    throw error;
  }
  return true;
};

export const deleteMemberContact = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('member_contacts')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting member contact:', error);
    throw error;
  }
  return true;
};

// ─── Member Profile (個人資料) ────────────────────────────
/** 後台：取得所有已建立個人資料的會員（需登入） */
/** 後台：取得所有會員的最後登入時間（需已登入，呼叫 RPC） */
/**
 * 後台：每個會員帳號的最後登入時間與信箱（同一支 RPC 一次拿回來）。
 *
 * **信箱不在 `member_profiles`，在 `auth.users`**，所以只能走這支 SECURITY DEFINER
 * 的 RPC；前端拿不到也不該拿 service key。
 *
 * **兩支分開呼叫、併發**。`get_users_last_login` 是在 Supabase 後台手建的、repo 裡
 * 沒有定義，所以不去 `CREATE OR REPLACE` 它——用猜的內容覆蓋一支看不見的函式，
 * 猜錯權限判斷就會把全站會員的信箱放寬給任何登入者，而那不會報錯。
 *
 * **`emails` 可能整個是空的**，那是正常狀態、不是錯誤：
 *   - `member_auth_email.sql` 還沒在 SQL Editor 跑過；
 *   - 或那個帳號是 **LINE 登入**——LINE 不給信箱，那種帳號在 auth 裡的 email 是 NULL
 *     （見 `BlessingRegistrationData.email` 的註解）。
 * 兩種情況都不能當成「查不到人」，所以**會員搜尋不可以只靠信箱**，必須同時吃姓名與電話。
 */
export const getUsersLastLogin = async (): Promise<{
  lastLogin: Record<string, string>;
  emails: Record<string, string>;
}> => {
  const [loginRes, mailRes] = await Promise.all([
    supabase.rpc('get_users_last_login'),
    // 這一支可能還不存在（migration 沒跑）；它失敗不可以拖垮最後登入那一半
    supabase.rpc('get_member_emails').then(r => r, () => ({ data: null, error: true })),
  ]);

  const lastLogin: Record<string, string> = {};
  if (!loginRes.error && loginRes.data) {
    for (const row of loginRes.data as { user_id: string; last_sign_in_at: string }[]) {
      if (row.last_sign_in_at) lastLogin[row.user_id] = row.last_sign_in_at;
    }
  }

  const emails: Record<string, string> = {};
  if (!mailRes.error && mailRes.data) {
    for (const row of mailRes.data as { user_id: string; email: string }[]) {
      if (row.email) emails[row.user_id] = row.email;
    }
  } else {
    console.warn('get_member_emails 取不到（會員搜尋少了信箱這一路）'
      + '；要補請執行 supabase/migrations/member_auth_email.sql');
  }

  return { lastLogin, emails };
};

export const getAllMemberProfiles = async (): Promise<MemberProfileRecord[]> => {
  const { data, error } = await supabase
    .from('member_profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map(row => ({
    userId: row.user_id,
    memberNumber: row.member_number ?? undefined,
    name: row.name || '',
    phone: row.phone || '',
    birthDate: row.birth_date || '',
    zodiac: row.zodiac || undefined,
    gender: row.gender || undefined,
    address: row.address || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at || undefined,
    lastSeenAt: row.last_seen_at || undefined,
  }));
};

/**
 * 會員打開官網：記下今天來過（後台「超過一個月沒來官網」的提示用，見 member_last_seen.sql）。
 * **每天最多寫一次**（記在 localStorage），不必每換一頁就打一次資料庫。
 * 失敗一律安靜：欄位還沒建、私密瀏覽存不了 localStorage，都不能影響會員使用網站。
 */
export const touchMemberLastSeen = (userId: string): void => {
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const key = `last_seen_${userId}`;
  try { if (localStorage.getItem(key) === today) return; } catch { /* 存不了就每次寫，無妨 */ }
  void supabase.from('member_profiles').update({ last_seen_at: new Date().toISOString() }).eq('user_id', userId)
    .then(({ error }) => { if (!error) { try { localStorage.setItem(key, today); } catch { /* 同上 */ } } });
};

export const getProfile = async (): Promise<ProfileData | null> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('member_profiles')
    .select('*')
    .eq('user_id', user.id)   // 明確只取自己的 profile，不依賴 RLS
    .maybeSingle();

  if (error || !data) return null;
  return {
    name: data.name || '',
    phone: data.phone || '',
    birthDate: data.birth_date || '',
    zodiac: data.zodiac || undefined,
    gender: data.gender || undefined,
    address: data.address || undefined,
  };
};

// ─── Image Upload Helpers ────────────────────────────────────────────────────

export const uploadBlessingImage = async (file: File): Promise<string> => {
  const blob = await shrinkImage(file);   // 見 shrinkImage
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const path = `blessings/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (error) { console.error(error); throw error; }
  const { data } = supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

export const uploadLampImage = async (file: File): Promise<string> => {
  const blob = await shrinkImage(file);   // 見 shrinkImage
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const path = `lamps/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (error) { console.error(error); throw error; }
  const { data } = supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

// ─── Blessing Events (祈福活動) ─────────────────────────────────────────────

const mapBlessingEvent = (row: any): BlessingEventRecord => ({
  id: row.id,
  title: row.title,
  description: row.description || undefined,
  eventType: row.event_type,
  startDate: row.start_date,
  endDate: row.end_date,
  registrationDeadline: row.registration_deadline || undefined,
  fee: row.fee,
  packages: Array.isArray(row.packages) ? (row.packages as BlessingEventPackage[]) : [],
  addons: Array.isArray(row.addons) ? (row.addons as BlessingAddon[]) : [],
  offerings: Array.isArray(row.offerings) ? (row.offerings as BlessingOffering[]) : [],
  imageUrl: row.image_url || undefined,
  isActive: row.is_active,
  sortOrder: row.sort_order,
  // 欄位還沒建（migration 沒跑）時 row.external_form 是 undefined，等同「走一般報名」
  externalForm: row.external_form || undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapBlessingReg = (row: any): BlessingRegistrationRecord => ({
  id: row.id,
  eventId: row.event_id,
  name: row.name,
  phone: row.phone,
  birthDate: row.birth_date || undefined,
  zodiac: row.zodiac || undefined,
  gender: row.gender || undefined,
  address: row.address || undefined,
  contactLabel: row.contact_label || undefined,
  notes: row.notes || undefined,
  packageName: row.package_name ?? undefined,
  packageFee:  row.package_fee  ?? undefined,
  selectedAddons:   Array.isArray(row.selected_addons)   ? (row.selected_addons   as BlessingAddon[])    : [],
  claimedOfferings: Array.isArray(row.claimed_offerings) ? (row.claimed_offerings as ClaimedOffering[]) : [],
  status: normalizeBlessingStatus(row.status),
  createdAt: row.created_at,
  source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
  email: row.email || undefined,
  confirmSentAt: row.confirm_sent_at || undefined,
  thanksLetter: typeof row.thanks_letter === 'string' ? (row.thanks_letter || undefined) : undefined,
});

export const getBlessingEvents = async (activeOnly = false): Promise<BlessingEventRecord[]> => {
  let q = supabase.from('blessing_events').select('*').order('sort_order').order('start_date');
  if (activeOnly) q = q.eq('is_active', true);
  const { data, error } = await q;
  if (error || !data) return [];
  return data.map(mapBlessingEvent);
};

export const getBlessingEventById = async (id: string): Promise<BlessingEventRecord | null> => {
  const { data, error } = await supabase.from('blessing_events').select('*').eq('id', id).single();
  if (error || !data) return null;
  return mapBlessingEvent(data);
};

export const createBlessingEvent = async (d: BlessingEventData): Promise<boolean> => {
  const { error } = await supabase.from('blessing_events').insert({
    title: d.title,
    description: d.description || null,
    event_type: d.eventType,
    start_date: d.startDate,
    end_date: d.endDate,
    registration_deadline: d.registrationDeadline || null,
    fee: d.fee,
    packages: d.packages || [],
    addons: d.addons || [],
    offerings: d.offerings || [],
    image_url: d.imageUrl || null,
    is_active: d.isActive,
    sort_order: d.sortOrder,
    ...(d.externalForm ? { external_form: d.externalForm } : {}),
  });
  if (error) { console.error(error); throw error; }
  return true;
};

export const updateBlessingEvent = async (id: string, d: Partial<BlessingEventData>): Promise<boolean> => {
  const payload: any = { updated_at: new Date().toISOString() };
  if (d.title               !== undefined) payload.title                = d.title;
  if (d.description         !== undefined) payload.description          = d.description || null;
  if (d.eventType           !== undefined) payload.event_type           = d.eventType;
  if (d.startDate           !== undefined) payload.start_date           = d.startDate;
  if (d.endDate             !== undefined) payload.end_date             = d.endDate;
  if (d.registrationDeadline !== undefined) payload.registration_deadline = d.registrationDeadline || null;
  if (d.fee                 !== undefined) payload.fee                  = d.fee;
  if (d.imageUrl            !== undefined) payload.image_url            = d.imageUrl || null;
  if (d.isActive            !== undefined) payload.is_active            = d.isActive;
  if (d.sortOrder           !== undefined) payload.sort_order           = d.sortOrder;
  if (d.packages            !== undefined) payload.packages             = d.packages;
  if (d.addons              !== undefined) payload.addons               = d.addons;
  if (d.offerings           !== undefined) payload.offerings            = d.offerings;
  if (d.externalForm        !== undefined) payload.external_form        = d.externalForm || null;
  const { error } = await supabase.from('blessing_events').update(payload).eq('id', id);
  if (error) { console.error(error); throw error; }
  return true;
};

export const deleteBlessingEvent = async (id: string): Promise<boolean> => {
  const { error } = await supabase.from('blessing_events').delete().eq('id', id);
  if (error) { console.error(error); throw error; }
  return true;
};

// ─── Blessing Registrations (祈福報名) ──────────────────────────────────────

/** 前台祈福 modal 用：只取「各方案已報名數」與「各供品已認領數」統計，不含個資（anon 可呼叫） */
export const getBlessingEventStats = async (eventId: string): Promise<{ packageCounts: Record<string, number>; offeringCounts: Record<string, number> }> => {
  const { data, error } = await supabase.rpc('get_blessing_event_stats', { p_event_id: eventId });
  if (error) { console.error('Error fetching blessing stats:', error); return { packageCounts: {}, offeringCounts: {} }; }
  const row = data as { package_counts?: Record<string, number>; offering_counts?: Record<string, number> } | null;
  return {
    packageCounts: row?.package_counts ?? {},
    offeringCounts: row?.offering_counts ?? {},
  };
};

export const getBlessingRegistrations = async (eventId?: string): Promise<BlessingRegistrationRecord[]> => {
  let q = supabase.from('blessing_registrations').select('*').order('created_at', { ascending: false });
  if (eventId) q = q.eq('event_id', eventId);
  const { data, error } = await q;
  if (error || !data) return [];
  // 法會報名單也存在這張表（entries 有值），走 getFahuiRegistrations，這裡一律濾掉——
  // 不濾的話應收、總覽、信眾名冊會把同一筆算兩次，而且用祈福的算法
  return data.filter(r => r.entries == null).map(mapBlessingReg);
};

export const createBlessingRegistration = async (d: BlessingRegistrationData, opts?: SubmitOptions): Promise<string> => {
  const id = newUuid();
  await insertOptional('blessing_registrations', {
    id,
    event_id: d.eventId,
    name: d.name,
    phone: d.phone,
    birth_date: d.birthDate || null,
    zodiac: d.zodiac || null,
    gender: d.gender || null,
    address: d.address || null,
    contact_label: d.contactLabel || null,
    notes: d.notes || null,
    package_name:      d.packageName       || null,
    package_fee:       d.packageFee        ?? null,
    selected_addons:   d.selectedAddons    || [],
    claimed_offerings: d.claimedOfferings  || [],
    // **明寫不要靠資料庫的 DEFAULT**：那個預設值是舊的「待確認」，
    // 靠它等於每一筆新報名一出生就是舊值，還要再經過一次折算才看得對
    status: BlessingStatus.PENDING,
    email: d.email?.trim() || null,
    source: opts?.source ?? getSource(),
  }, ['email', 'contact_label'], { status: '待確認' });
  if (opts?.notify !== false) notifyRegistration('blessing_registrations', id);
  return id;
};

export const updateBlessingRegistrationStatus = async (id: string, status: BlessingStatus): Promise<boolean> => {
  // 法會報名單（entries 有值）不走這裡；欄位還沒建時那個條件會報錯，退回不帶條件的寫法
  let { error } = await supabase.from('blessing_registrations').update({ status }).eq('id', id).is('entries', null);
  if (isMissing(error)) ({ error } = await supabase.from('blessing_registrations').update({ status }).eq('id', id));
  if (error) { console.error(error); throw error; }
  return true;
};

export const deleteBlessingRegistration = async (id: string): Promise<boolean> => {
  let { error } = await supabase.from('blessing_registrations').delete().eq('id', id).is('entries', null);
  if (isMissing(error)) ({ error } = await supabase.from('blessing_registrations').delete().eq('id', id));
  if (error) { console.error(error); throw error; }
  return true;
};

// ─── Member Profile ───────────────────────────────────────────────────────────

export const saveProfile = async (data: ProfileData): Promise<boolean> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from('member_profiles')
    .upsert({
      user_id: user.id,
      name: data.name,
      phone: data.phone,
      birth_date: data.birthDate,
      zodiac: data.zodiac || null,
      gender: data.gender || null,
      address: data.address || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

  if (error) {
    console.error('Error saving profile:', error);
    throw error;
  }
  return true;
};

// ─── Member Registration History (會員報名紀錄) ──────────────────────────────

export const getMyLampRegistrations = async (phone: string): Promise<LampRegistrationRecord[]> => {
  const { data, error } = await supabase
    .from('lamp_registrations')
    .select('*')
    .eq('phone', phone)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map(row => ({
    id: row.id, serviceId: row.service_id, name: row.name, phone: row.phone,
    birthDate: row.birth_date, zodiac: row.zodiac as ZodiacSign | undefined,
    address: row.address || undefined, contactLabel: row.contact_label || undefined,
    notes: row.notes || undefined, status: row.status as LampRegistrationStatus,
    createdAt: row.created_at,
  }));
};

export const getMyBookings = async (phone: string): Promise<BookingRecord[]> => {
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('phone', phone)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map(row => ({
    id: row.id, name: row.name, phone: row.phone, birthDate: row.birth_date,
    zodiac: row.zodiac as ZodiacSign | undefined, address: row.address || undefined,
    contactLabel: row.contact_label || undefined, bookingDate: row.booking_date,
    bookingTime: row.booking_time, type: row.type, notes: row.notes || undefined,
    status: row.status as BookingStatus, divineMessage: row.divine_message || undefined,
    createdAt: row.created_at,
  }));
};

export const getMyBlessingRegistrations = async (phone: string): Promise<BlessingRegistrationRecord[]> => {
  const { data, error } = await supabase
    .from('blessing_registrations')
    .select('*')
    .eq('phone', phone)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.filter(r => r.entries == null).map(mapBlessingReg);   // 法會的走 getMyFahuiRegistrations
};

/**
 * 自己的法會報名（2026-10-13 補）。
 *
 * **要先跑 `fahui_member_read.sql`**：`fahui_registrations` 原本的 SELECT 政策
 * 只開給管理員，會員連自己那一筆都讀不到。沒跑的話這支一律回空陣列
 * ——RLS 擋下來是靜默 0 列，不會報錯，所以查起來像「沒報過名」。
 *
 * 法會一筆紀錄帶著整組牌位（`entries` jsonb），不像點燈是一人一列，
 * 所以回傳的是「一次報名」而不是「一個人」。
 */
export const getMyFahuiRegistrations = async (phone: string): Promise<{
  id: string; name: string; total: number; entryCount: number; createdAt: string;
}[]> => {
  const rows = await fahuiRows(phone).catch(() => []);
  return rows.map(r => ({
    id: r.id,
    name: r.name ?? '',
    total: Number(r.total_amount ?? 0),
    // entries 是「品項 key → 陣列」的物件，不是陣列（原本一律算成 0）；與後台牌位數同一種數法
    entryCount: Object.values((r.entries ?? {}) as Record<string, unknown>)
      .reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 0), 0),
    createdAt: r.created_at,
  }));
};

// ─── Shared Sessions (共享報名表) ────────────────────────────────────────────

const mapSharedEntry = (row: any): SharedEntryRecord => ({
  id:           row.id,
  sessionId:    row.session_id,
  name:         row.name,
  phone:        row.phone        ?? undefined,
  birthDate:    row.birth_date   ?? undefined,
  zodiac:       row.zodiac       ?? undefined,
  gender:       row.gender       ?? undefined,
  address:      row.address      ?? undefined,
  contactLabel: row.contact_label ?? undefined,
  serviceId:    row.service_id   ?? undefined,
  packageId:    row.package_id   ?? undefined,
  bookingType:  row.booking_type ?? undefined,
  notes:        row.notes        ?? undefined,
  createdAt:    row.created_at,
});

const mapSharedSession = (row: any): SharedSessionRecord => ({
  id:          row.id,
  serviceType: row.service_type as SharedServiceType,
  config:      row.config as SharedSessionConfig,
  notes:       row.notes ?? undefined,
  status:      row.status as 'open' | 'submitted',
  entries:     (row.shared_session_entries ?? row.entries ?? []).map(mapSharedEntry),
  createdBy:   (row.created_by as string | null) ?? null,
  createdAt:   row.created_at,
  expiresAt:   row.expires_at,
});

// 揪團：**只有主揪要有帳號**，被揪的人不必登入（概念同 Uber Eats 揪團）。
//   主揪 authenticated  建立場次、看到全部名單、按下送出
//   被揪的人 anon       知道 UUID 就能讀這一張、加自己那一筆
// 名單讀取仍走 SECURITY DEFINER RPC，不開放整表查詢，避免個資外洩。
// 寫入由客戶端產生 UUID、不做 .select() 讀回（anon 無 SELECT 權限）。

/**
 * 建立共享場次。**必須先登入**：RLS 的 WITH CHECK 要求 created_by = auth.uid()，
 * 未登入送出會被擋下（前端也會先擋，但不能只靠前端）。
 */
export const createSharedSession = async (d: SharedSessionData): Promise<SharedSessionRecord> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('請先登入會員才能建立揪團報名表');
  const id = newUuid();
  const { error } = await supabase
    .from('shared_sessions')
    .insert({ id, service_type: d.serviceType, config: d.config, notes: d.notes || null, created_by: user.id });
  if (error) { console.error(error); throw error; }
  return mapSharedSession({
    id, service_type: d.serviceType, config: d.config, notes: d.notes || null,
    status: 'open', shared_session_entries: [], created_by: user.id,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
};

/**
 * 我開的、還沒送出且未過期的場次。未登入回空陣列。
 * 換裝置也查得到——這正是主揪要登入的理由。
 */
export const getMySharedSessions = async (): Promise<SharedSessionRecord[]> => {
  // 沒登入就不打：RPC 限 authenticated，訪客打下去是 401，結果一樣是空清單，
  // 卻在每位訪客的 console 留一筆紅字（2026-11-30）。getSession 只讀本機儲存，不發請求。
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return [];
  const { data, error } = await supabase.rpc('get_my_shared_sessions');
  if (error || !Array.isArray(data)) return [];
  return (data as any[]).map(mapSharedSession);
};

/**
 * 我開過的每一張共享報名表——不分狀態、不管過期，給會員中心的揪團紀錄用。
 * 與 getMySharedSessions（只回還能動的）分工不同，見 shared_sessions_history.sql。
 */
export const getMySharedHistory = async (): Promise<SharedSessionRecord[]> => {
  const { data, error } = await supabase.rpc('get_my_shared_history');
  if (error || !Array.isArray(data)) return [];
  return (data as any[]).map(mapSharedSession);
};

/**
 * 主揪刪掉自己的共享報名表。名單靠 ON DELETE CASCADE 一起清。
 * RLS 只放行 created_by = auth.uid()：被揪的人拿著連結刪不掉；
 * 舊場次（created_by 為 NULL）也刪不掉，只能等到期——放寬會讓任何人能刪別人的表。
 *
 * **不要相信回傳沒 error 就代表刪了**：RLS 擋下的 DELETE 是靜默的 0 列，不會報錯
 * （與 anon INSERT 被擋回 200 [] 是同一件事）。用 select('id') 讀回實際刪掉的列數。
 */
export const deleteSharedSession = async (id: string): Promise<boolean> => {
  const { data, error } = await supabase.from('shared_sessions').delete().eq('id', id).select('id');
  if (error) { console.error(error); throw error; }
  return Array.isArray(data) && data.length > 0;
};

export const getSharedSession = async (id: string): Promise<SharedSessionRecord | null> => {
  const { data, error } = await supabase.rpc('get_shared_session', { p_id: id });
  if (error || !data) return null;
  const row = data as { session: any; entries: any[] } | null;
  if (!row?.session) return null;
  return mapSharedSession({ ...row.session, shared_session_entries: row.entries ?? [] });
};

export const addSharedEntry = async (d: SharedEntryData): Promise<SharedEntryRecord> => {
  const id = newUuid();
  const payload = {
    id,
    session_id:    d.sessionId,
    name:          d.name,
    phone:         d.phone        || null,
    birth_date:    d.birthDate    || null,
    zodiac:        d.zodiac       || null,
    gender:        d.gender       || null,
    address:       d.address      || null,
    contact_label: d.contactLabel || null,
    service_id:    d.serviceId    || null,
    package_id:    d.packageId    || null,
    booking_type:  d.bookingType  || null,
    notes:         d.notes        || null,
  };
  const { error } = await supabase.from('shared_session_entries').insert(payload);
  if (error) { console.error(error); throw error; }
  return mapSharedEntry({ ...payload, created_at: new Date().toISOString() });
};

export const markSharedSessionSubmitted = async (id: string): Promise<boolean> => {
  const { error } = await supabase.rpc('mark_shared_session_submitted', { p_id: id });
  if (error) { console.error(error); throw error; }
  return true;
};

// ─── Repair Projects (神尊修復專案) ─────────────────────────────────────────

const mapRepairProject = (row: any): RepairProject => ({
  id: row.id,
  name: row.name,
  description: row.description || undefined,
  imageUrl: row.image_url || undefined,
  targetAmount: row.target_amount ?? 0,
  isActive: row.is_active,
  sortOrder: row.sort_order,
  createdAt: row.created_at,
});

export const getRepairProjects = async (): Promise<RepairProject[]> => {
  const { data, error } = await supabase.from('repair_projects').select('*').order('sort_order');
  if (error) { console.error(error); throw error; }
  return (data || []).map(mapRepairProject);
};

export const getRepairProjectTotals = async (): Promise<Record<string, number>> => {
  // 走 SECURITY DEFINER RPC：RLS 收緊後 anon 不可直接讀 donations，只回傳各專案累計
  const { data, error } = await supabase.rpc('get_repair_totals');
  if (error) { console.error(error); throw error; }
  const totals: Record<string, number> = {};
  for (const row of (data || []) as { repair_project_id: string; total: number }[]) {
    totals[row.repair_project_id] = Number(row.total);
  }
  return totals;
};

export const createRepairProject = async (d: RepairProjectData): Promise<boolean> => {
  const { error } = await supabase.from('repair_projects').insert({
    name: d.name,
    description: d.description || null,
    image_url: d.imageUrl || null,
    target_amount: d.targetAmount || 0,
    is_active: d.isActive,
    sort_order: d.sortOrder,
  });
  if (error) { console.error(error); throw error; }
  return true;
};

export const updateRepairProject = async (id: string, d: Partial<RepairProjectData>): Promise<boolean> => {
  const payload: any = {};
  if (d.name        !== undefined) payload.name          = d.name;
  if (d.description !== undefined) payload.description   = d.description || null;
  if (d.imageUrl    !== undefined) payload.image_url     = d.imageUrl || null;
  if (d.targetAmount !== undefined) payload.target_amount = d.targetAmount;
  if (d.isActive    !== undefined) payload.is_active     = d.isActive;
  if (d.sortOrder   !== undefined) payload.sort_order    = d.sortOrder;
  const { error } = await supabase.from('repair_projects').update(payload).eq('id', id);
  if (error) { console.error(error); throw error; }
  return true;
};

export const deleteRepairProject = async (id: string): Promise<boolean> => {
  const { error } = await supabase.from('repair_projects').delete().eq('id', id);
  if (error) { console.error(error); throw error; }
  return true;
};

export const uploadRepairProjectImage = async (file: File): Promise<string> => {
  // 神尊照片會有十幾張，同樣先縮圖再上傳（見 shrinkImage 的說明）
  const blob = await shrinkImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const path = `repair-projects/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (error) { console.error(error); throw error; }
  const { data } = supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

// ─── 網站設定：追蹤碼 ───────────────────────────────────────────────────────

const EMPTY_ANALYTICS: AnalyticsSettings = { ga4Id: '', metaPixelId: '', gtmId: '' };

/** 讀取追蹤碼設定。任何錯誤都回空值——追蹤碼掛不上不該讓整個網站失敗 */
export const getAnalyticsSettings = async (): Promise<AnalyticsSettings> => {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('key,value')
      .in('key', ['ga4_id', 'meta_pixel_id', 'gtm_id']);
    if (error) throw error;
    const map = new Map((data ?? []).map(r => [r.key as string, (r.value ?? '') as string]));
    return {
      ga4Id: (map.get('ga4_id') ?? '').trim(),
      metaPixelId: (map.get('meta_pixel_id') ?? '').trim(),
      gtmId: (map.get('gtm_id') ?? '').trim(),
    };
  } catch (e) {
    console.warn('讀取追蹤碼設定失敗，本次不掛載追蹤碼:', e);
    return EMPTY_ANALYTICS;
  }
};

export const saveAnalyticsSettings = async (s: AnalyticsSettings): Promise<boolean> => {
  const rows = [
    { key: 'ga4_id', value: s.ga4Id.trim(), updated_at: new Date().toISOString() },
    { key: 'meta_pixel_id', value: s.metaPixelId.trim(), updated_at: new Date().toISOString() },
    { key: 'gtm_id', value: s.gtmId.trim(), updated_at: new Date().toISOString() },
  ];
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) {
    console.error('Error saving analytics settings:', error);
    throw error;
  }
  return true;
};

// ─── 信眾名冊人工校正 ───────────────────────────────────────────────────────

/** 讀取校正規則。表還沒建好時回空陣列——名冊仍可正常顯示，只是沒有校正 */
export const getDevoteeOverrides = async (): Promise<DevoteeOverride[]> => {
  try {
    const { data, error } = await supabase
      .from('devotee_overrides')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(r => ({
      id: r.id,
      kind: r.kind as DevoteeOverride['kind'],
      nameKey: r.name_key,
      targetKey: r.target_key ?? null,
      payload: r.payload ?? null,
      note: r.note ?? null,
    }));
  } catch (e) {
    console.warn('讀取名冊校正規則失敗，本次不套用校正:', e);
    return [];
  }
};

/** 新增或覆蓋一條校正規則（同 kind + name_key 只留一筆） */
export const saveDevoteeOverride = async (o: DevoteeOverride): Promise<boolean> => {
  const { error } = await supabase.from('devotee_overrides').upsert({
    kind: o.kind,
    name_key: o.nameKey,
    target_key: o.targetKey ?? null,
    payload: o.payload ?? null,
    note: o.note ?? null,
  }, { onConflict: 'kind,name_key' });
  if (error) { console.error('Error saving devotee override:', error); throw error; }
  return true;
};

export const deleteDevoteeOverride = async (id: string): Promise<boolean> => {
  const { error } = await supabase.from('devotee_overrides').delete().eq('id', id);
  if (error) { console.error('Error deleting devotee override:', error); throw error; }
  return true;
};

// ─── 網站設定：社群帳號 ─────────────────────────────────────────────────────

/**
 * 廟方現在用的帳號，當作預設值——設定表還沒載入或讀取失敗時前台不會突然少一排圖示。
 * **要跟後台「社群」設定一致**（2026-12-14 廟方：「facebook.com/heshengtan0318 是正確的」）：
 * 原本這裡還是舊的數字網址、也沒有 IG／TikTok，資料還沒回來的那一下頁首就顯示舊粉專。
 * index.html JSON-LD 的 sameAs 也是同一組，改帳號三處一起改。
 */
export const DEFAULT_SOCIAL: SocialSettings = {
  lineUrl: 'https://lin.ee/lj0gLqR',
  facebookUrl: 'https://www.facebook.com/heshengtan0318',
  facebookGroupUrl: '',
  instagramUrl: 'https://www.instagram.com/heshengtan0318',
  tiktokUrl: 'https://www.tiktok.com/@heshengtan',
};

export const getSocialSettings = async (): Promise<SocialSettings> => {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('key,value')
      .in('key', SOCIAL_KEYS.map(k => k.dbKey));
    if (error) throw error;
    // 設定表沒有任何社群資料時（migration 還沒跑）退回預設值
    if (!data || data.length === 0) return DEFAULT_SOCIAL;
    const map = new Map(data.map(r => [r.key as string, ((r.value ?? '') as string).trim()]));
    const out = {} as SocialSettings;
    for (const k of SOCIAL_KEYS) out[k.field] = map.get(k.dbKey) ?? '';
    return out;
  } catch (e) {
    console.warn('讀取社群設定失敗，改用預設值:', e);
    return DEFAULT_SOCIAL;
  }
};

export const saveSocialSettings = async (s: SocialSettings): Promise<boolean> => {
  const now = new Date().toISOString();
  const rows = SOCIAL_KEYS.map(k => ({ key: k.dbKey, value: s[k.field].trim(), updated_at: now }));
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) {
    console.error('Error saving social settings:', error);
    throw error;
  }
  return true;
};

// ─── LINE Click Tracking ───────────────────────────────────────────────────

/** 記錄一次 LINE 按鈕點擊（fire-and-forget，不拋錯） */
export const trackLineClick = async (source: string): Promise<void> => {
  try {
    await supabase.from('line_clicks').insert([{ source }]);
  } catch {
    // 不影響使用者體驗
  }
};

/** 取得 LINE 導流統計（今日 / 累計）；「今日」以本地時區計算，避免台灣早上 8 點前統計錯置 */
export const getLineClickStats = async (): Promise<{ today: number; total: number }> => {
  const { data, error } = await supabase
    .from('line_clicks')
    .select('clicked_at');
  if (error || !data) return { today: 0, total: 0 };
  const localDateStr = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayStr = localDateStr(new Date());
  const today = data.filter(r => localDateStr(new Date(r.clicked_at as string)) === todayStr).length;
  return { today, total: data.length };
};

// ─── 法會報名 ────────────────────────────────────────────────────────────────

/* ── 法會報名的存放位置（2026-11-24 併入祈福報名表）──
 * 法會報名單存在 `blessing_registrations`，`entries` 有值的就是（一筆＝一位聯絡人＋多個牌位）。
 * 上層（FahuiTab、應收、名冊、匯出）仍然拿 FahuiRegistrationRecord，不必知道它存在哪。
 * 舊表 `fahui_registrations` 搬完就改名，查不到當作沒有；還沒搬之前兩邊都讀、寫到它實際在的那邊。
 * 金額一律用存的 total_amount，**不可以套祈福的算法**。
 */
/** 這張表／這個欄位還不存在（migration 還沒跑，或舊表已經搬走改名） */
const isMissing = (e: { code?: string; message?: string } | null): boolean =>
  !!e && ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(e.code ?? '');

/** 兩邊的列整成同一種形狀（沿用舊表的欄名），新表的優先 */
const fahuiRows = async (phone?: string): Promise<any[]> => {
  let q1 = supabase.from('blessing_registrations').select('*').not('entries', 'is', null);
  let q2 = supabase.from('fahui_registrations').select('*');
  if (phone) { q1 = q1.eq('phone', phone); q2 = q2.eq('phone', phone); }
  // 先舊後新、不併發：搬移剛好發生在兩次讀取之間時，寧可重複（下面去重）也不要漏
  const old = await q2;
  if (old.error && !isMissing(old.error)) throw old.error;
  const now = await q1;
  if (now.error && !isMissing(now.error)) throw now.error;
  // 兩邊都說不存在一定是壞了，不可以顯示成 0 筆
  if (now.error && old.error) throw now.error;
  const moved = (now.data ?? []).map((r: any) => ({
    ...r, contact_birth_date: r.birth_date, contact_zodiac: r.zodiac, contact_gender: r.gender,
    status: r.status === BlessingStatus.CONFIRMED ? 'paid' : 'pending',
  }));
  const seen = new Set(moved.map((r: any) => r.id));
  return [...moved, ...(old.data ?? []).filter((r: any) => !seen.has(r.id))]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
};

/** 舊表欄名 → 祈福報名表的欄名與值 */
const toBlessingRow = (row: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'contact_birth_date') out.birth_date = v;
    else if (k === 'contact_zodiac') out.zodiac = v;
    else if (k === 'contact_gender') out.gender = v;
    else if (k === 'status') out.status = v === 'paid' ? BlessingStatus.CONFIRMED : BlessingStatus.PENDING;
    else out[k] = v;
  }
  return out;
};

/** 寫到那一筆實際在的表。兩邊都沒有就是失敗，不可以安靜地當作存好了 */
const updateFahuiRow = async (id: string, row: Record<string, unknown>): Promise<void> => {
  const a = await supabase.from('blessing_registrations').update(toBlessingRow(row))
    .eq('id', id).not('entries', 'is', null).select('id');
  if (a.error && !isMissing(a.error)) throw a.error;
  if ((a.data?.length ?? 0) > 0) return;
  const b = await supabase.from('fahui_registrations').update(row).eq('id', id).select('id');
  if (b.error) throw b.error;
  if ((b.data?.length ?? 0) === 0) throw new Error('找不到這筆法會報名');
};

export interface FahuiRegistrationData {
  contact: { name: string; gender?: string; phone: string; address: string; lineId: string; email?: string; accountLast5?: string; birthDate?: string; zodiac?: string };
  entries: Record<string, Array<Record<string, string>>>;
  total: number;
  zanpuOffering?: string;
  mealSponsor?: number;
  notes?: string;
}

/** 回傳剛建立的那一筆 id（完成頁換 LINE 確認碼用）；呼叫端不用的話照舊忽略 */
export const submitFahuiRegistration = async (data: FahuiRegistrationData): Promise<{ id: string }> => {
  // 不使用 .select() 讀回：anon 角色僅有 INSERT 權限、無 SELECT 權限，
  // 讀回會觸發 RLS 阻擋。要通知廟方信箱就得知道是哪一筆，所以 id 客戶端先產。
  const id = newUuid();
  const row: Record<string, unknown> = {
    id,
    name: data.contact.name,
    contact_gender: data.contact.gender || null,
    phone: data.contact.phone,
    address: data.contact.address,
    line_id: data.contact.lineId || null,
    email: data.contact.email?.trim() || null,
    account_last5: data.contact.accountLast5?.trim() || null,
    contact_birth_date: data.contact.birthDate || null,
    contact_zodiac: data.contact.zodiac || null,
    entries: data.entries,
    zanpu_offering: data.zanpuOffering || null,
    meal_sponsor: data.mealSponsor || 0,
    notes: data.notes || null,
    total_amount: data.total,
    source: getSource(),
  };
  row.finance_check = false;
  row.accounting_check = false;

  // 掛到最近一場「法會報名表」活動（後台祈福管理設定）
  const ev = await supabase.from('blessing_events').select('id')
    .eq('external_form', 'fahui').order('start_date', { ascending: false }).limit(1);
  if (ev.error && !isMissing(ev.error)) throw ev.error;
  const eventId = ev.data?.[0]?.id as string | undefined;
  let error: { code?: string; message?: string } | null = { code: '42703' };
  if (eventId) {
    ({ error } = await supabase.from('blessing_registrations').insert([{
      ...toBlessingRow({ ...row, status: 'pending' }), event_id: eventId, contact_label: '本人',
    }]));
  }
  // 沒有活動可掛、或欄位還沒建：退回舊表。舊表已搬走就會報錯，信眾看得到送出失敗
  if (isMissing(error)) ({ error } = await supabase.from('fahui_registrations').insert([row]));

  if (error) {
    console.error('Error submitting fahui registration:', error);
    throw error;
  }
  notifyRegistration('fahui_registrations', id);
  return { id };
};

/** 資料表的一列 → FahuiRegistrationRecord。刪除紀錄（deleted_registrations.data）也用這一支還原 */
export const mapFahuiRow = (row: any): FahuiRegistrationRecord => ({
    id: row.id,
    eventId: row.event_id || undefined,
    createdAt: row.created_at,
    source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
    name: row.name,
    phone: row.phone,
    address: row.address || '',
    lineId: row.line_id || undefined,
    email: row.email || undefined,
    contactGender: row.contact_gender || undefined,
    contactBirthDate: row.contact_birth_date || undefined,
    contactZodiac: row.contact_zodiac || undefined,
    entries: row.entries || {},
    zanpuOffering: row.zanpu_offering || undefined,
    mealSponsor: row.meal_sponsor ?? 0,
    notes: row.notes || undefined,
    totalAmount: row.total_amount ?? 0,
    status: row.status || 'pending',
    paymentMethod: row.payment_method || undefined,
    paymentDate: row.payment_date || undefined,
    accountLast5: row.account_last5 || undefined,
    financeCheck: row.finance_check ?? false,
    // 這欄原本是 BOOLEAN。若 fahui_thanks_letter_no.sql 還沒跑，讀到的會是 true/false，
    // 直接塞進文字欄位會讓輸入框顯示「true」。只認字串，其餘一律當成未填。
    thanksLetter: typeof row.thanks_letter === 'string' ? (row.thanks_letter || undefined) : undefined,
    accountingCheck: row.accounting_check ?? false,
    adminNote: row.admin_note || undefined,
    confirmSentAt: row.confirm_sent_at || undefined,
});

export const getFahuiRegistrations = async (): Promise<FahuiRegistrationRecord[]> => {
  const data = await fahuiRows();

  return data.map(mapFahuiRow);
};

/** 更新後台對帳欄位（只更新有帶到的欄位） */
export const updateFahuiReconcile = async (id: string, patch: FahuiReconcilePatch): Promise<void> => {
  const row: Record<string, unknown> = {};
  if ('paymentMethod' in patch)   row.payment_method   = patch.paymentMethod || null;
  if ('paymentDate' in patch)     row.payment_date     = patch.paymentDate || null;
  if ('accountLast5' in patch)    row.account_last5    = patch.accountLast5 || null;
  if ('financeCheck' in patch)    row.finance_check    = patch.financeCheck;
  if ('thanksLetter' in patch)    row.thanks_letter    = patch.thanksLetter || null;
  if ('accountingCheck' in patch) row.accounting_check = patch.accountingCheck;
  if ('adminNote' in patch)       row.admin_note       = patch.adminNote || null;
  if (Object.keys(row).length === 0) return;

  await updateFahuiRow(id, row);
};

/** 更新報名項目內容（後台修正／回補欄位，例如既有報名缺的性別）。整包 entries 覆寫。 */
export const updateFahuiEntries = async (id: string, entries: Record<string, Array<Record<string, string>>>): Promise<void> => {
  await updateFahuiRow(id, { entries });
};

/** 更新聯絡人基本資料（後台修正用；不含報名項目） */
export const updateFahuiContact = async (id: string, patch: { name?: string; gender?: string | null; phone?: string; address?: string; lineId?: string | null; email?: string | null }): Promise<void> => {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.gender !== undefined) row.contact_gender = patch.gender || null;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.address !== undefined) row.address = patch.address;
  if (patch.lineId !== undefined) row.line_id = patch.lineId || null;
  if (patch.email !== undefined) row.email = patch.email || null;
  if (Object.keys(row).length === 0) return;
  await updateFahuiRow(id, row);
};
export const updateFahuiStatus = async (id: string, status: string): Promise<void> => {
  await updateFahuiRow(id, { status });
};

export const deleteFahuiRegistration = async (id: string): Promise<void> => {
  const a = await supabase.from('blessing_registrations').delete().eq('id', id).not('entries', 'is', null).select('id');
  if (a.error && !isMissing(a.error)) throw a.error;
  if ((a.data?.length ?? 0) > 0) return;
  const b = await supabase.from('fahui_registrations').delete().eq('id', id).select('id');
  if (b.error) throw b.error;
  if ((b.data?.length ?? 0) === 0) throw new Error('找不到這筆法會報名');
};

// ─── 志工報名 ────────────────────────────────────────────────────────────────

export interface VolunteerRegistrationData {
  name: string;
  phone: string;
  address: string;
  diet?: string;
  birthDate?: string;
  zodiac?: string;
  lineId?: string;
  availability?: Record<string, string[]>;
  availabilityNote?: string;
}

// ─── 緊急祈願燈 ───────────────────────────────────────────────────────────────
/**
 * 送出一筆緊急祈願（/urgent）。
 *
 * **不收費**，所以沒有金額也沒有匯款狀態；status 走處理進度（同問事）。
 *
 * **一定要通知廟方**：這張表的每一筆都是「有人正在開刀／明天要考試／家裡剛走了人」，
 * 等廟方下次登入後台才看到就失去意義。走既有的 notifyRegistration（信件由後端自己
 * 回資料庫撈，前端只送 id，見 api/notify-registration.ts 的檔頭）。
 *
 * 選填欄位走 insertOptional：migration 還沒跑時只會少存那幾欄，不會整筆送不出去
 * ——而這是急事，寧可少一欄也不要讓人送不出去。
 */
export const submitUrgentPrayer = async (data: UrgentPrayerData, opts?: SubmitOptions): Promise<string> => {
  const id = newUuid();
  await insertOptional('urgent_prayers', {
    id,
    kind: data.kind,
    name: data.name,
    birth_date: data.birthDate || null,
    zodiac: data.zodiac || null,
    address: data.address?.trim() || null,
    phone: data.phone,
    email: data.email?.trim() || null,
    place_name: data.placeName?.trim() || null,
    place_address: data.placeAddress?.trim() || null,
    room_no: data.roomNo?.trim() || null,
    condition: data.condition?.trim() || null,
    event_date: data.eventDate?.trim() || null,
    exam_no: data.examNo?.trim() || null,
    death_date: data.deathDate?.trim() || null,
    tablet_place: data.tabletPlace?.trim() || null,
    kin_confirmed: data.kinConfirmed ?? false,
    status: UrgentPrayerStatus.PENDING,
    source: getSource(),
  }, ['email', 'source', 'kin_confirmed']);
  if (opts?.notify !== false) notifyRegistration('urgent_prayers', id);
  return id;
};

/**
 * 資料表建好了沒。
 *
 * 本專案的 DDL 都是人在 Supabase 後台手動跑的，所以「程式已上線、migration 還沒跑」
 * 必然有一段時間——而這一頁跟別的不一樣：讓急難中的人把十幾格填完才發現送不出去，
 * 比什麼都不顯示糟。表還沒建時前台改成「請直接致電本壇」。
 *
 * anon 對這張表沒有 SELECT 政策，但 RLS 是**過濾列**不是報錯，所以表存在時回空陣列、
 * 表不存在才回 error。兩者分得開。
 */
export const urgentPrayersReady = async (): Promise<boolean> => {
  const { error } = await supabase.from('urgent_prayers').select('id').limit(1);
  return !error;
};

export const getUrgentPrayers = async (): Promise<UrgentPrayerRecord[]> => {
  const { data, error } = await supabase
    .from('urgent_prayers')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { console.error('Error fetching urgent prayers:', error); throw error; }
  return (data || []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    kind: (row.kind || 'hospital') as UrgentPrayerKind,
    name: row.name,
    birthDate: row.birth_date || '',
    zodiac: row.zodiac || undefined,
    address: row.address || undefined,
    phone: row.phone,
    email: row.email || undefined,
    placeName: row.place_name || undefined,
    placeAddress: row.place_address || undefined,
    roomNo: row.room_no || undefined,
    condition: row.condition || undefined,
    eventDate: row.event_date || undefined,
    examNo: row.exam_no || undefined,
    deathDate: row.death_date || undefined,
    tabletPlace: row.tablet_place || undefined,
    kinConfirmed: row.kin_confirmed ?? false,
    // 認不出來的狀態一律當「待處理」：寧可廟方多看一眼，也不要把沒處理的
    // 當成處理完了——這張表漏掉一筆的代價比其他表大
    status: Object.values(UrgentPrayerStatus).includes(row.status)
      ? (row.status as UrgentPrayerStatus)
      : UrgentPrayerStatus.PENDING,
    source: row.source ?? undefined,
    confirmSentAt: row.confirm_sent_at ?? undefined,
  }));
};

export const updateUrgentPrayerStatus = async (id: string, status: UrgentPrayerStatus): Promise<void> => {
  const { error } = await supabase.from('urgent_prayers').update({ status }).eq('id', id);
  if (error) { console.error('Error updating urgent prayer status:', error); throw error; }
};

export const deleteUrgentPrayer = async (id: string): Promise<void> => {
  const { error } = await supabase.from('urgent_prayers').delete().eq('id', id);
  if (error) { console.error('Error deleting urgent prayer:', error); throw error; }
};

export const submitVolunteerRegistration = async (data: VolunteerRegistrationData): Promise<string> => {
  // 同法會：anon 僅有 INSERT 權限，不做 .select() 讀回
  const id = newUuid();
  const { error } = await supabase
    .from('volunteer_registrations')
    .insert([{
      id,
      name: data.name,
      phone: data.phone,
      address: data.address,
      diet: data.diet || null,
      birth_date: data.birthDate || null,
      zodiac: data.zodiac || null,
      line_id: data.lineId || null,
      availability: data.availability && Object.keys(data.availability).length ? data.availability : null,
      availability_note: data.availabilityNote || null,
      source: getSource(),
    }]);
  if (error) { console.error('Error submitting volunteer registration:', error); throw error; }
  notifyRegistration('volunteer_registrations', id);
  return id;   // 完成頁拿它換 LINE 確認碼（LineLinkCard）
};

export const getVolunteerRegistrations = async (): Promise<VolunteerRegistrationRecord[]> => {
  const { data, error } = await supabase
    .from('volunteer_registrations')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { console.error('Error fetching volunteer registrations:', error); throw error; }
  return (data || []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    source: row.source ?? undefined,   // 舊資料是 NULL＝早於追蹤上線
    name: row.name,
    phone: row.phone,
    address: row.address,
    diet: row.diet || undefined,
    birthDate: row.birth_date || undefined,
    zodiac: row.zodiac || undefined,
    lineId: row.line_id || undefined,
    availability: row.availability || undefined,
    availabilityNote: row.availability_note || undefined,
    status: row.status || 'pending',
  }));
};

export const updateVolunteerStatus = async (id: string, status: string): Promise<void> => {
  const { error } = await supabase.from('volunteer_registrations').update({ status }).eq('id', id);
  if (error) { console.error('Error updating volunteer status:', error); throw error; }
};

export const deleteVolunteerRegistration = async (id: string): Promise<void> => {
  const { error } = await supabase.from('volunteer_registrations').delete().eq('id', id);
  if (error) { console.error('Error deleting volunteer registration:', error); throw error; }
};

// ─── 關於我們（後台可編輯的圖文段落）──────────────────────────────────────────

/** 段落照片上傳，回傳 storage 路徑（不是完整網址，與 site_images 的慣例一致） */
export const uploadAboutImage = async (file: File): Promise<string> => {
  const blob = await shrinkImage(file);
  const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop()?.toLowerCase() || 'jpg');
  const path = `about/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (error) { console.error('Error uploading about image:', error); throw error; }
  return path;
};

const mapAboutRow = (r: Record<string, unknown>): AboutSection => ({
  id: String(r.id),
  page: ((r.page as SectionPage) || 'about'),
  sortOrder: Number(r.sort_order ?? 0),
  heading: (r.heading as string) || '',
  body: (r.body as string) || '',
  imagePath: (r.image_path as string) || null,
  caption: (r.caption as string) || '',
  isVisible: (r.is_visible as boolean) ?? true,
});

/**
 * 讀取段落。
 * @param includeHidden 後台傳 true 才會拿到隱藏的段落；前台不要傳，
 *   否則就算 RLS 擋住也會多送一次無謂的查詢條件。
 */
export const getAboutSections = async (includeHidden = false, page: SectionPage = 'about'): Promise<AboutSection[]> => {
  let query = supabase.from('about_sections').select('*')
    .eq('page', page)
    .order('sort_order', { ascending: true });
  if (!includeHidden) query = query.eq('is_visible', true);
  const { data, error } = await query;
  // 這裡不寫 console.error：表還沒建（migration 未跑）對訪客不是錯誤，
  // 前台會退回保底文案。要不要當成錯誤由呼叫端決定——後台才需要大聲抱怨。
  if (error) throw error;
  return (data || []).map(mapAboutRow);
};

/** 新增一個段落，回傳新的 id。id 由客戶端產：anon 不可 select 讀回（RLS） */
export const createAboutSection = async (data: AboutSectionData): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('about_sections').insert({
    id,
    page: data.page,
    sort_order: data.sortOrder,
    heading: data.heading || null,
    body: data.body || null,
    image_path: data.imagePath,
    caption: data.caption || null,
    is_visible: data.isVisible,
  });
  if (error) { console.error('Error creating about section:', error); throw error; }
  return id;
};

/** 只更新有帶到的欄位 */
export const updateAboutSection = async (id: string, patch: Partial<AboutSectionData>): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if ('sortOrder' in patch)  row.sort_order = patch.sortOrder;
  if ('heading' in patch)    row.heading    = patch.heading || null;
  if ('body' in patch)       row.body       = patch.body || null;
  if ('imagePath' in patch)  row.image_path = patch.imagePath;
  if ('caption' in patch)    row.caption    = patch.caption || null;
  if ('isVisible' in patch)  row.is_visible = patch.isVisible;
  const { error } = await supabase.from('about_sections').update(row).eq('id', id);
  if (error) { console.error('Error updating about section:', error); throw error; }
};

export const deleteAboutSection = async (id: string): Promise<void> => {
  const { error } = await supabase.from('about_sections').delete().eq('id', id);
  if (error) { console.error('Error deleting about section:', error); throw error; }
};

/**
 * 拖拉排序後整批重寫順序。
 * 逐列 update 而不是 upsert：upsert 會把沒帶到的欄位覆蓋成 null，
 * 排序只該動 sort_order，內文不能被清掉。
 */
export const reorderAboutSections = async (idsInOrder: string[]): Promise<void> => {
  await Promise.all(idsInOrder.map((id, i) =>
    supabase.from('about_sections').update({ sort_order: i }).eq('id', id)
  ));
};

/**
 * 觸發正式站重新部署（後台「重新發布」用）。
 *
 * 前端**不持有** Deploy Hook 的網址——那等於部署權限，而 VITE_ 開頭的環境變數
 * 會被打包進 JS 檔案、任何人都看得到。這裡只呼叫自家的 /api/republish，
 * 並附上登入者的 token，由那支端點確認是管理員後才去打 Vercel。
 */
export const requestRepublish = async (): Promise<void> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('尚未登入');
  const res = await fetch('/api/republish', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({} as { error?: string }));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
};

// ─── 網站基本資料（site_settings 的 info_ 系列）──────────────────────────
// 沿用 site_settings，不另外開表：這只是幾個字串。

const INFO_KEYS: { field: keyof SiteInfo; dbKey: string; fallback: string }[] = [
  { field: 'address',    dbKey: 'info_address',     fallback: '100 臺北市中正區晉江街 72 巷 9 號' },
  { field: 'street',     dbKey: 'info_street',      fallback: '晉江街72巷9號' },
  { field: 'locality',   dbKey: 'info_locality',    fallback: '中正區' },
  { field: 'region',     dbKey: 'info_region',      fallback: '臺北市' },
  { field: 'postalCode', dbKey: 'info_postal_code', fallback: '100' },
  { field: 'phone',      dbKey: 'info_phone',       fallback: '0953-945-349' },
  { field: 'hoursOpen',  dbKey: 'info_hours_open',  fallback: '06:00' },
  { field: 'hoursClose', dbKey: 'info_hours_close', fallback: '23:00' },
];

/** 保底值：資料表沒建或讀取失敗時用這份，前台不會出現空白的地址與電話 */
export const DEFAULT_SITE_INFO: SiteInfo = INFO_KEYS.reduce(
  (acc, k) => ({ ...acc, [k.field]: k.fallback }), {} as SiteInfo,
);

export const getSiteInfo = async (): Promise<SiteInfo> => {
  try {
    const { data, error } = await supabase.from('site_settings')
      .select('key,value').in('key', INFO_KEYS.map(k => k.dbKey));
    if (error) throw error;
    const map = new Map((data || []).map(r => [r.key as string, ((r.value ?? '') as string).trim()]));
    return INFO_KEYS.reduce((acc, k) => ({
      ...acc, [k.field]: map.get(k.dbKey) || k.fallback,
    }), {} as SiteInfo);
  } catch (e) {
    console.warn('讀取網站基本資料失敗，改用保底值:', e);
    return DEFAULT_SITE_INFO;
  }
};

export const saveSiteInfo = async (v: SiteInfo): Promise<void> => {
  const now = new Date().toISOString();
  const rows = INFO_KEYS.map(k => ({ key: k.dbKey, value: v[k.field], updated_at: now }));
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) { console.error('Error saving site info:', error); throw error; }
};

// ─── 捐款類別（donation_types）────────────────────────────────────────────

const mapDonationTypeRow = (r: Record<string, unknown>): DonationTypeRecord => ({
  id: String(r.id),
  sortOrder: Number(r.sort_order ?? 0),
  name: String(r.name ?? ''),
  isVisible: r.is_visible !== false,
});

export const getDonationTypes = async (includeHidden = false): Promise<DonationTypeRecord[]> => {
  let query = supabase.from('donation_types').select('*').order('sort_order', { ascending: true });
  if (!includeHidden) query = query.eq('is_visible', true);
  const { data, error } = await query;
  // 不寫 console.error：表還沒建對訪客不是錯誤，前台會退回 DonationType 列舉
  if (error) throw error;
  return (data || []).map(mapDonationTypeRow);
};

export const createDonationType = async (data: DonationTypeData): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('donation_types').insert({
    id, sort_order: data.sortOrder, name: data.name, is_visible: data.isVisible,
  });
  if (error) { console.error('Error creating donation type:', error); throw error; }
  return id;
};

export const updateDonationType = async (id: string, patch: Partial<DonationTypeData>): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if ('sortOrder' in patch) row.sort_order = patch.sortOrder;
  if ('name' in patch)      row.name       = patch.name;
  if ('isVisible' in patch) row.is_visible = patch.isVisible;
  const { error } = await supabase.from('donation_types').update(row).eq('id', id);
  if (error) { console.error('Error updating donation type:', error); throw error; }
};

export const deleteDonationType = async (id: string): Promise<void> => {
  const { error } = await supabase.from('donation_types').delete().eq('id', id);
  if (error) { console.error('Error deleting donation type:', error); throw error; }
};

export const reorderDonationTypes = async (idsInOrder: string[]): Promise<void> => {
  await Promise.all(idsInOrder.map((id, i) =>
    supabase.from('donation_types').update({ sort_order: i }).eq('id', id)
  ));
};

/**
 * 把既有捐款紀錄裡的類別文字一起改掉。
 *
 * **只有廟方在後台明確勾選時才呼叫。** 預設不動歷史——`donations.type` 是財務資料，
 * 「改個顯示名稱」不該悄悄重寫過去的帳。打錯字時才需要一併更新。
 */
export const renameDonationsType = async (oldName: string, newName: string): Promise<void> => {
  const { error } = await supabase.from('donations').update({ type: newName }).eq('type', oldName);
  if (error) { console.error('Error renaming donations type:', error); throw error; }
};

// ─── 常見問題（faq_items）────────────────────────────────────────────────
// 寫法與 about_sections 一致：一列一題、拖拉排序整批重寫 sort_order、
// id 由客戶端產（anon 不可 select 讀回）。

const mapFaqRow = (r: Record<string, unknown>): FaqItem => ({
  id: String(r.id),
  sortOrder: Number(r.sort_order ?? 0),
  question: String(r.question ?? ''),
  answer: String(r.answer ?? ''),
  isVisible: r.is_visible !== false,
});

export const getFaqItems = async (includeHidden = false): Promise<FaqItem[]> => {
  let query = supabase.from('faq_items').select('*').order('sort_order', { ascending: true });
  if (!includeHidden) query = query.eq('is_visible', true);
  const { data, error } = await query;
  // 不寫 console.error：表還沒建（migration 未跑）對訪客不是錯誤，前台會退回 content/faq.json。
  // 要不要當成錯誤由呼叫端決定——後台才需要大聲抱怨。
  if (error) throw error;
  return (data || []).map(mapFaqRow);
};

/** 新增一題，回傳新的 id。id 由客戶端產：anon 不可 select 讀回（RLS） */
export const createFaqItem = async (data: FaqItemData): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('faq_items').insert({
    id,
    sort_order: data.sortOrder,
    question: data.question,
    answer: data.answer,
    is_visible: data.isVisible,
  });
  if (error) { console.error('Error creating faq item:', error); throw error; }
  return id;
};

/** 只更新有帶到的欄位 */
export const updateFaqItem = async (id: string, patch: Partial<FaqItemData>): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if ('sortOrder' in patch) row.sort_order = patch.sortOrder;
  if ('question' in patch)  row.question   = patch.question;
  if ('answer' in patch)    row.answer     = patch.answer;
  if ('isVisible' in patch) row.is_visible = patch.isVisible;
  const { error } = await supabase.from('faq_items').update(row).eq('id', id);
  if (error) { console.error('Error updating faq item:', error); throw error; }
};

export const deleteFaqItem = async (id: string): Promise<void> => {
  const { error } = await supabase.from('faq_items').delete().eq('id', id);
  if (error) { console.error('Error deleting faq item:', error); throw error; }
};

/** 拖拉排序後整批重寫順序。逐列 update，不用 upsert（upsert 會把沒帶到的欄位清成 null） */
export const reorderFaqItems = async (idsInOrder: string[]): Promise<void> => {
  await Promise.all(idsInOrder.map((id, i) =>
    supabase.from('faq_items').update({ sort_order: i }).eq('id', id)
  ));
};

/**
 * 首頁那兩張數字卡的保底值。實際顯示的是資料庫的值（後台「關於我們」可改），
 * 這裡只在讀不到時頂替——但**兩邊的值要一致**，不然 Supabase 一暫停，
 * 首頁就換成另一套說法。2026-10-13 實測就不一致過：資料庫是建壇 1984、
 * 這裡寫 1986，暫停時首頁會自己改口說晚了兩年。改後台那兩張卡時回來對一下。
 *
 * 第二張原本是「10 萬+ 年度信眾」，2026-10-13 廟方改成「祀奉神尊」：
 * 「年度信眾是無效資訊」，而神尊數是點得進去、數得出來的事實。
 * **數字要跟「祀奉神尊」那一頁對得起來**——那一頁是一尊一筆列出來的，
 * 信眾點進去就會數。改這個數字時順便看一下 deities 有幾筆。
 */
const ABOUT_FACT_KEYS: { field: keyof AboutFacts; dbKey: string; fallback: string }[] = [
  { field: 'fact1Value', dbKey: 'about_fact1_value', fallback: '1984' },
  { field: 'fact1Label', dbKey: 'about_fact1_label', fallback: '建壇年份' },
  { field: 'fact2Value', dbKey: 'about_fact2_value', fallback: '80+' },
  { field: 'fact2Label', dbKey: 'about_fact2_label', fallback: '祀奉神尊' },
];

export const DEFAULT_ABOUT_FACTS: AboutFacts = {
  fact1Value: '1984', fact1Label: '建壇年份',
  fact2Value: '80+', fact2Label: '祀奉神尊',
};

/** 讀不到就退回預設值：Supabase 閒置暫停時首頁不該因此開天窗 */
export const getAboutFacts = async (): Promise<AboutFacts> => {
  try {
    const { data, error } = await supabase.from('site_settings')
      .select('key,value').in('key', ABOUT_FACT_KEYS.map(k => k.dbKey));
    if (error) throw error;
    if (!data || data.length === 0) return DEFAULT_ABOUT_FACTS;
    const map = new Map(data.map(r => [r.key as string, ((r.value ?? '') as string).trim()]));
    const out = {} as AboutFacts;
    for (const k of ABOUT_FACT_KEYS) out[k.field] = map.get(k.dbKey) || k.fallback;
    return out;
  } catch (e) {
    console.warn('讀取關於我們數字卡失敗，改用預設值:', e);
    return DEFAULT_ABOUT_FACTS;
  }
};

export const saveAboutFacts = async (facts: AboutFacts): Promise<void> => {
  const rows = ABOUT_FACT_KEYS.map(k => ({ key: k.dbKey, value: facts[k.field], updated_at: new Date().toISOString() }));
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) { console.error('Error saving about facts:', error); throw error; }
};

// ─── 天上聖母經全文（site_settings 的 scripture_full_text）──────────────────
// 2026-11-09 廟方要後台能直接編輯全文。全文與 136 段是兩件事：段落是為了配插圖切的，
// 不是經文本身的分段，所以全文另存一份。沒存過就是空字串，全文頁退回由 136 段接起來。
// 沿用 site_settings：它本來就是訪客讀得到的公開內容。

const SCRIPTURE_FULL_KEY = 'scripture_full_text';

/** 只拿掉頭尾的空行與每行行尾的空白（看不見、也不影響顯示），行首與行內的空白一個都不動 */
const tidyFullText = (text: string): string =>
  text.replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\n')
    .replace(/^\n+/, '').replace(/\n+$/, '');

export const getScriptureFullText = async (): Promise<string> => {
  try {
    const { data, error } = await supabase.from('site_settings')
      .select('value').eq('key', SCRIPTURE_FULL_KEY).maybeSingle();
    if (error) throw error;
    // 不可以 trim()：它會連第一行開頭的全形空白一起削掉，而廟方的空白是要照樣顯示的
    return tidyFullText((data?.value ?? '') as string);
  } catch (e) {
    console.warn('讀取天上聖母經全文失敗，改用各段經文:', e);
    return '';
  }
};

export const saveScriptureFullText = async (text: string): Promise<void> => {
  const { error } = await supabase.from('site_settings')
    .upsert({ key: SCRIPTURE_FULL_KEY, value: tidyFullText(text), updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) { console.error('Error saving scripture full text:', error); throw error; }
};

// ─── 首頁影片（site_settings 的 home_video_ 系列，後台「多媒體管理」）──────────
// 沿用 site_settings，不另外開表：這只是幾個字串。

const HOME_VIDEO_KEYS: { field: keyof HomeVideo; dbKey: string }[] = [
  { field: 'id',        dbKey: 'home_video_id' },
  { field: 'heading',   dbKey: 'home_video_heading' },
  { field: 'title',     dbKey: 'home_video_title' },
  { field: 'author',    dbKey: 'home_video_author' },
  { field: 'coverPath', dbKey: 'home_video_cover' },
];

/**
 * 保底值＝2026-10-24 廟方給的那一支。它的封面是預先做好放在 public/ 的
 * （`home-video-UxMaZ5WRrdE.webp|jpg`），所以 coverPath 是空的。
 */
export const DEFAULT_HOME_VIDEO: HomeVideo = {
  id: 'UxMaZ5WRrdE',
  heading: '2025 進香回顧',
  title: '2025古亭和聖壇進香回顧',
  author: '拾九影像創作',
  coverPath: '',
};

/**
 * 首頁影片的封面要從哪裡拿（給 VideoFacade 的 `cover`／`coverSrc`）。前台與後台預覽共用。
 * 1. 後台存檔時抓進 site-images 的那一張（`coverPath`）——正常情況都走這條。
 * 2. 保底那一支用 public/ 預先做好的 `home-video-<id>.webp|jpg`
 *    （`scripts/build-shower-covers.js --prefix=home-video-` 產生、檔名列在 `vite.config.ts` 的 `HERO_FILES`）。
 * 3. 都沒有（存檔時抓圖失敗）才直連 i.ytimg.com——違反 VideoFacade「沒按播放不向 Google 要東西」
 *    那條原則，但比一塊空白的框好。後台存檔時會提示廟方重存一次。
 */
export const homeVideoCover = (v: HomeVideo): { cover?: string; coverSrc?: string } =>
  v.coverPath ? { coverSrc: getSiteImagePublicUrl(v.coverPath) }
  : v.id === DEFAULT_HOME_VIDEO.id ? { cover: `home-video-${v.id}` }
  : { coverSrc: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` };

/** 讀不到或後台沒設過就退回保底那一支：Supabase 閒置暫停時首頁不該開天窗 */
export const getHomeVideo = async (): Promise<HomeVideo> => {
  try {
    const { data, error } = await supabase.from('site_settings')
      .select('key,value').in('key', HOME_VIDEO_KEYS.map(k => k.dbKey));
    if (error) throw error;
    const map = new Map((data || []).map(r => [r.key as string, ((r.value ?? '') as string).trim()]));
    // 沒有 id 就整組退回保底，不要拿保底的大標配一支別的影片
    if (!map.get('home_video_id')) return DEFAULT_HOME_VIDEO;
    const out = {} as HomeVideo;
    for (const k of HOME_VIDEO_KEYS) out[k.field] = map.get(k.dbKey) ?? '';
    return out;
  } catch (e) {
    console.warn('讀取首頁影片設定失敗，改用預設影片:', e);
    return DEFAULT_HOME_VIDEO;
  }
};

export const saveHomeVideo = async (v: HomeVideo): Promise<void> => {
  const now = new Date().toISOString();
  const rows = HOME_VIDEO_KEYS.map(k => ({ key: k.dbKey, value: v[k.field].trim(), updated_at: now }));
  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) { console.error('Error saving home video:', error); throw error; }
};

/**
 * 從廟方貼上的東西取出 YouTube 影片 id。吃得下 watch?v=、youtu.be/、shorts/、
 * embed/、live/ 這幾種網址，也吃得下直接貼 11 碼的 id。認不出來回 null。
 */
export const parseYouTubeId = (input: string): string | null => {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
};

/** 用 YouTube 的 oEmbed 取影片標題與頻道名（這支有開 CORS）。拿不到回 null，由廟方自己填 */
export const fetchYouTubeInfo = async (id: string): Promise<{ title: string; author: string } | null> => {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const j = await res.json();
    return { title: String(j.title ?? ''), author: String(j.author_name ?? '') };
  } catch {
    return null;
  }
};

/**
 * 把 YouTube 的預覽圖抓下來、存進我們自己的 site-images，回傳路徑。
 *
 * **只在後台存檔那一刻向 Google 要一次圖**，信眾載首頁時拿的是我們自己的副本——
 * 這是 VideoFacade 「沒按播放之前不向 Google 發請求」那條原則的延續，
 * 只是把原本要工程師跑的 `build-shower-covers.js` 換成後台按一下。
 *
 * maxresdefault 不是每支都有（舊影片或低畫質上傳會 404），退到 sddefault 再退 hqdefault。
 * 後兩者是 4:3、上下補了黑邊，封面用 object-cover 顯示會自然裁掉。
 * 全部抓不到回 null：前台會退回直連 i.ytimg.com，至少不會開天窗。
 */
export const uploadHomeVideoCover = async (id: string): Promise<string | null> => {
  for (const name of ['maxresdefault', 'sddefault', 'hqdefault']) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`);
      if (!res.ok) continue;
      const raw = await res.blob();
      const blob = await shrinkImage(new File([raw], `${id}.jpg`, { type: raw.type || 'image/jpeg' }), 1280);
      const path = `home-video/${id}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET)
        .upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '3600', upsert: false });
      if (error) throw error;
      return path;
    } catch (e) {
      console.warn(`抓 YouTube 預覽圖 ${name} 失敗:`, e);
    }
  }
  return null;
};

// ─── 遷址募款方案（金額當欄、回饋項目當列的矩陣表）──────────────────────────

/** cells 少於 tiers 時補空字串：後台加了一欄但還沒填格子，前台不該因此壞版 */
const normalizePlanRows = (rows: unknown, tierCount: number): RelocationPlanRow[] =>
  (Array.isArray(rows) ? rows : []).map((r) => {
    const row = (r ?? {}) as { label?: unknown; cells?: unknown };
    const cells = Array.isArray(row.cells) ? row.cells.map(c => String(c ?? '')) : [];
    while (cells.length < tierCount) cells.push('');
    return { label: String(row.label ?? ''), cells: cells.slice(0, tierCount) };
  });

const mapPlanRow = (r: Record<string, unknown>): RelocationPlan => {
  const tiers = (Array.isArray(r.tiers) ? r.tiers : []).map(t => String(t ?? ''));
  return {
    id: String(r.id),
    sortOrder: Number(r.sort_order ?? 0),
    title: (r.title as string) || '',
    amountHeader: (r.amount_header as string) || '',
    intro: (r.intro as string) || '',
    tiers,
    rows: normalizePlanRows(r.rows, tiers.length),
    note: (r.note as string) || '',
    isVisible: (r.is_visible as boolean) ?? true,
  };
};

export const getRelocationPlans = async (includeHidden = false): Promise<RelocationPlan[]> => {
  let query = supabase.from('relocation_plans').select('*').order('sort_order', { ascending: true });
  if (!includeHidden) query = query.eq('is_visible', true);
  const { data, error } = await query;
  // 與 getAboutSections 同理：表還沒建對訪客不是錯誤，交給呼叫端決定怎麼記錄
  if (error) throw error;
  return (data || []).map(mapPlanRow);
};

export const createRelocationPlan = async (data: RelocationPlanData): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('relocation_plans').insert({
    id,
    sort_order: data.sortOrder,
    title: data.title || null,
    amount_header: data.amountHeader || null,
    intro: data.intro || null,
    tiers: data.tiers,
    rows: data.rows,
    note: data.note || null,
    is_visible: data.isVisible,
  });
  if (error) { console.error('Error creating relocation plan:', error); throw error; }
  return id;
};

export const updateRelocationPlan = async (id: string, patch: Partial<RelocationPlanData>): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if ('sortOrder' in patch)    row.sort_order    = patch.sortOrder;
  if ('title' in patch)        row.title         = patch.title || null;
  if ('amountHeader' in patch) row.amount_header = patch.amountHeader || null;
  if ('intro' in patch)        row.intro         = patch.intro || null;
  if ('tiers' in patch)        row.tiers         = patch.tiers;
  if ('rows' in patch)         row.rows          = patch.rows;
  if ('note' in patch)         row.note          = patch.note || null;
  if ('isVisible' in patch)    row.is_visible    = patch.isVisible;
  const { error } = await supabase.from('relocation_plans').update(row).eq('id', id);
  if (error) { console.error('Error updating relocation plan:', error); throw error; }
};

export const deleteRelocationPlan = async (id: string): Promise<void> => {
  const { error } = await supabase.from('relocation_plans').delete().eq('id', id);
  if (error) { console.error('Error deleting relocation plan:', error); throw error; }
};

// ─── 首頁「遷址募款」摘要 ────────────────────────────────────────────────────
// 沿用 site_settings，不另外開表：這只是兩個字串，為它建一張表沒有意義。
// 留空時前台會退回 /relocation 的第一個段落，所以不必強迫填。

const RELOCATION_HOME_KEYS = {
  heading: 'relocation_home_heading',
  body: 'relocation_home_body',
};

export const getRelocationHome = async (): Promise<RelocationHome> => {
  try {
    const { data, error } = await supabase.from('site_settings')
      .select('key,value').in('key', Object.values(RELOCATION_HOME_KEYS));
    if (error) throw error;
    const map = new Map((data || []).map(r => [r.key as string, ((r.value ?? '') as string)]));
    return {
      heading: (map.get(RELOCATION_HOME_KEYS.heading) || '').trim(),
      body: (map.get(RELOCATION_HOME_KEYS.body) || '').trim(),
    };
  } catch (e) {
    console.warn('讀取首頁遷址摘要失敗:', e);
    return { heading: '', body: '' };
  }
};

export const saveRelocationHome = async (v: RelocationHome): Promise<void> => {
  const now = new Date().toISOString();
  const { error } = await supabase.from('site_settings').upsert([
    { key: RELOCATION_HOME_KEYS.heading, value: v.heading, updated_at: now },
    { key: RELOCATION_HOME_KEYS.body, value: v.body, updated_at: now },
  ], { onConflict: 'key' });
  if (error) { console.error('Error saving relocation home summary:', error); throw error; }
};


// ─── 歲時節慶（deity_feasts）────────────────────────────────────────────────
// 每年重複的日子（聖誕、節日）。單次活動在 blessing_events，兩張表刻意分開，
// 理由見 supabase/migrations/deity_feasts.sql 的檔頭。

const mapFeastRow = (r: Record<string, unknown>): DeityFeast => ({
  id:           String(r.id),
  title:        String(r.title ?? ''),
  calendarType: (r.calendar_type as DeityFeast['calendarType']) ?? 'lunar',
  lunarMonth:   r.lunar_month === null || r.lunar_month === undefined ? null : Number(r.lunar_month),
  lunarDay:     r.lunar_day   === null || r.lunar_day   === undefined ? null : Number(r.lunar_day),
  isLeapMonth:  Boolean(r.is_leap_month),
  solarMonth:   r.solar_month === null || r.solar_month === undefined ? null : Number(r.solar_month),
  solarDay:     r.solar_day   === null || r.solar_day   === undefined ? null : Number(r.solar_day),
  jieqi:        (r.jieqi as string | null) ?? null,
  note:         String(r.note ?? ''),
  isVisible:    Boolean(r.is_visible),
  sortOrder:    Number(r.sort_order ?? 0),
});

/** 資料列。型態決定要送哪幾個欄位——送錯會撞上 deity_feasts_date_fields 這條 CHECK */
const feastRow = (d: DeityFeastData) => ({
  title:         d.title,
  calendar_type: d.calendarType,
  lunar_month:   d.calendarType === 'lunar' ? d.lunarMonth : null,
  lunar_day:     d.calendarType === 'lunar' ? d.lunarDay   : null,
  is_leap_month: d.calendarType === 'lunar' ? d.isLeapMonth : false,
  solar_month:   d.calendarType === 'solar' ? d.solarMonth : null,
  solar_day:     d.calendarType === 'solar' ? d.solarDay   : null,
  jieqi:         d.calendarType === 'jieqi' ? d.jieqi      : null,
  note:          d.note,
  is_visible:    d.isVisible,
  sort_order:    d.sortOrder,
});

export const getDeityFeasts = async (includeHidden = false): Promise<DeityFeast[]> => {
  let query = supabase.from('deity_feasts').select('*')
    .order('lunar_month', { ascending: true, nullsFirst: false })
    .order('lunar_day',   { ascending: true, nullsFirst: false })
    .order('sort_order',  { ascending: true });
  if (!includeHidden) query = query.eq('is_visible', true);
  const { data, error } = await query;
  // 不寫 console.error：表還沒建（migration 未跑）對訪客不是錯誤，前台會顯示空狀態。
  // 要不要當成錯誤由呼叫端決定——後台才需要大聲抱怨。
  if (error) throw error;
  return (data || []).map(mapFeastRow);
};

/** 新增一筆，回傳新的 id。id 由客戶端產：anon 不可 select 讀回（RLS） */
export const createDeityFeast = async (data: DeityFeastData): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('deity_feasts').insert({ id, ...feastRow(data) });
  if (error) { console.error('Error creating deity feast:', error); throw error; }
  return id;
};

/**
 * 更新。**日期型態一改就整組欄位重送**，不做部分更新——
 * 只改 calendar_type 卻留著舊型態的欄位，會撞上 CHECK 而整筆存不進去。
 */
export const updateDeityFeast = async (id: string, data: DeityFeastData): Promise<void> => {
  const { error } = await supabase.from('deity_feasts')
    .update({ ...feastRow(data), updated_at: new Date().toISOString() }).eq('id', id);
  if (error) { console.error('Error updating deity feast:', error); throw error; }
};

export const deleteDeityFeast = async (id: string): Promise<void> => {
  const { error } = await supabase.from('deity_feasts').delete().eq('id', id);
  if (error) { console.error('Error deleting deity feast:', error); throw error; }
};

// ─── 定期共修場次（regular_sessions）────────────────────────────────────────
// 誦經祈福這類每月都辦、日期由廟方當月決定的活動。見 regular_sessions.sql 檔頭。

const mapRegularSession = (r: Record<string, unknown>): RegularSession => ({
  id:          String(r.id),
  title:       String(r.title ?? ''),
  sessionDate: String(r.session_date ?? ''),
  sessionTime: String(r.session_time ?? ''),
  note:        String(r.note ?? ''),
  isVisible:   Boolean(r.is_visible),
  createdAt:   String(r.created_at ?? ''),
});

/**
 * 定期共修場次。RLS 讓訪客只讀得到 is_visible 的，所以前台不必自己濾。
 * **表不存在（migration 沒跑）時回空陣列而不是丟例外**：歲時節慶上這是配角，
 * 讓整頁因為它掛掉不值得。聖誕讀不到才算整頁失敗，見 CalendarPage。
 */
export const getRegularSessions = async (): Promise<RegularSession[]> => {
  const { data, error } = await supabase
    .from('regular_sessions')
    .select('*')
    .order('session_date', { ascending: true });
  if (error) { console.error('Error fetching regular sessions:', error); return []; }
  return (data || []).map(mapRegularSession);
};

const regularRow = (d: RegularSessionData) => ({
  title:        d.title.trim() || '誦經祈福',
  session_date: d.sessionDate,
  session_time: d.sessionTime.trim() || null,
  note:         d.note.trim() || null,
  is_visible:   d.isVisible,
});

export const createRegularSession = async (d: RegularSessionData): Promise<RegularSession> => {
  const { data, error } = await supabase.from('regular_sessions').insert([regularRow(d)]).select().single();
  if (error) { console.error('Error creating regular session:', error); throw error; }
  return mapRegularSession(data);
};

export const updateRegularSession = async (id: string, d: Partial<RegularSessionData>): Promise<void> => {
  const row: Record<string, unknown> = {};
  if (d.title       !== undefined) row.title        = d.title.trim() || '誦經祈福';
  if (d.sessionDate !== undefined) row.session_date = d.sessionDate;
  if (d.sessionTime !== undefined) row.session_time = d.sessionTime.trim() || null;
  if (d.note        !== undefined) row.note         = d.note.trim() || null;
  if (d.isVisible   !== undefined) row.is_visible   = d.isVisible;
  row.updated_at = new Date().toISOString();
  const { error } = await supabase.from('regular_sessions').update(row).eq('id', id);
  if (error) { console.error('Error updating regular session:', error); throw error; }
};

export const deleteRegularSession = async (id: string): Promise<void> => {
  const { error } = await supabase.from('regular_sessions').delete().eq('id', id);
  if (error) { console.error('Error deleting regular session:', error); throw error; }
};

// ─── 進香洗澡車（媽祖進香）─────────────────────────────────────────────────
// 香客查位置、志工打卡都走 SECURITY DEFINER RPC：shower_trucks 裡有 checkin_key，
// 那是志工的憑證，anon 對兩張表都沒有直接權限。見 shower_trucks.sql 的檔頭。

/**
 * 香客頁的資料。**回傳不含 checkin_key**。
 * 表或 RPC 不存在（migration 沒跑）時回空陣列——這一頁空著比白屏好。
 */
export const getShowerLocations = async (): Promise<ShowerTruckLocation[]> => {
  const { data, error } = await supabase.rpc('get_shower_locations');
  if (error || !Array.isArray(data)) return [];
  return (data as any[]).map(r => ({
    id:        String(r.id),
    name:      String(r.name ?? ''),
    // 座標可能是 null（志工只填了地標）。轉成 undefined 讓前台一個 if 就判斷得出來
    lat:       r.lat === null || r.lat === undefined ? undefined : Number(r.lat),
    lng:       r.lng === null || r.lng === undefined ? undefined : Number(r.lng),
    place:     r.place ?? undefined,
    note:      r.note ?? undefined,
    checkedAt: r.checked_at ?? undefined,
  }));
};

/**
 * 志工打卡。成功回車名；車不存在或已隱藏回 null。
 *
 * **回 null 與丟例外要分得開**：志工站在田邊，前者代表「這台車被停用了，去問廟方」、
 * 後者代表「訊號不穩，再按一次」。給錯指示會讓人在原地反覆按一個不會成功的按鈕。
 */
/** 函式不存在（migration 還沒跑）。PostgREST 回 PGRST202 */
const isMissingFn = (e: { code?: string } | null): boolean => !!e && e.code === 'PGRST202';

/** 打卡密碼不對時丟這個，前台據此叫志工重新輸入（RPC 用 28P01 回報） */
export class ShowerPasswordError extends Error {}

/**
 * 打卡密碼對不對（沒設密碼也回 true）。見 shower_checkin_password.sql。
 * **函式還不存在時當成「不需要密碼」**：程式可能比 migration 先上線，
 * 那段時間打卡要照舊能用，不能卡在一個永遠驗不過的密碼框。
 */
export const verifyShowerCheckinPassword = async (password: string): Promise<boolean> => {
  const { data, error } = await supabase.rpc('shower_checkin_verify', { p_password: password });
  if (isMissingFn(error)) return true;
  if (error) { console.error('Error verify shower password:', error); throw error; }
  return data === true;
};

export const showerCheckin = async (
  truckId: string,
  loc: { lat?: number; lng?: number; place?: string; note?: string },
  password = '',
): Promise<string | null> => {
  const args = {
    p_truck_id: truckId,
    p_lat:   loc.lat ?? null,
    p_lng:   loc.lng ?? null,
    p_place: loc.place ?? null,
    p_note:  loc.note ?? null,
  };
  let { data, error } = await supabase.rpc('shower_checkin', { ...args, p_password: password });
  // migration 還沒跑：資料庫只有舊的五參數版本，退回去叫它
  if (isMissingFn(error)) ({ data, error } = await supabase.rpc('shower_checkin', args));
  if (error?.code === '28P01') throw new ShowerPasswordError('打卡密碼不正確');
  if (error) { console.error('Error shower checkin:', error); throw error; }
  return (data as string | null) ?? null;
};

/** 後台：讀目前的打卡密碼（null＝表還沒建、''＝沒設） */
export const getShowerCheckinPassword = async (): Promise<string | null> => {
  const { data, error } = await supabase
    .from('shower_checkin_password').select('password').eq('id', true).maybeSingle();
  if (error) { console.error('Error get shower password:', error); return null; }
  return String(data?.password ?? '');
};

/** 後台：設定打卡密碼（空字串＝不需要密碼） */
export const setShowerCheckinPassword = async (password: string): Promise<void> => {
  const { error } = await supabase.from('shower_checkin_password')
    .upsert({ id: true, password: password.trim() || null, updated_at: new Date().toISOString() });
  if (error) { console.error('Error set shower password:', error); throw error; }
};

// ── 後台：洗澡車管理（只有管理員，走一般的表存取） ──
const mapShowerTruck = (r: Record<string, unknown>): ShowerTruckAdmin => ({
  id:        String(r.id),
  name:      String(r.name ?? ''),
  isActive:  Boolean(r.is_active),
  sortOrder: Number(r.sort_order ?? 0),
  createdAt: String(r.created_at ?? ''),
});

export const getShowerTrucks = async (): Promise<ShowerTruckAdmin[]> => {
  const { data, error } = await supabase
    .from('shower_trucks').select('*').order('sort_order').order('created_at');
  if (error) { console.error('Error fetching shower trucks:', error); throw error; }
  return (data || []).map(mapShowerTruck);
};

export const createShowerTruck = async (name: string, sortOrder: number): Promise<ShowerTruckAdmin> => {
  const { data, error } = await supabase
    .from('shower_trucks').insert([{ name, sort_order: sortOrder }]).select().single();
  if (error) { console.error('Error creating shower truck:', error); throw error; }
  return mapShowerTruck(data);
};

export const updateShowerTruck = async (
  id: string, d: Partial<{ name: string; isActive: boolean; sortOrder: number }>,
): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.name      !== undefined) row.name       = d.name;
  if (d.isActive  !== undefined) row.is_active  = d.isActive;
  if (d.sortOrder !== undefined) row.sort_order = d.sortOrder;
  const { error } = await supabase.from('shower_trucks').update(row).eq('id', id);
  if (error) { console.error('Error updating shower truck:', error); throw error; }
};

export const deleteShowerTruck = async (id: string): Promise<void> => {
  const { error } = await supabase.from('shower_trucks').delete().eq('id', id);
  if (error) { console.error('Error deleting shower truck:', error); throw error; }
};

// ─── 刪除紀錄（deleted_registrations.sql，2026-11-29）──────────────────────
/**
 * 捐款刪除。點燈／祈福／法會各有自己的刪除，捐款原本沒有（只能進 SQL Editor 刪）。
 * 資料庫的 BEFORE DELETE 觸發器會先把整列存進 deleted_registrations、開過收據的直接擋下，
 * 所以這裡不必自己備份或檢查收據——**也不可以繞過觸發器**（例如改成 RPC 用 service role 刪）。
 */
export const deleteDonation = async (id: string): Promise<void> => {
  const { data, error } = await supabase.from('donations').delete().eq('id', id).select('id');
  if (error) throw error;
  if ((data?.length ?? 0) === 0) throw new Error('找不到這筆捐款，可能已經被刪除');
};

export interface DeletedRegistration {
  id: string;
  sourceTable: 'lamp_registrations' | 'blessing_registrations' | 'fahui_registrations' | 'donations' | string;
  sourceId: string;
  /** 刪除前那一列的原樣（snake_case），用 mapLampRow／mapBlessingReg／mapFahuiRow／mapDonationRow 還原 */
  data: Record<string, any>;
  deletedAt: string;
  /** 刪除者的 auth uid；在 SQL Editor 刪的是 NULL */
  deletedBy?: string;
}

/** 收入管理的「已刪除」。表還沒建（SQL 還沒跑）時回空陣列，不讓整個後台壞掉 */
export const getDeletedRegistrations = async (): Promise<DeletedRegistration[]> => {
  const { data, error } = await supabase.from('deleted_registrations').select('*').order('deleted_at', { ascending: false }).limit(500);
  if (error) { if (isMissing(error)) return []; console.error(error); return []; }
  return (data ?? []).map(r => ({
    id: r.id, sourceTable: r.source_table, sourceId: r.source_id, data: r.data ?? {},
    deletedAt: r.deleted_at, deletedBy: r.deleted_by ?? undefined,
  }));
};

// ─── 遷址募款明細公告（2026-11-29）──────────────────────────────────────────
/**
 * 廟方每月手填的八個數字，顯示在 /relocation（RelocationPage 的 RelocationReportCard）。
 * **刻意手填、不從 donations 自動算**：月供養（定期定額）不走網站登記，
 * 很多單次捐款也是現場或直接匯款，網站資料只是其中一部分，自動算出來的數字會比實際少。
 * 存在 site_settings 一個 key（JSON），anon 讀得到——本來就是要公開的數字，不含個資。
 * 本月合計兩欄（totalCount／totalAmount）已不使用：一律用單次＋月供養自動加總，欄位留著只為相容舊存的 JSON。
 */
export interface RelocationReport {
  /** 公告的月份，yyyy-mm */
  month: string;
  singleCount: string; singleAmount: string;
  monthlyCount: string; monthlyAmount: string;
  totalCount: string; totalAmount: string;
  cumulativeDonors: string; cumulativeAmount: string;
}
export const EMPTY_RELOCATION_REPORT: RelocationReport = {
  month: '', singleCount: '', singleAmount: '', monthlyCount: '', monthlyAmount: '',
  totalCount: '', totalAmount: '', cumulativeDonors: '', cumulativeAmount: '',
};
const RELOCATION_REPORT_KEY = 'relocation_report';

export const getRelocationReport = async (): Promise<RelocationReport> => {
  try {
    const { data, error } = await supabase.from('site_settings').select('value').eq('key', RELOCATION_REPORT_KEY).maybeSingle();
    if (error) throw error;
    if (!data?.value) return EMPTY_RELOCATION_REPORT;
    const v = JSON.parse(String(data.value));
    const out = { ...EMPTY_RELOCATION_REPORT };
    (Object.keys(out) as (keyof RelocationReport)[]).forEach(k => { if (v[k] != null) out[k] = String(v[k]); });
    return out;
  } catch (e) {
    console.warn('讀取遷址募款明細失敗:', e);
    return EMPTY_RELOCATION_REPORT;
  }
};

export const saveRelocationReport = async (r: RelocationReport): Promise<void> => {
  const { error } = await supabase.from('site_settings').upsert(
    [{ key: RELOCATION_REPORT_KEY, value: JSON.stringify(r), updated_at: new Date().toISOString() }], { onConflict: 'key' });
  if (error) { console.error('Error saving relocation report:', error); throw error; }
};

// ─── 和聖壇的足跡（photo_memories.sql，首頁曬衣繩，2026-12-06）─────────────────
export interface PhotoMemory {
  id: string;
  sortOrder: number;
  /** `/memories/xxx.jpg`＝網站內建；其餘是 site-images bucket 的路徑 */
  imagePath: string;
  caption: string;
  isVisible: boolean;
}

const mapMemory = (r: any): PhotoMemory => ({
  id: r.id, sortOrder: r.sort_order ?? 0, imagePath: r.image_path ?? '', caption: r.caption ?? '', isVisible: r.is_visible !== false,
});

/** 照片網址：內建的直接用，上傳的走 /si/ 代理（見 getSiteImagePublicUrl） */
export const memoryImageUrl = (path: string): string => (path.startsWith('/') ? path : getSiteImagePublicUrl(path));

/** 前台用 includeHidden=false（RLS 本來就只給顯示中的）；表還沒建時回 null，前台退回內建清單 */
export const getPhotoMemories = async (includeHidden = false): Promise<PhotoMemory[] | null> => {
  let q = supabase.from('photo_memories').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true });
  if (!includeHidden) q = q.eq('is_visible', true);
  const { data, error } = await q;
  if (error) { if (isMissing(error)) return null; console.error(error); throw error; }
  return (data ?? []).map(mapMemory);
};

export const updatePhotoMemory = async (id: string, p: Partial<Pick<PhotoMemory, 'caption' | 'isVisible' | 'sortOrder'>>): Promise<void> => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (p.caption !== undefined) row.caption = p.caption;
  if (p.isVisible !== undefined) row.is_visible = p.isVisible;
  if (p.sortOrder !== undefined) row.sort_order = p.sortOrder;
  const { error } = await supabase.from('photo_memories').update(row).eq('id', id);
  if (error) throw error;
};

export const reorderPhotoMemories = async (ids: string[]): Promise<void> => {
  for (let i = 0; i < ids.length; i++) {
    const { error } = await supabase.from('photo_memories').update({ sort_order: i }).eq('id', ids[i]);
    if (error) throw error;
  }
};

/**
 * 上傳一張新照片並排到最後。**一定重新編碼一次**：shrinkImage 遇到夠小的檔案會原檔上傳，
 * 手機照片原檔帶 EXIF（含 GPS 拍攝地點），這裡的照片是要公開在首頁的，不可以把定位一起送出去。
 */
export const addPhotoMemory = async (file: File, sortOrder: number): Promise<PhotoMemory> => {
  let blob: Blob = await shrinkImage(file, 1600, 0.82);
  if (blob === file) {
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d')!.drawImage(bmp, 0, 0);
    blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('照片轉檔失敗'))), 'image/jpeg', 0.85));
  }
  const path = `memories/${Date.now()}.jpg`;
  const up = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from('photo_memories').insert({ image_path: path, caption: '', sort_order: sortOrder, is_visible: false }).select('*').single();
  if (error) throw error;
  return mapMemory(data);
};

/** 刪掉一張。上傳的連 storage 的圖檔一起刪；內建的（/memories/）只刪紀錄 */
export const deletePhotoMemory = async (m: PhotoMemory): Promise<void> => {
  const { error } = await supabase.from('photo_memories').delete().eq('id', m.id);
  if (error) throw error;
  if (!m.imagePath.startsWith('/')) await supabase.storage.from(SITE_IMAGES_BUCKET).remove([m.imagePath]);
};
