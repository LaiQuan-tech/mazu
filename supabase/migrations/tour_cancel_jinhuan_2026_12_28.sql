-- 2026-12-28 廟方：原訂 1/24 去台北金環太子宮，改成不去（網站 content/island-tour.json 同日已改）。
-- ① GPS 站表：刪掉 1/24 金環，和聖壇從第 2 站改成第 1 站（seq 要連續，tour_gps_push 用 seq 判斷到第幾站）
-- ② 公告裡的「47 間宮廟」改成 46 間
-- 狀態：正式資料庫已執行（2026-12-28，自檢 1/24 站＝「1 台北和聖壇」、47 間公告 0）
-- ③ 幹部行程（crew_schedules）1/24 的「台北金環太子宮（待定）」同日另外刪掉（已執行，1/24 剩 08:00 社寮天后宮出發、14:45 抵達和聖壇）；
--    1/21「元亨寺臺北講堂（金環法會）」是另一個行程，保留
BEGIN;
SET LOCAL lock_timeout = '5s';
DELETE FROM public.tour_gps_stops WHERE day = '2027-01-24' AND seq = 1 AND name = '台北金環太子宮';
UPDATE public.tour_gps_stops SET seq = 1 WHERE day = '2027-01-24' AND seq = 2 AND name = '台北和聖壇';
UPDATE public.bulletins SET content = replace(content, '47 間宮廟', '46 間宮廟'), updated_at = now()
  WHERE content LIKE '%47 間宮廟%';
COMMIT;
-- 自檢：應該只剩一列「1 | 台北和聖壇」，公告剩 0 則寫 47 間，幹部行程裡提到金環的天數
SELECT (SELECT string_agg(seq || ' ' || name, '、' ORDER BY seq) FROM public.tour_gps_stops WHERE day = '2027-01-24') AS "1/24 站",
       (SELECT count(*) FROM public.bulletins WHERE content LIKE '%47 間宮廟%') AS "還寫47間的公告",
       (SELECT count(*) FROM public.crew_schedules WHERE body::text LIKE '%金環%') AS "幹部行程提到金環";
