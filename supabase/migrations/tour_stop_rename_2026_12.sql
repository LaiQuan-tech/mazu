-- 環島 1/12 站名更正：笨港港口宮 → 笨港口港口宮（2026-12-18 廟方）
-- 狀態：正式資料庫已執行（2026-12-18，自檢 1／3／0／202，相符）。只改站名，座標、順序、日期不動；重跑不會出錯（第二次改 0 筆）。
-- 站名要和 content/island-tour.json 完全相同，GPS、打卡、合照都靠站名對應。
-- 還原：把下面兩個名字對調再跑。
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE n_new integer;
BEGIN
  UPDATE public.tour_gps_stops SET name      = '笨港口港口宮' WHERE name      = '笨港港口宮';
  UPDATE public.tour_checkins  SET stop_name = '笨港口港口宮' WHERE stop_name = '笨港港口宮';
  UPDATE public.tour_photos    SET stop_name = '笨港口港口宮' WHERE stop_name = '笨港港口宮';
  SELECT count(*) INTO n_new FROM public.tour_gps_stops WHERE name = '笨港口港口宮' AND day = '2027-01-12' AND seq = 2;
  IF n_new <> 1 THEN RAISE EXCEPTION '1/12 第 2 站不是預期的資料，全部不改'; END IF;
END $$;
COMMIT;

-- 自檢：應該是 正式行程 1、試車 3、舊名剩下 0、總站數 202（試車資料清掉之後是 1、0、0、51）
SELECT count(*) FILTER (WHERE name = '笨港口港口宮' AND day = '2027-01-12') AS "正式行程",
  count(*) FILTER (WHERE name = '笨港口港口宮' AND day BETWEEN '2026-12-21' AND '2026-12-23') AS "試車",
  count(*) FILTER (WHERE name = '笨港港口宮')
    + (SELECT count(*) FROM public.tour_checkins WHERE stop_name = '笨港港口宮')
    + (SELECT count(*) FROM public.tour_photos WHERE stop_name = '笨港港口宮') AS "舊名剩下",
  count(*) AS "總站數"
FROM public.tour_gps_stops;
