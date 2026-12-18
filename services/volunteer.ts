/** 志工報名（各種活動通用；第一個是承心淨灘 /beach-cleanup）。資料表與名額規則：supabase/migrations/volunteer_activities_2026_12.sql */
import { newUuid, supabase } from './supabase';
import { getSource } from './attribution';
import { notifyRegistration } from './notifyRegistration';
import content from '../content/beach-cleanup.json';

export type Companion = { name: string; minor: boolean };
export type VolunteerSeat = { key: string; quota: number; taken: number; deadline: string; open: boolean };
export type VolunteerSignup = {
  id: string; created_at: string; name: string; phone: string; line_id: string | null; sessions: string[];
  companions: Companion[]; people: number; status: 'pending' | 'contacted' | 'cancelled'; source: string | null;
  note: string | null; session_text: string | null; last_date: string | null;
};
export type VolunteerSession = {
  key: string; activity: string; title: string; event_date: string; time_text: string; place: string;
  quota: number; deadline: string; closed: boolean;
};
export type CleanupSession = (typeof content.sessions)[number];
export const cleanupSessions: CleanupSession[] = content.sessions;

const WEEK = '日一二三四五六';
/** 2027-01-10 → 1/10（日） */
export const cleanupDay = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${m}/${d}（${WEEK[new Date(y, m - 1, d).getDay()]}）`;
};
const todayTaipei = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
/** 還有沒有任何一場在收件（看日期）。環島頁、首頁與選單的入口用：兩場都截止就自己消失 */
export const cleanupRecruiting = (key?: string) => cleanupSessions.some(s => (!key || s.key === key) && todayTaipei() <= s.deadline);
/** 兩場都辦完了沒。選單項目留到最後一場結束，已報名的人才找得到集合資訊 */
export const cleanupOver = () => cleanupSessions.every(s => todayTaipei() > s.date);

/** null＝讀不到（SQL 還沒跑、網路不通），前台改請人用 LINE 報名，不給一張送不出去的表 */
export const getVolunteerSeats = async (): Promise<VolunteerSeat[] | null> => {
  const { data, error } = await supabase.rpc('volunteer_seats');
  if (error || !Array.isArray(data)) return null;
  // 這張表以後有別的活動，只留淨灘這兩場；少一場就當讀不到
  const mine = (data as VolunteerSeat[]).filter(s => cleanupSessions.some(c => c.key === s.key));
  return mine.length === cleanupSessions.length ? mine : null;
};

/** 名額與截止日由資料庫把關，錯誤訊息是 VOLUNTEER_FULL:場次:剩幾位／VOLUNTEER_CLOSED:場次。anon 只有 INSERT，不可 .select() 讀回 */
export const submitVolunteerSignup = async (d: { name: string; phone: string; lineId: string; sessions: string[]; companions: Companion[] }): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('volunteer_signups').insert([{
    id, name: d.name.trim(), phone: d.phone.trim(), line_id: d.lineId.trim() || null, sessions: d.sessions,
    companions: d.companions.map(c => ({ name: c.name.trim(), minor: c.minor })), source: getSource(),
  }]);
  if (error) throw error;
  notifyRegistration('volunteer_signups', id);
  return id;
};

// ── 後台 ──
export const getVolunteerSignups = async (): Promise<VolunteerSignup[]> => {
  const { data, error } = await supabase.from('volunteer_signups').select('*').order('created_at', { ascending: true });
  if (error) throw error;
  return data as VolunteerSignup[];
};
export const getVolunteerSessions = async (): Promise<VolunteerSession[]> => {
  const { data, error } = await supabase.from('volunteer_sessions').select('*').order('event_date');
  if (error) throw error;
  return data as VolunteerSession[];
};
/** 後台代為報名：狀態直接是「已聯絡」（人就是剛聯絡過的），不寄通知信給廟方自己；名額與截止日不擋 */
export const addVolunteerSignup = async (d: { name: string; phone: string; sessions: string[]; companions: Companion[]; note: string; source: string }): Promise<string> => {
  const id = newUuid();
  const { error } = await supabase.from('volunteer_signups').insert([{
    id, name: d.name.trim(), phone: d.phone.trim(), sessions: d.sessions, status: 'contacted', note: d.note.trim() || null,
    companions: d.companions.map(c => ({ name: c.name.trim(), minor: c.minor })), source: d.source,
  }]);
  if (error) throw new Error(error.message.includes('VOLUNTEER_BAD') ? '資料不完整，請檢查姓名、電話與同行的人' : error.message);
  return id;
};
/** 更新要確認真的改到：RLS 擋下時不會報錯，只會影響 0 列 */
const must = async (q: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('這筆資料剛被別人改過，畫面已更新，請再確認一次');
};
/** 帶著畫面上的舊值去比對：別人剛改過這筆就改不到、會報錯。不比對的話，舊畫面按一下會把已取消的報名救回來、佔掉名額 */
export const updateVolunteerSignup = (r: VolunteerSignup, patch: Partial<Pick<VolunteerSignup, 'status' | 'sessions'>>) =>
  must(supabase.from('volunteer_signups').update(patch).eq('id', r.id).eq('status', r.status).eq('sessions', `{${r.sessions.join(',')}}`).select('id'));
export const deleteVolunteerSignup = (id: string) => must(supabase.from('volunteer_signups').delete().eq('id', id).select('id'));
export const saveVolunteerSession = (s: Partial<VolunteerSession>, key?: string) => key
  ? must(supabase.from('volunteer_sessions').update(s).eq('key', key).select('key'))
  : must(supabase.from('volunteer_sessions').insert([{ ...s, key: `s${newUuid().replace(/-/g, '').slice(0, 12)}` }]).select('key'));
export const deleteVolunteerSession = (key: string) => must(supabase.from('volunteer_sessions').delete().eq('key', key).select('key'));
