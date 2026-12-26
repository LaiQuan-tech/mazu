-- 2026-12-26 幹部行程頁 /crew：行程放資料庫，輸入密碼才回傳（廟方選「放資料庫，輸入密碼才給」）。
-- 已執行 2026-12-26（廟方貼回：rls true、policies 0、table_grants 0、anon_read_fn true、rows 0）。
-- 行程有信徒家、民宿、幹部住處，而 repo 與前端程式都是公開的，所以：
--   · 行程內容與密碼都不放 repo，資料那段 SQL 只貼在對話裡給廟方執行；
--   · 表本身誰都讀不到（RLS 開、沒有 policy、撤掉所有權限），只能透過 get_crew_schedule 帶對密碼拿；
--   · 密碼只存雜湊。四位數密碼擋不住有心人，只防路人。
--     猜錯不 sleep：公開 RPC 裡 sleep 會佔住連線，幾十個並發就拖垮整站 API（獨立驗收指出），而且照樣擋不住並發亂猜。
-- 新增一張表與一支函式，不動既有資料；可重跑。還原見 crew_schedule_2026_12_rollback.sql。
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.crew_schedules (
  key        text PRIMARY KEY,
  code_hash  text NOT NULL,          -- encode(sha256('crew:' || key || ':' || 密碼), 'hex')
  body       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.crew_schedules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crew_schedules FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_crew_schedule(p_key text, p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER VOLATILE SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  IF p_key IS NULL OR p_code IS NULL OR length(p_key) > 40 OR length(p_code) > 40 THEN
    RETURN NULL;
  END IF;
  SELECT s.body INTO v FROM public.crew_schedules s
   WHERE s.key = p_key AND s.code_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('crew:' || p_key || ':' || p_code, 'UTF8')), 'hex');
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.get_crew_schedule(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_crew_schedule(text, text) TO anon, authenticated;
COMMIT;

-- 檢查：預期 rls=true、policies=0、table_grants=0、anon_read_fn=true、rows=0（資料下一段才放）
SELECT c.relrowsecurity AS rls,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = 'crew_schedules') AS policies,
       (SELECT count(*) FROM information_schema.role_table_grants g WHERE g.table_schema = 'public'
          AND g.table_name = 'crew_schedules' AND g.grantee IN ('anon', 'authenticated', 'PUBLIC')) AS table_grants,
       has_function_privilege('anon', 'public.get_crew_schedule(text,text)', 'EXECUTE') AS anon_read_fn,
       (SELECT count(*) FROM public.crew_schedules) AS rows
  FROM pg_class c WHERE c.oid = 'public.crew_schedules'::regclass;
