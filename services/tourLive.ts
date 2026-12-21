/**
 * 2027 承心環島：活動中「抵達打卡」（2026-12-14 廟方）。
 * 2026-12-17 廟方改決定加做 GPS（保母車上的手機），打卡保留當備援：getTourGps，SQL 見 tour_gps_2026_12.sql 檔頭。
 * 資料表與權限見 supabase/migrations/tour_live_2026_12.sql 檔頭。
 *
 * - 環島頁（任何人）只呼叫 get_tour_live()：14 小時內最近一次打卡的站名與時間。
 * - 後台（管理員）打卡、撤銷、看紀錄、清空。
 * - SQL 還沒在正式資料庫執行前，這些呼叫會失敗：環島頁當成「沒有打卡」照行程表走，不會壞。
 */
import { supabase } from './supabase';

/** 「今日行程結束」 */
export const TOUR_END = '__end__';

export type TourLive = { checkin: { stop?: string; end?: boolean; at: string } | null };

export async function getTourLive(): Promise<TourLive | null> {
  // 本機開發測畫面用：?livemock={"checkin":{"stop":"笨港口港口宮","at":"2027-01-12T02:00:00Z"}}（正式站不理這個參數）
  if (import.meta.env.DEV) {
    const m = new URLSearchParams(window.location.search).get('livemock');
    if (m) { try { return JSON.parse(m) as TourLive; } catch { /* 格式錯就當沒有 */ } }
  }
  const { data, error } = await supabase.rpc('get_tour_live');
  if (error || !data) return null;
  return data as TourLive;
}

/** 保母車 15 分鐘前的位置：在兩站之間走了幾成，或在某一站附近。經緯度不會從資料庫出來 */
export type TourGps = { from: string; to: string; f: number; at: string } | { near: string; at: string };

/** SQL 還沒跑、沒有位置、太久沒更新＝null，環島頁照打卡與行程表走 */
export async function getTourGps(): Promise<TourGps | null> {
  // 本機開發測畫面用：?gpsmock={"from":"新營太子宮","to":"朴子配天宮","f":0.5,"at":"2027-01-11T00:00:00Z"}（正式站不理）
  if (import.meta.env.DEV) {
    const m = new URLSearchParams(window.location.search).get('gpsmock');
    if (m) { try { return JSON.parse(m) as TourGps; } catch { /* 格式錯就當沒有 */ } }
  }
  const { data, error } = await supabase.rpc('get_tour_gps');
  return error || !data ? null : data as TourGps;
}

/** 這個位置是停著不動的「最後位置」，不是現在（晚上八點到早上五點，或超過 75 分鐘沒有新的） */
export const gpsResting = (at: string): boolean => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', hour12: false }).format(new Date()));
  return hour >= 20 || hour < 5 || Date.now() - Date.parse(at) > 75 * 60000;
};
export type TourGpsStatus = {
  key: string | null; total: number; live: TourGps | null;
  last: { at: string; acc: number | null; batt: number | null; near: string | null; near_since: string | null } | null;
  closest: { name: string; m: number } | null;
};
export async function getTourGpsStatus(): Promise<TourGpsStatus> {
  if (devGps()) return { key: null, total: 1, live: await getTourGps(), last: null, closest: null };
  const { data, error } = await supabase.rpc('tour_gps_status');
  if (error) throw error;
  const st = data as TourGpsStatus;
  // live 只有「此刻」；晚上八點後、停車休息時信眾看到的是停在最後的位置（tour_gps_hold_2026_12.sql），後台與預覽要一致
  if (!st.live) st.live = await getTourGps().catch(() => null);
  return st;
}
export async function tourGpsClear(): Promise<void> {
  const { error } = await supabase.rpc('tour_gps_clear');
  if (error) throw error;
}

/**
 * 手機上點一下就把 OwnTracks 設好的連結（內含密碼，只能出現在後台）。
 * monitoring 2＝持續回報（GPS 一直開著，手機要插車充）；1＝移動較遠才回報。
 * 2026-12-21 廟方改成 15 分鐘一次（原本 60 秒）。iPhone 是「滿 locatorInterval 秒**或**移動 locatorDisplacement 公尺」就回報，
 * 兩個要一起改：距離留 100 公尺的話，開車時幾秒就傳一次。5 公里約是單車騎 15 分鐘。
 * 代價：在宮廟停不到 15 分鐘可能沒記到（模擬：停 10 分鐘約漏兩成，停 15 分鐘以上不漏），要靠後台打卡補。
 */
export function ownTracksLink(key: string): string {
  const cfg = {
    _type: 'configuration', mode: 3, url: 'https://heshengtan.tw/api/tour-gps', auth: true, username: 'tour', password: key,
    deviceId: 'van', tid: 'HS', monitoring: 2, locatorInterval: 900, moveModeLocatorInterval: 900, locatorDisplacement: 5000, ping: 15,
  };
  return `owntracks:///config?inline=${encodeURIComponent(btoa(JSON.stringify(cfg)))}`;
}

export type TourCheckins = { total: number; recent: { id: number; stop_name: string; checked_at: string }[] };

