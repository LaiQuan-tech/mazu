-- ═══════════════════════════════════════════════════════════════════
-- 2027 承心環島：活動中「抵達打卡」（2026-12-14 廟方：「打卡就好」，不做 GPS）
-- 狀態：正式資料庫已有（2026-12-14 盤點時發現已建立；欄位、RLS true／0 policy／0 表權限、5 支函式與 anon 權限核對與本檔一致）。不要重跑。
--
-- tour_checkins：後台每到一站按「抵達」的紀錄（站名＋時間）。**沒有任何 policy**、撤掉 anon／authenticated 的表權限。
--   寫入、撤銷、看紀錄、清空：只透過 SECURITY DEFINER 函式，一律 is_admin()。
--   對外只有 get_tour_live()：14 小時內最近一次打卡的站名與時間（站名本來就公開在行程表上，不含住宿）。
--   '__end__' ＝「今日行程結束」。
-- ═══════════════════════════════════════════════════════════════════
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'public.is_admin() 不存在，停止';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tour_checkins (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stop_name   text NOT NULL CHECK (char_length(stop_name) BETWEEN 1 AND 40),
  checked_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid DEFAULT auth.uid()
);
CREATE INDEX IF NOT EXISTS tour_checkins_at_idx ON public.tour_checkins (checked_at DESC);
ALTER TABLE public.tour_checkins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tour_checkins FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.tour_checkin(p_stop text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id bigint;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以打卡'; END IF;
  INSERT INTO public.tour_checkins (stop_name) VALUES (btrim(p_stop)) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.tour_checkin_undo(p_id bigint) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以撤銷'; END IF;
  DELETE FROM public.tour_checkins WHERE id = p_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.tour_admin_checkins() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以查看'; END IF;
  RETURN json_build_object(
    'total', (SELECT count(*) FROM public.tour_checkins),
    'recent', COALESCE((SELECT json_agg(c ORDER BY c.checked_at DESC) FROM
      (SELECT id, stop_name, checked_at FROM public.tour_checkins ORDER BY checked_at DESC LIMIT 30) c), '[]'::json));
END $$;

CREATE OR REPLACE FUNCTION public.tour_clear_all() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以清空'; END IF;
  DELETE FROM public.tour_checkins WHERE true;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- 對外：環島頁每分鐘讀一次
CREATE OR REPLACE FUNCTION public.get_tour_live() RETURNS json
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT json_build_object('checkin', (
    SELECT CASE WHEN c.stop_name = '__end__' THEN json_build_object('end', true, 'at', c.checked_at)
                ELSE json_build_object('stop', c.stop_name, 'at', c.checked_at) END
      FROM public.tour_checkins c
     WHERE c.checked_at >= now() - interval '14 hours'
     ORDER BY c.checked_at DESC LIMIT 1));
$$;

REVOKE EXECUTE ON FUNCTION public.tour_checkin(text), public.tour_checkin_undo(bigint),
  public.tour_admin_checkins(), public.tour_clear_all(), public.get_tour_live() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tour_checkin(text), public.tour_checkin_undo(bigint),
  public.tour_admin_checkins(), public.tour_clear_all() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_tour_live() TO anon, authenticated;

-- 自檢（應該看到：rls=true、policies=0、anon_auth_grants=0；5 支函式都是 security_definer=true，只有 get_tour_live 的 anon_can_run=true）
SELECT c.relname, c.relrowsecurity AS rls,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policies,
       (SELECT count(*) FROM information_schema.role_table_grants g
         WHERE g.table_schema = 'public' AND g.table_name = c.relname AND g.grantee IN ('anon', 'authenticated')) AS anon_auth_grants
  FROM pg_class c WHERE c.oid = 'public.tour_checkins'::regclass;
SELECT p.proname, p.prosecdef AS security_definer, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_run
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN
  ('tour_checkin', 'tour_checkin_undo', 'tour_admin_checkins', 'tour_clear_all', 'get_tour_live') ORDER BY 1;
COMMIT;
