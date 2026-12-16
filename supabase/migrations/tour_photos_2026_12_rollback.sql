-- 還原 tour_photos_2026_12.sql。**會失去全部合照紀錄**（圖檔還在 site-images 的 tour/ 底下，要另外刪）。
-- 有合照時會停下來；確定要丟掉，先自己清空 tour_photos 再跑。環島打卡不受影響。
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.tour_photos) > 0 THEN RAISE EXCEPTION 'tour_photos 還有合照，停止'; END IF;
END $$;
DROP FUNCTION IF EXISTS public.get_tour_photos();
DROP FUNCTION IF EXISTS public.tour_photos_clear_test();
DROP FUNCTION IF EXISTS public.tour_photo_delete(date, text);
DROP FUNCTION IF EXISTS public.tour_photo_set(date, text, text);
DROP TABLE public.tour_photos;
COMMIT;
SELECT to_regclass('public.tour_photos') IS NULL AS removed;
