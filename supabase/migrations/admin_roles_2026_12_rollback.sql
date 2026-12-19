-- 還原 admin_roles_2026_12.sql 與 admin_roles_finance_2026_12.sql（平常不要跑）。
-- 會失去：會計／活動／小編三組、後台設定權限的功能；財務組重新看得到會計傳票。異動紀錄 admin_role_log 保留。
-- **有人還在新三組時不給跑**：還原後 is_admin() 不分角色，他們會變成看得到全部報名。先把人移掉或改組。
DO $rb$
DECLARE p record; d text; r record;
BEGIN
  SET LOCAL lock_timeout = '5s';
  LOCK TABLE public.admin_profiles IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.admin_profiles WHERE role NOT IN ('admin','staff','finance')) THEN
    RAISE EXCEPTION '還有人在會計、活動或小編組，先改組或移除再還原'; END IF;

  -- 先讓財務組的規則回來，再拆會計組的
  DROP POLICY IF EXISTS finance_all_vendors ON public.vendors;
  CREATE POLICY finance_all_vendors ON public.vendors FOR ALL TO authenticated
    USING ((SELECT public.has_finance_access())) WITH CHECK ((SELECT public.has_finance_access()));
  DROP POLICY IF EXISTS finance_read_journal_entries ON public.journal_entries;
  CREATE POLICY finance_read_journal_entries ON public.journal_entries FOR SELECT TO authenticated
    USING ((SELECT public.has_finance_access()));
  DROP POLICY IF EXISTS finance_void_journal_entries ON public.journal_entries;
  CREATE POLICY finance_void_journal_entries ON public.journal_entries FOR UPDATE TO authenticated
    USING (status = 'active' AND (SELECT public.has_finance_access())) WITH CHECK ((SELECT public.has_finance_access()));
  DROP POLICY IF EXISTS finance_read_journal_lines ON public.journal_lines;
  CREATE POLICY finance_read_journal_lines ON public.journal_lines FOR SELECT TO authenticated
    USING ((SELECT public.has_finance_access()));

  FOR r IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE policyname ~ '^(event|editor|accounting)_' LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;

  FOR p IN SELECT * FROM (VALUES
      ('public.tour_checkin(text)'), ('public.tour_checkin_undo(bigint)'), ('public.tour_admin_checkins()'),
      ('public.tour_photo_set(date,text,text)'), ('public.tour_photo_delete(date,text)'), ('public.get_tour_photos()'), ('public.guard_volunteer_signup()'),
      ('public.save_journal_entry(uuid,date,jsonb,text,boolean)')) v(fn) LOOP
    d := pg_get_functiondef(p.fn::regprocedure);
    d := replace(d, '(public.is_admin() OR public.has_backend_role(''{event}''))', 'public.is_admin()');
    d := replace(d, '(public.has_finance_access() OR public.has_backend_role(''{accounting}''))', 'public.has_finance_access()');
    d := replace(d, 'public.has_backend_role(''{admin,accounting}'')', 'public.has_finance_access()');
    IF position('has_backend_role' IN d) > 0 THEN RAISE EXCEPTION '% 還原不乾淨，停止', p.fn; END IF;
    EXECUTE d;
  END LOOP;

  DROP FUNCTION IF EXISTS public.accounting_income();
  DROP FUNCTION IF EXISTS public.set_admin_role(uuid, text);
  DROP FUNCTION IF EXISTS public.list_admin_roles();
  DROP TRIGGER IF EXISTS log_admin_role ON public.admin_profiles;
  DROP FUNCTION IF EXISTS public.log_admin_role();
  DROP FUNCTION IF EXISTS public.has_backend_role(text[]);
  ALTER TABLE public.admin_profiles DROP CONSTRAINT IF EXISTS admin_profiles_role_check;
  ALTER TABLE public.admin_profiles ADD CONSTRAINT admin_profiles_role_check CHECK (role IN ('admin','staff','finance'));
  EXECUTE replace(pg_get_functiondef('public.is_admin()'::regprocedure), ' AND role IN (''admin'', ''staff'', ''finance'')', '');
END $rb$;
NOTIFY pgrst, 'reload schema';
-- 預期：0、false
SELECT (SELECT count(*) FROM pg_policies WHERE policyname ~ '^(event|editor|accounting)_') AS 新規則,
  (SELECT prosrc LIKE '%role IN%' FROM pg_proc WHERE oid = 'public.is_admin()'::regprocedure) AS 判斷已收緊;
