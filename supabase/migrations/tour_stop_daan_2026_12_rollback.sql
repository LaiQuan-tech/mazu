-- 還原 tour_stop_daan_2026_12.sql：拿掉大安媽祖文化園區，後面的站順序往前補。只有要還原才跑；試車當天不要跑。
-- 那一站已有的打卡、合照不會刪，但網頁上不會再顯示。
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  CREATE TEMP TABLE daan ON COMMIT DROP AS SELECT day, seq FROM public.tour_gps_stops WHERE name = '大安媽祖文化園區';
  IF NOT EXISTS (SELECT 1 FROM daan) THEN RAISE EXCEPTION '沒有這一站，不用還原'; END IF;
  DELETE FROM public.tour_gps_stops WHERE name = '大安媽祖文化園區';
  UPDATE public.tour_gps_stops s SET seq = s.seq + 1000 FROM daan d WHERE s.day = d.day AND s.seq > d.seq;
  UPDATE public.tour_gps_stops SET seq = seq - 1001 WHERE seq > 1000;
END $$;
COMMIT;
SELECT count(*) AS "總站數" FROM public.tour_gps_stops;