/** 本機開發：有 ?gpsmock= 就當作已登入的管理員（測 ?preview=1 的試車畫面） */
const devGps = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('gpsmock');
export async function getTourCheckins(): Promise<TourCheckins> {
  if (devGps()) return { total: 0, recent: [] };
  const { data, error } = await supabase.rpc('tour_admin_checkins');
  if (error) throw error;
  return data as TourCheckins;
}

export async function tourCheckin(stop: string): Promise<void> {
  const { error } = await supabase.rpc('tour_checkin', { p_stop: stop });
  if (error) throw error;
}

export async function tourCheckinUndo(id: number): Promise<void> {
  const { error } = await supabase.rpc('tour_checkin_undo', { p_id: id });
  if (error) throw error;
}

export async function tourClearAll(): Promise<number> {
  const { data, error } = await supabase.rpc('tour_clear_all');
  if (error) throw error;
  return data as number;
}

// ─── 每一站的合照（2026-12-16 廟方：打卡後上傳一張合照，顯示在地圖上）─────────────
// 資料表與權限見 supabase/migrations/tour_photos_2026_12.sql 檔頭。SQL 沒跑＝沒有合照，其他照常。

const PHOTO_BUCKET = 'site-images';
/** test：活動開始前上傳的，資料庫只給管理員讀 */
export type TourPhoto = { day: string; stop: string; path: string; test: boolean };

/**
 * **刻意不走 /si/ 代理**：那支給一年的 CDN 快取，合照是人臉，有人要求撤下時要真的撤得掉。
 * 直接用 Supabase 的公開網址（快取一小時），它自帶 noindex，Google 圖片也不會收。
 */
export const tourPhotoUrl = (path: string): string =>
  path.startsWith('/') ? path : supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;

/** 讀失敗回 null（畫面保留原本的，不要因為一次斷線就把照片收掉） */
export async function getTourPhotos(): Promise<TourPhoto[] | null> {
  // 本機開發測畫面用：?photomock=[{"day":"2027-01-12","stop":"笨港口港口宮","path":"/memories/island-1.jpg","test":false}]
  if (import.meta.env.DEV) {
    const m = new URLSearchParams(window.location.search).get('photomock');
    if (m) { try { return JSON.parse(m) as TourPhoto[]; } catch { /* 格式錯就當沒有 */ } }
  }
  const { data, error } = await supabase.rpc('get_tour_photos');
  if (error || !Array.isArray(data)) return null;
  return data as TourPhoto[];
}

/** 一定重新編碼：手機原檔帶 GPS 拍攝地點，這裡的照片是公開的 */
const encodePhoto = async (file: File): Promise<Blob> => {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('這張照片的格式讀不了，請改用 JPG 或直接用手機拍照上傳');
  const r = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('照片轉檔失敗');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('照片轉檔失敗'))), 'image/jpeg', 0.82));
};

/** storage 被權限擋下時不會報錯、只回空陣列，所以兩種都要看 */
const removeFile = async (path: string): Promise<boolean> => {
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).remove([path]);
  return !error && !!data?.length;
};

/**
 * 上傳或更換：新圖先上去、紀錄換好，最後才刪舊圖；中途失敗舊的還在。
 * 寫紀錄報錯不代表沒寫進去（手機斷線時可能寫好了、只是回應沒收到），所以先重讀再決定刪哪一張；
 * 讀不到就兩張都不刪——多留一個檔案，好過地圖上破圖。
 */
export async function uploadTourPhoto(day: string, stop: string, file: File, oldPath?: string): Promise<void> {
  const blob = await encodePhoto(file);
  const path = `tour/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false });
  if (up.error) throw up.error;
  const { data, error } = await supabase.rpc('tour_photo_set', { p_day: day, p_stop: stop, p_path: path });
  let old = data as string | null;
  if (error) {
    const now = await getTourPhotos();
    if (!now?.some(p => p.path === path)) {
      if (now) await removeFile(path);
      throw error;
    }
    old = oldPath ?? null;
  }
  if (old && !(await removeFile(old))) throw new Error('新合照已換上，但舊照片的檔案沒有刪掉，請告訴網站管理人員');
}

/** 先刪檔案、再刪紀錄：有人要求撤照片時，檔案沒刪掉就要看得到失敗、可以再按一次 */
export async function deleteTourPhoto(p: TourPhoto): Promise<void> {
  if (!(await removeFile(p.path))) {
    // 上次刪到一半：檔案已經不在了就繼續刪紀錄
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).list('tour', { search: p.path.slice(5) });
    if (error || data.length) throw new Error('照片檔案沒有刪掉，請再按一次刪除');
  }
  const { error } = await supabase.rpc('tour_photo_delete', { p_day: p.day, p_stop: p.stop });
  if (error) throw error;
}

/** 只清活動開始前上傳的測試照，哪些是測試由資料庫判斷 */
export async function clearTestPhotos(): Promise<void> {
  const { data, error } = await supabase.rpc('tour_photos_clear_test');
  if (error) throw error;
  const left = [];
  for (const path of (data ?? []) as string[]) if (!(await removeFile(path))) left.push(path);
  if (left.length) throw new Error(`測試合照已從地圖拿掉，但有 ${left.length} 個照片檔案沒有刪掉，請告訴網站管理人員`);
}
