-- ═══════════════════════════════════════════════════════════════════
-- 2027 承心環島：每一站的合照（2026-12-16 廟方：「打卡後，我們可以上傳一張合照，在地圖上嗎」）
-- 狀態：使用者已於 2026-12-16 在正式資料庫執行，自檢結果與預期一致。可重跑（不會刪資料）。還原：tour_photos_2026_12_rollback.sql
--
-- tour_photos：某一天＋某一站＝一張合照（和聖壇 1/3、1/24 各一張，所以要連日期一起當鍵）。
--   **沒有任何 policy**、撤掉 anon／authenticated 的表權限；寫入只透過 is_admin() 的函式。
--   圖檔在既有的公開 bucket site-images 的 tour/ 底下（上傳、刪除本來就只給 is_admin()）。
-- get_tour_photos()：對外。**2027-01-03 以前上傳的算測試**，只有管理員讀得到，信眾拿不到。
-- ═══════════════════════════════════════════════════════════════════
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'public.is_admin() 不存在，停止';
  END IF;
  IF to_regclass('public.tour_checkins') IS NULL THEN
    RAISE EXCEPTION 'tour_checkins 不存在（要先有環島打卡），停止';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tour_photos (
  day         date NOT NULL CHECK (day BETWEEN DATE '2027-01-03' AND DATE '2027-01-24'),
  stop_name   text NOT NULL CHECK (char_length(stop_name) BETWEEN 1 AND 40),
  image_path  text NOT NULL CHECK (image_path ~ '^tour/[0-9a-f-]{36}\.jpg$'),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  uploaded_by uuid DEFAULT auth.uid(),
  PRIMARY KEY (day, stop_name)
);
ALTER TABLE public.tour_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tour_photos FROM PUBLIC, anon, authenticated;

-- 放上或更換。回傳被換掉的舊圖路徑（沒有就是 NULL），前端拿去刪舊檔
CREATE OR REPLACE FUNCTION public.tour_photo_set(p_day date, p_stop text, p_path text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_old text;
BEGIN
  IF public.is_admin() IS NOT TRUE THEN RAISE EXCEPTION '只有管理員可以上傳合照'; END IF;
  SELECT image_path INTO v_old FROM public.tour_photos WHERE day = p_day AND stop_name = btrim(p_stop) FOR UPDATE;
  INSERT INTO public.tour_photos (day, stop_name, image_path) VALUES (p_day, btrim(p_stop), p_path)
  ON CONFLICT (day, stop_name) DO UPDATE
    SET image_path = EXCLUDED.image_path, uploaded_at = now(), uploaded_by = auth.uid();
  RETURN NULLIF(v_old, p_path);
END $$;

-- 刪除。回傳圖檔路徑，前端拿去刪檔
CREATE OR REPLACE FUNCTION public.tour_photo_delete(p_day date, p_stop text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_old text;
BEGIN
  IF public.is_admin() IS NOT TRUE THEN RAISE EXCEPTION '只有管理員可以刪除合照'; END IF;
  DELETE FROM public.tour_photos WHERE day = p_day AND stop_name = btrim(p_stop) RETURNING image_path INTO v_old;
  RETURN v_old;
END $$;

-- 清掉測試合照（活動開始前上傳的）。由資料庫自己判斷，畫面上的清單再舊也不會誤刪正式合照。回傳要刪的圖檔路徑
CREATE OR REPLACE FUNCTION public.tour_photos_clear_test() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v json;
BEGIN
  IF public.is_admin() IS NOT TRUE THEN RAISE EXCEPTION '只有管理員可以清空測試合照'; END IF;
  WITH d AS (DELETE FROM public.tour_photos WHERE uploaded_at < timestamptz '2027-01-03 00:00:00+08' RETURNING image_path)
  SELECT COALESCE(json_agg(image_path), '[]'::json) INTO v FROM d;
  RETURN v;
END $$;

-- 對外：日期、站名、圖檔路徑。不回傳是誰上傳的
CREATE OR REPLACE FUNCTION public.get_tour_photos() RETURNS json
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(json_agg(json_build_object(
           'day', p.day, 'stop', p.stop_name, 'path', p.image_path,
           'test', p.uploaded_at < timestamptz '2027-01-03 00:00:00+08') ORDER BY p.day, p.uploaded_at), '[]'::json)
    FROM public.tour_photos p
   WHERE p.uploaded_at >= timestamptz '2027-01-03 00:00:00+08' OR public.is_admin();
$$;

REVOKE EXECUTE ON FUNCTION public.tour_photo_set(date, text, text), public.tour_photo_delete(date, text), public.tour_photos_clear_test(),
  public.get_tour_photos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tour_photo_set(date, text, text), public.tour_photo_delete(date, text), public.tour_photos_clear_test() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_tour_photos() TO anon, authenticated;
COMMIT;

-- 自檢：預期一列 rls=true、policies=0、table_grants=0、anon_set=false、anon_delete=false、anon_clear=false、anon_read=true、storage_admin_policies=3、photos=0
SELECT c.relrowsecurity AS rls,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = 'tour_photos') AS policies,
       (SELECT count(*) FROM information_schema.role_table_grants g WHERE g.table_schema = 'public'
          AND g.table_name = 'tour_photos' AND g.grantee IN ('anon', 'authenticated', 'PUBLIC')) AS table_grants,
       has_function_privilege('anon', 'public.tour_photo_set(date,text,text)', 'EXECUTE') AS anon_set,
       has_function_privilege('anon', 'public.tour_photo_delete(date,text)', 'EXECUTE') AS anon_delete,
       has_function_privilege('anon', 'public.tour_photos_clear_test()', 'EXECUTE') AS anon_clear,
       has_function_privilege('anon', 'public.get_tour_photos()', 'EXECUTE') AS anon_read,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
          AND p.policyname IN ('admin_insert_site_images', 'admin_update_site_images', 'admin_delete_site_images')) AS storage_admin_policies,
       (SELECT count(*) FROM public.tour_photos) AS photos
  FROM pg_class c WHERE c.oid = 'public.tour_photos'::regclass;
