-- 還原 tour_live_2026_12.sql：刪掉環島打卡的 5 支函式與 tour_checkins 表。
-- 會失去：所有環島打卡紀錄（活動結束後本來也可以清掉）；環島頁會回到只照行程表走（前端讀不到會當成沒有打卡，不會壞）。
-- 只有使用者明確要還原才跑。
BEGIN;
DROP FUNCTION IF EXISTS public.get_tour_live();
DROP FUNCTION IF EXISTS public.tour_clear_all();
DROP FUNCTION IF EXISTS public.tour_admin_checkins();
DROP FUNCTION IF EXISTS public.tour_checkin_undo(bigint);
DROP FUNCTION IF EXISTS public.tour_checkin(text);
DROP TABLE IF EXISTS public.tour_checkins;
SELECT to_regclass('public.tour_checkins') AS 應為空;
COMMIT;
