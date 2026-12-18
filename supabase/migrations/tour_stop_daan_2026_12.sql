-- 環島 1/17 新增一站：大安媽祖文化園區（梧棲鴨母寮永天宮之後、1/18 山邊媽祖宮之前；2026-12-19 廟方）
-- 狀態：正式資料庫已執行（2026-12-19，自檢 52／52／51／51／206／4，相符）。試車後清除 12/21–12/23 應刪 154 筆、剩 52 筆。正式行程加 1 筆（1/17 第 4 站）；試車三天各加 1 筆，後面的站順序往後移一號。已經加過會停止、不會重複加。
-- 站名要和 content/island-tour.json 完全相同。座標取自 Google 地圖「大安媽祖文化園區」，園區大、停車場遠，半徑 500 公尺。
-- 還原：tour_stop_daan_2026_12_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE n integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public.tour_gps_stops WHERE name = '大安媽祖文化園區') THEN
    RAISE EXCEPTION '大安媽祖文化園區已經加過了，不用再跑';
  END IF;
  SELECT count(*) INTO n FROM public.tour_gps_stops WHERE name = '梧棲鴨母寮永天宮'
    AND ((day = '2027-01-17' AND seq = 3) OR day BETWEEN '2026-12-21' AND '2026-12-23');
  IF n <> 4 OR (SELECT count(*) FROM public.tour_gps_stops) <> 202
     OR EXISTS (SELECT 1 FROM public.tour_gps_stops WHERE day = '2027-01-17' AND seq > 3) THEN
    RAISE EXCEPTION '站點資料和預期不同，全部不改';
  END IF;
  IF EXISTS (SELECT 1 FROM public.tour_gps_points WHERE day BETWEEN '2026-12-21' AND '2026-12-23') THEN
    RAISE EXCEPTION '試車已經開始記錄位置，中途改順序會算錯，全部不改';
  END IF;

  CREATE TEMP TABLE daan ON COMMIT DROP AS
    SELECT day, seq + 1 AS seq FROM public.tour_gps_stops WHERE name = '梧棲鴨母寮永天宮';
  -- 分兩步移，避免和下一站的號碼暫時相同
  UPDATE public.tour_gps_stops s SET seq = s.seq + 1000 FROM daan d WHERE s.day = d.day AND s.seq >= d.seq;
  UPDATE public.tour_gps_stops SET seq = seq - 999 WHERE seq > 1000;
  INSERT INTO public.tour_gps_stops (day, seq, name, lat, lon, radius_m)
    SELECT day, seq, '大安媽祖文化園區', 24.381672, 120.587021, 500 FROM daan;
END $$;
COMMIT;

-- 自檢：應該是 52、52、51、51、206、4
SELECT count(*) FILTER (WHERE day >= '2027-01-01') AS "正式行程",
  count(*) FILTER (WHERE day = '2026-12-21') AS "12/21", count(*) FILTER (WHERE day = '2026-12-22') AS "12/22",
  count(*) FILTER (WHERE day = '2026-12-23') AS "12/23", count(*) AS "總站數",
  (SELECT count(*) FROM public.tour_gps_stops a
     JOIN public.tour_gps_stops p ON p.day = a.day AND p.seq = a.seq - 1 AND p.name = '梧棲鴨母寮永天宮'
     LEFT JOIN public.tour_gps_stops x ON x.day = a.day AND x.seq = a.seq + 1
    WHERE a.name = '大安媽祖文化園區' AND (x.name = '山邊媽祖宮' OR (x.name IS NULL AND a.day = '2027-01-17'))) AS "前後站正確"
FROM public.tour_gps_stops;
