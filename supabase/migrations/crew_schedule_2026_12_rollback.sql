-- 還原 crew_schedule_2026_12.sql：刪掉幹部行程表與查詢函式，/crew 頁會顯示讀不到。行程資料一起消失（要用再貼一次資料 SQL）。
BEGIN;
DROP FUNCTION IF EXISTS public.get_crew_schedule(text, text);
DROP TABLE IF EXISTS public.crew_schedules;
COMMIT;
SELECT to_regclass('public.crew_schedules') IS NULL AS 表已刪, to_regprocedure('public.get_crew_schedule(text,text)') IS NULL AS 函式已刪;
