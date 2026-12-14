/**
 * 2027 承心環島：活動中「抵達打卡」（2026-12-14 廟方：「打卡就好」，不做 GPS）。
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
  // 本機開發測畫面用：?livemock={"checkin":{"stop":"笨港港口宮","at":"2027-01-12T02:00:00Z"}}（正式站不理這個參數）
  if (import.meta.env.DEV) {
    const m = new URLSearchParams(window.location.search).get('livemock');
    if (m) { try { return JSON.parse(m) as TourLive; } catch { /* 格式錯就當沒有 */ } }
  }
  const { data, error } = await supabase.rpc('get_tour_live');
  if (error || !data) return null;
  return data as TourLive;
}

export type TourCheckins = { total: number; recent: { id: number; stop_name: string; checked_at: string }[] };

export async function getTourCheckins(): Promise<TourCheckins> {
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
