-- 後台權限六組（2026-12-19 廟方：管理組、會計、財務、行政，另加活動組與小編組）
-- 狀態：**2026-12-19 已執行**，結果 28、8、3、false、false、true。順序：這一段 → 部署前端與 API → admin_roles_finance_2026_12.sql（收回財務組的傳票與報表）
-- **新版上線前不要把任何人設成新三組**（Dashboard 也不行）：舊版的寄信與群發 API 只看在不在名單，不看組別。
--
-- 做法：is_admin() 原本只看「在不在 admin_profiles」，改成限 admin／staff／finance，
-- 所以新三組（accounting／event／editor）預設什麼都看不到，下面再逐項開放。原有三組的權限不變。
-- 函式不整支重建：拿正式站現在的定義，只換掉權限那一句，次數對不上就整批停止。可重跑。
DO $mig$
DECLARE
  p record; d text; n int; t text;
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF EXISTS (SELECT 1 FROM public.admin_profiles WHERE role NOT IN ('admin','staff','finance','accounting','event','editor')) THEN
    RAISE EXCEPTION '有不認識的角色，停止'; END IF;

  -- 1. 先收緊 is_admin()，再放寬可以填的角色（同一個交易，順序只是保險）
  SELECT pg_get_functiondef('public.is_admin()'::regprocedure) INTO d;
  IF position('role IN (''admin'', ''staff'', ''finance'')' IN d) = 0 THEN
    IF (SELECT regexp_replace(prosrc, '\s+', '', 'g') FROM pg_proc WHERE oid = 'public.is_admin()'::regprocedure)
       IS DISTINCT FROM 'SELECTEXISTS(SELECT1FROMpublic.admin_profilesWHEREuser_id=auth.uid());' THEN RAISE EXCEPTION 'is_admin() 的內容跟盤點時不同，停止'; END IF;
    EXECUTE replace(d, 'user_id = auth.uid()', 'user_id = auth.uid() AND role IN (''admin'', ''staff'', ''finance'')');
  END IF;
  ALTER TABLE public.admin_profiles DROP CONSTRAINT IF EXISTS admin_profiles_role_check;
  ALTER TABLE public.admin_profiles ADD CONSTRAINT admin_profiles_role_check
    CHECK (role IN ('admin','staff','finance','accounting','event','editor'));
  -- 這張表只能透過下面的函式改
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.admin_profiles FROM PUBLIC, anon, authenticated;

  -- 2. 目前登入的人是不是這幾組之一
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.has_backend_role(p_roles text[]) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
    SELECT EXISTS (SELECT 1 FROM public.admin_profiles WHERE user_id = auth.uid() AND role = ANY (p_roles));
  $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.has_backend_role(text[]) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.has_backend_role(text[]) TO authenticated, service_role;

  -- 3. 異動紀錄。用觸發器，在 Dashboard 直接改也會留下
  CREATE TABLE IF NOT EXISTS public.admin_role_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    changed_by uuid, target uuid NOT NULL, old_role text, new_role text
  );
  ALTER TABLE public.admin_role_log ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.admin_role_log FROM PUBLIC, anon, authenticated;
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.log_admin_role() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF TG_OP = 'UPDATE' AND NEW.role = OLD.role AND NEW.user_id = OLD.user_id THEN RETURN NULL; END IF;
    INSERT INTO public.admin_role_log (changed_by, target, old_role, new_role) VALUES (auth.uid(),
      CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END,
      CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.role END,
      CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW.role END);
    RETURN NULL;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.log_admin_role() FROM PUBLIC, anon, authenticated;
  DROP TRIGGER IF EXISTS log_admin_role ON public.admin_profiles;
  CREATE TRIGGER log_admin_role AFTER INSERT OR UPDATE OR DELETE ON public.admin_profiles
    FOR EACH ROW EXECUTE FUNCTION public.log_admin_role();

  -- 4. 設定權限：只有管理組，而且不能改自己（所以永遠至少剩一位管理員）
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.list_admin_roles() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF public.has_backend_role('{admin}') IS NOT TRUE THEN RAISE EXCEPTION '只有管理組可以查看權限' USING ERRCODE = '42501'; END IF;
    RETURN jsonb_build_object(
      'me', auth.uid(),
      'people', (SELECT coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'role', a.role) ORDER BY a.created_at), '[]') FROM public.admin_profiles a),
      'log', (SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id DESC), '[]') FROM (SELECT * FROM public.admin_role_log ORDER BY id DESC LIMIT 30) l));
  END $fn$ $f$;
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.set_admin_role(p_user uuid, p_role text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF public.has_backend_role('{admin}') IS NOT TRUE THEN RAISE EXCEPTION '只有管理組可以設定權限' USING ERRCODE = '42501'; END IF;
    -- 兩位管理員同時把對方移除時要排隊；排到之後再確認一次自己還是管理員
    LOCK TABLE public.admin_profiles IN SHARE ROW EXCLUSIVE MODE;
    IF NOT EXISTS (SELECT 1 FROM public.admin_profiles WHERE user_id = auth.uid() AND role = 'admin') THEN
      RAISE EXCEPTION '只有管理組可以設定權限' USING ERRCODE = '42501'; END IF;
    IF p_user IS NULL OR p_user = auth.uid() THEN RAISE EXCEPTION '不能改自己的權限，請由另一位管理組的人來改'; END IF;
    IF p_role IS NULL THEN DELETE FROM public.admin_profiles WHERE user_id = p_user; RETURN; END IF;
    IF p_role NOT IN ('admin','staff','finance','accounting','event','editor') THEN RAISE EXCEPTION '沒有這個組別'; END IF;
    IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user) THEN RAISE EXCEPTION '找不到這個會員帳號'; END IF;
    INSERT INTO public.admin_profiles (user_id, role) VALUES (p_user, p_role)
      ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
  END $fn$ $f$;

  -- 5. 會計組看的收入：只有記帳要的欄位，**沒有電話、地址、生日、備註**。
  --    phone 換成流水號，只夠前端認出「同一支電話一起送出的」（感謝狀合開規則）
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.accounting_income() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF public.has_backend_role('{admin,accounting}') IS NOT TRUE THEN RAISE EXCEPTION '沒有會計權限' USING ERRCODE = '42501'; END IF;
    RETURN jsonb_build_object(
      'lamps', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]') FROM (
        SELECT r.id, r.service_id, r.name, r.status, r.contact_label, r.thanks_letter, r.created_at,
          CASE WHEN r.phone <> '' THEN 'p' || dense_rank() OVER (ORDER BY r.phone) ELSE '' END AS phone
        FROM public.lamp_registrations r) x),
      'blessings', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]') FROM (
        SELECT r.id, r.event_id, r.name, r.status, r.contact_label, r.thanks_letter, r.created_at, r.package_fee, r.total_amount,
          CASE WHEN r.entries IS NULL THEN NULL ELSE '{}'::jsonb END AS entries,
          CASE WHEN jsonb_typeof(r.selected_addons) = 'array' THEN (SELECT jsonb_agg(jsonb_build_object('fee', a->'fee')) FROM jsonb_array_elements(r.selected_addons) a) END AS selected_addons,
          CASE WHEN jsonb_typeof(r.claimed_offerings) = 'array' THEN (SELECT jsonb_agg(jsonb_build_object('fee', o->'fee')) FROM jsonb_array_elements(r.claimed_offerings) o) END AS claimed_offerings,
          CASE WHEN r.phone <> '' THEN 'p' || dense_rank() OVER (ORDER BY r.phone) ELSE '' END AS phone
        FROM public.blessing_registrations r) x),
      'donations', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]') FROM (
        SELECT r.id, r.name, r.amount, r.type, r.status, r.contact_label, r.thanks_letter, r.created_at,
          CASE WHEN r.phone <> '' THEN 'p' || dense_rank() OVER (ORDER BY r.phone) ELSE '' END AS phone
        FROM public.donations r) x));
  END $fn$ $f$;

  REVOKE EXECUTE ON FUNCTION public.list_admin_roles(), public.set_admin_role(uuid, text), public.accounting_income() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.list_admin_roles(), public.set_admin_role(uuid, text), public.accounting_income() TO authenticated;

  -- 6. 只換權限那一句的函式：打卡、合照給活動組；存傳票給會計組
  FOR p IN SELECT * FROM (VALUES
      ('public.tour_checkin(text)', 'public.is_admin()', 'event'),
      ('public.tour_checkin_undo(bigint)', 'public.is_admin()', 'event'),
      ('public.tour_admin_checkins()', 'public.is_admin()', 'event'),
      ('public.tour_photo_set(date,text,text)', 'public.is_admin()', 'event'),
      ('public.tour_photo_delete(date,text)', 'public.is_admin()', 'event'),
      ('public.get_tour_photos()', 'public.is_admin()', 'event'),
      ('public.guard_volunteer_signup()', 'public.is_admin()', 'event'),  -- 代為報名不受名額與截止日限制
      ('public.save_journal_entry(uuid,date,jsonb,text,boolean)', 'public.has_finance_access()', 'accounting')
    ) v(fn, gate, who) LOOP
    d := pg_get_functiondef(p.fn::regprocedure);
    CONTINUE WHEN position('public.has_backend_role(' IN d) > 0;
    n := (length(d) - length(replace(d, p.gate, ''))) / length(p.gate);
    IF n <> 1 THEN RAISE EXCEPTION '% 的權限判斷有 % 處（應為 1），停止', p.fn, n; END IF;
    EXECUTE replace(d, p.gate, format('(%s OR public.has_backend_role(''{%s}''))', p.gate, p.who));
  END LOOP;

  -- 7. 活動組：志工、沐浴車；環島合照只能動 tour/ 底下
  FOREACH t IN ARRAY ARRAY['volunteer_sessions','volunteer_signups','shower_trucks','shower_checkins','shower_checkin_password'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS event_all_%s ON public.%I', t, t);
    EXECUTE format('CREATE POLICY event_all_%s ON public.%I FOR ALL TO authenticated USING ((SELECT public.has_backend_role(''{event}''))) WITH CHECK ((SELECT public.has_backend_role(''{event}'')))', t, t);
  END LOOP;
  DROP POLICY IF EXISTS event_insert_tour_photos ON storage.objects;
  CREATE POLICY event_insert_tour_photos ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'site-images' AND name LIKE 'tour/%' AND (SELECT public.has_backend_role('{event}')));
  DROP POLICY IF EXISTS event_delete_tour_photos ON storage.objects;
  CREATE POLICY event_delete_tour_photos ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'site-images' AND name LIKE 'tour/%' AND (SELECT public.has_backend_role('{event}')));

  -- 8. 小編組：公告、神明、常見問題、照片、首頁影片。全部是本來就公開的內容
  FOREACH t IN ARRAY ARRAY['bulletins','deities','deity_halls','faq_items','photo_memories','hero_slides','site_images'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS editor_all_%s ON public.%I', t, t);
    EXECUTE format('CREATE POLICY editor_all_%s ON public.%I FOR ALL TO authenticated USING ((SELECT public.has_backend_role(''{editor}''))) WITH CHECK ((SELECT public.has_backend_role(''{editor}'')))', t, t);
  END LOOP;
  DROP POLICY IF EXISTS editor_insert_home_video ON public.site_settings;
  CREATE POLICY editor_insert_home_video ON public.site_settings FOR INSERT TO authenticated
    WITH CHECK (key IN ('home_video_id','home_video_heading','home_video_title','home_video_author','home_video_cover') AND (SELECT public.has_backend_role('{editor}')));
  DROP POLICY IF EXISTS editor_update_home_video ON public.site_settings;
  CREATE POLICY editor_update_home_video ON public.site_settings FOR UPDATE TO authenticated
    USING (key IN ('home_video_id','home_video_heading','home_video_title','home_video_author','home_video_cover') AND (SELECT public.has_backend_role('{editor}')))
    WITH CHECK (key IN ('home_video_id','home_video_heading','home_video_title','home_video_author','home_video_cover') AND (SELECT public.has_backend_role('{editor}')));
  DROP POLICY IF EXISTS editor_insert_site_images ON storage.objects;
  CREATE POLICY editor_insert_site_images ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'site-images' AND name NOT LIKE 'tour/%' AND (SELECT public.has_backend_role('{editor}')));
  DROP POLICY IF EXISTS editor_update_site_images ON storage.objects;
  CREATE POLICY editor_update_site_images ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'site-images' AND name NOT LIKE 'tour/%' AND (SELECT public.has_backend_role('{editor}')))
    WITH CHECK (bucket_id = 'site-images' AND name NOT LIKE 'tour/%' AND (SELECT public.has_backend_role('{editor}')));
  DROP POLICY IF EXISTS editor_delete_site_images ON storage.objects;
  CREATE POLICY editor_delete_site_images ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'site-images' AND name NOT LIKE 'tour/%' AND (SELECT public.has_backend_role('{editor}')));

  -- 9. 會計組：憑證與附件只能看；科目、廠商、傳票可以做。
  --    規則裡帶 admin，是為了第二段收回財務組之後重跑這一段，管理組也不會掉權限
  FOREACH t IN ARRAY ARRAY['vouchers','voucher_items','voucher_attachments','journal_entries','journal_lines'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS accounting_read_%s ON public.%I', t, t);
    EXECUTE format('CREATE POLICY accounting_read_%s ON public.%I FOR SELECT TO authenticated USING ((SELECT public.has_backend_role(''{admin,accounting}'')))', t, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['accounting_accounts','vendors'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS accounting_all_%s ON public.%I', t, t);
    EXECUTE format('CREATE POLICY accounting_all_%s ON public.%I FOR ALL TO authenticated USING ((SELECT public.has_backend_role(''{admin,accounting}''))) WITH CHECK ((SELECT public.has_backend_role(''{admin,accounting}'')))', t, t);
  END LOOP;
  DROP POLICY IF EXISTS accounting_void_journal_entries ON public.journal_entries;
  CREATE POLICY accounting_void_journal_entries ON public.journal_entries FOR UPDATE TO authenticated
    USING (status = 'active' AND (SELECT public.has_backend_role('{admin,accounting}'))) WITH CHECK ((SELECT public.has_backend_role('{admin,accounting}')));
  DROP POLICY IF EXISTS accounting_read_finance_docs ON storage.objects;
  CREATE POLICY accounting_read_finance_docs ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'finance-docs' AND (SELECT public.has_backend_role('{admin,accounting}')));
END $mig$;
NOTIFY pgrst, 'reload schema';

-- 預期：28、8、3、false、false、true
SELECT
  (SELECT count(*) FROM pg_policies WHERE policyname ~ '^(event|editor|accounting)_') AS 新規則,
  (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN
    ('tour_checkin','tour_checkin_undo','tour_admin_checkins','tour_photo_set','tour_photo_delete','get_tour_photos','guard_volunteer_signup','save_journal_entry')
    AND prosrc LIKE '%has_backend_role%') AS 換過判斷的函式,
  (SELECT count(*) FROM public.admin_profiles) AS 後台人數,
  has_function_privilege('anon', 'public.set_admin_role(uuid,text)', 'EXECUTE') AS 訪客能設權限,
  has_table_privilege('authenticated', 'public.admin_profiles', 'INSERT') AS 會員能直接寫,
  (SELECT prosrc LIKE '%role IN%' FROM pg_proc WHERE oid = 'public.is_admin()'::regprocedure) AS 判斷已收緊;
