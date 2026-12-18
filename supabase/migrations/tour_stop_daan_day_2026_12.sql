-- 大安媽祖文化園區從 1/17 第 4 站改到 1/18 第 1 站（2026-12-19 廟方）。前置：tour_stop_daan_2026_12.sql 已執行。
-- 狀態：正式資料庫已執行（2026-12-19，自檢兩天站序與總站數 206 相符）。只動正式行程 1/17、1/18；試車三天本來就排在梧棲和山邊之間，不用改。已經改過會停止。
-- 還原：UPDATE 大安回 ('2027-01-17', 4)，再把 1/18 剩下兩站的 seq 各減 1（先 +1000 再 -1001）。
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.tour_gps_stops WHERE day = '2027-01-18' AND name = '大安媽祖文化園區') THEN
    RAISE EXCEPTION '已經改到 1/18 了，不用再跑';
  END IF;
  IF (SELECT string_agg(seq || name, ',' ORDER BY day, seq) FROM public.tour_gps_stops WHERE day IN ('2027-01-17', '2027-01-18'))
     IS DISTINCT FROM '1東女慈聖宮,2烏日聖母宮,3梧棲鴨母寮永天宮,4大安媽祖文化園區,1山邊媽祖宮,2白沙屯拱天宮' THEN
    RAISE EXCEPTION '1/17、1/18 的站點和預期不同，全部不改';
  END IF;
  -- 分兩步移，避免號碼暫時相同
  UPDATE public.tour_gps_stops SET seq = seq + 1000 WHERE day = '2027-01-18';
  UPDATE public.tour_gps_stops SET seq = seq - 999 WHERE day = '2027-01-18';
  UPDATE public.tour_gps_stops SET day = '2027-01-18', seq = 1 WHERE day = '2027-01-17' AND name = '大安媽祖文化園區';
END $$;
COMMIT;

-- 自檢：1/17 應為 東女、烏日、梧棲；1/18 應為 大安、山邊、白沙屯；總站數 206
SELECT string_agg(seq || ' ' || name, '、' ORDER BY seq) FILTER (WHERE day = '2027-01-17') AS "1/17",
  string_agg(seq || ' ' || name, '、' ORDER BY seq) FILTER (WHERE day = '2027-01-18') AS "1/18",
  count(*) AS "總站數"
FROM public.tour_gps_stops;
