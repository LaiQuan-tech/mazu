-- 保母車 GPS 試車（2026-12-21～12-23，三天跑完所有宮廟、每天到哪不確定）
-- 狀態：已執行 2026-12-17（自檢試車三天 51／50／50、1/3–1/24 為 51）。當時另有來源不明的 12/24–1/2 每天 51 站共 510 筆，同日已清除（清後總數 202）。試車後仍要清除 12/21–12/23。前置：tour_gps_2026_12.sql、tour_gps_fix_2026_12.sql 已執行。只加試車三天的列，不動 2027 正式行程。可重跑。
-- 每天都放全部的站、順序同正式行程，車到哪站就從哪站接著算。第 2、3 天不放第 1 站（和聖壇），還沒到當天第一間廟以前就不顯示。
-- 試完清除：DELETE FROM public.tour_gps_stops WHERE day BETWEEN '2026-12-21' AND '2026-12-23';
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.tour_gps_stops WHERE day BETWEEN '2027-01-03' AND '2027-01-24') <> 51 THEN
    RAISE EXCEPTION '正式行程不是 51 站，停止';
  END IF;
END $$;
DELETE FROM public.tour_gps_stops WHERE day BETWEEN '2026-12-21' AND '2026-12-23';
INSERT INTO public.tour_gps_stops (day, seq, name, lat, lon, radius_m)
SELECT d.day, s.n, s.name, s.lat, s.lon, s.radius_m
FROM (VALUES ('2026-12-21'::date), ('2026-12-22'::date), ('2026-12-23'::date)) AS d(day)
CROSS JOIN (SELECT row_number() OVER (ORDER BY day, seq)::integer AS n, name, lat, lon, radius_m
            FROM public.tour_gps_stops WHERE day BETWEEN '2027-01-03' AND '2027-01-24') AS s
WHERE d.day = '2026-12-21' OR s.n > 1;
COMMIT;

-- 自檢：應該是 51、50、50、51
SELECT count(*) FILTER (WHERE day = '2026-12-21') AS "12/21", count(*) FILTER (WHERE day = '2026-12-22') AS "12/22",
  count(*) FILTER (WHERE day = '2026-12-23') AS "12/23", count(*) FILTER (WHERE day >= '2027-01-01') AS "正式行程"
FROM public.tour_gps_stops;
