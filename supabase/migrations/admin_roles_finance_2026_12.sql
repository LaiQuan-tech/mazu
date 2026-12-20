-- 財務與會計分開（2026-12-19 廟方：財務和會計是不同人）：財務組不再讀寫會計傳票、分錄、廠商。
-- 狀態：**2026-12-20 已執行**，結果 4、0。**要在新版前端上線、而且已經有人設成會計組之後才跑**，不然沒有人能記帳（管理組除外）。
-- 收支管理、收入、支出、科目表不受影響。先跑過 admin_roles_2026_12.sql。可重跑。
DO $mig$
DECLARE d text; old text := '(public.has_finance_access() OR public.has_backend_role(''{accounting}''))'; n int;
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF to_regprocedure('public.has_backend_role(text[])') IS NULL THEN RAISE EXCEPTION '請先執行 admin_roles_2026_12.sql'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_profiles WHERE role = 'accounting') THEN
    RAISE EXCEPTION '還沒有人是會計組，先到後台「會員資訊」設定再跑'; END IF;

  d := pg_get_functiondef('public.save_journal_entry(uuid,date,jsonb,text,boolean)'::regprocedure);
  IF position('has_backend_role(''{admin,accounting}'')' IN d) = 0 THEN
    n := (length(d) - length(replace(d, old, ''))) / length(old);
    IF n <> 1 THEN RAISE EXCEPTION 'save_journal_entry 的權限判斷對不上，停止'; END IF;
    EXECUTE replace(d, old, 'public.has_backend_role(''{admin,accounting}'')');
  END IF;

  DROP POLICY IF EXISTS finance_read_journal_entries ON public.journal_entries;
  DROP POLICY IF EXISTS finance_void_journal_entries ON public.journal_entries;
  DROP POLICY IF EXISTS finance_read_journal_lines ON public.journal_lines;
  DROP POLICY IF EXISTS finance_all_vendors ON public.vendors;
END $mig$;
NOTIFY pgrst, 'reload schema';

-- 預期：4、0
SELECT count(*) FILTER (WHERE policyname LIKE 'accounting_%') AS 會計規則, count(*) FILTER (WHERE policyname LIKE 'finance_%') AS 財務規則
  FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('journal_entries', 'journal_lines', 'vendors');
