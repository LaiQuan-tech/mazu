-- 2026-12-24 試車結束：刪掉 12/21–12/23 試車用的停靠站，正式行程（2027-01-03 起）一站都不動。
-- 已執行 2026-12-24（廟方貼回：試車 0、正式 52、總數 52、第一站 2027-01-03 台北和聖壇、最後一站 2027-01-24 台北和聖壇）。
-- 執行前盤點（2026-12-24 廟方貼回）：試車 154、正式 52、其他日期 0、總數 206、位置點 0、打卡 0、合照 0。
-- 位置點、打卡、合照已是 0（後台清空按鈕處理，合照的雲端檔案也要靠按鈕刪，不用 SQL）。
-- 還原：tour_gps_trial_cleanup_2026_12_rollback.sql 的說明（試車停靠站可由 tour_gps_trial_2026_12.sql 的資料重建，只有要再試車才需要）。
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE n_trial int; n_real int; n_other int; n_del int;
BEGIN
  SELECT count(*) FILTER (WHERE day BETWEEN '2026-12-21' AND '2026-12-23'),
         count(*) FILTER (WHERE day >= '2027-01-03'),
         count(*) FILTER (WHERE day < '2027-01-03' AND day NOT BETWEEN '2026-12-21' AND '2026-12-23')
    INTO n_trial, n_real, n_other FROM public.tour_gps_stops;
  IF n_trial = 0 THEN RAISE EXCEPTION '試車停靠站已經是 0，看起來跑過了，停止'; END IF;
  IF n_trial <> 154 THEN RAISE EXCEPTION '試車停靠站是 %（預期 154），停止', n_trial; END IF;
  IF n_real <> 52 THEN RAISE EXCEPTION '正式停靠站是 %（預期 52），停止', n_real; END IF;
  IF n_other <> 0 THEN RAISE EXCEPTION '有 % 站在其他日期，停止', n_other; END IF;

  DELETE FROM public.tour_gps_stops WHERE day BETWEEN '2026-12-21' AND '2026-12-23';
  GET DIAGNOSTICS n_del = ROW_COUNT;
  IF n_del <> 154 THEN RAISE EXCEPTION '刪了 % 站（預期 154），整批不動', n_del; END IF;
  IF (SELECT count(*) FROM public.tour_gps_stops) <> 52 THEN RAISE EXCEPTION '剩下不是 52 站，整批不動'; END IF;
END $$;
COMMIT;

-- 檢查：預期 試車停靠站 0、正式停靠站 52、停靠站總數 52、第一站 2027-01-03 台北和聖壇、最後一站 2027-01-24 台北和聖壇
SELECT
  (SELECT count(*) FROM public.tour_gps_stops WHERE day BETWEEN '2026-12-21' AND '2026-12-23') AS 試車停靠站,
  (SELECT count(*) FROM public.tour_gps_stops WHERE day >= '2027-01-03') AS 正式停靠站,
  (SELECT count(*) FROM public.tour_gps_stops) AS 停靠站總數,
  (SELECT day || ' ' || name FROM public.tour_gps_stops ORDER BY day, seq LIMIT 1) AS 第一站,
  (SELECT day || ' ' || name FROM public.tour_gps_stops ORDER BY day DESC, seq DESC LIMIT 1) AS 最後一站;
