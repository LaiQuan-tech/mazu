-- 志工報名（各種活動通用），第一個活動是 2027 承心環島的兩場淨灘（/beach-cleanup，2026-12-19）
-- 【已於 2026-12-19 在正式庫執行】可重複執行，重跑不會動到已有的報名與已調整的名額。
-- 還原：volunteer_activities_2026_12_rollback.sql（會刪掉全部志工報名；法會那張 volunteer_registrations 不受影響）
--
-- - volunteer_sessions：一列＝一個活動的一場（活動名稱、場次、日期、名額、截止日、停收）。後台可新增與修改。
-- - volunteer_signups：一筆＝一位聯絡人＋同行的人。people／session_text／last_date 由資料庫算，前台送什麼都不採信。
-- - 名額與截止日由觸發器把關：同時有兩個人搶最後一位，也不會超收（先鎖住那一場再數）。
-- - 訪客只能新增、不能讀；只有後台人員（is_admin）看得到名單。
DO $$
DECLARE c record; def text;
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF to_regprocedure('public.is_admin()') IS NULL OR to_regprocedure('public.guard_insert_rate()') IS NULL
     OR to_regclass('public.line_link_codes') IS NULL THEN RAISE EXCEPTION '缺少 is_admin／guard_insert_rate／line_link_codes，全部不改'; END IF;

  CREATE TABLE IF NOT EXISTS public.volunteer_sessions (
    key text PRIMARY KEY CHECK (key ~ '^[a-z0-9]{1,40}$'),
    activity text NOT NULL CHECK (length(btrim(activity)) BETWEEN 1 AND 40),   -- 同名的場次算同一個活動
    title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 40),
    event_date date NOT NULL, time_text text NOT NULL DEFAULT '', place text NOT NULL DEFAULT '',
    quota int NOT NULL CHECK (quota BETWEEN 0 AND 500),
    deadline date NOT NULL, closed boolean NOT NULL DEFAULT false);
  INSERT INTO public.volunteer_sessions (key, activity, title, event_date, time_text, place, quota, deadline) VALUES
    ('taijiang', '承心淨灘', '台南台江', '2027-01-10', '08:00－11:00', '台江國家公園遊客中心', 30, '2027-01-03'),
    ('heping', '承心淨灘', '基隆和平島', '2027-01-23', '13:00－16:30', '和平島地質公園', 30, '2027-01-15') ON CONFLICT (key) DO NOTHING;

  CREATE TABLE IF NOT EXISTS public.volunteer_signups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    name text NOT NULL, phone text NOT NULL, line_id text,
    sessions text[] NOT NULL,
    companions jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{"name":"…","minor":true}]，minor＝未滿 18 歲
    people int NOT NULL DEFAULT 1,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'cancelled')),
    source text,
    note text,             -- 後台代為報名時的備註
    session_text text,     -- 場次的文字（通知信、LINE 直接用），由觸發器填
    last_date date);       -- 最後一場的日期，由觸發器填

  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.volunteer_signup_text(ks text[]) RETURNS text
  LANGUAGE sql STABLE SET search_path = '' AS $fn$
    SELECT string_agg(concat_ws(' ', s.activity, to_char(s.event_date, 'FMMM/FMDD'), nullif(s.time_text, ''), s.title), '、' ORDER BY s.event_date, s.key)
    FROM public.volunteer_sessions s WHERE s.key = ANY (ks)
  $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.volunteer_signup_text(text[]) FROM PUBLIC, anon, authenticated;

  -- 場次改了日期名稱，已報名的文字跟著改；還有報名紀錄的場次不給刪
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.guard_volunteer_session() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF EXISTS (SELECT 1 FROM public.volunteer_signups r WHERE OLD.key = ANY (r.sessions)) THEN RAISE EXCEPTION '這一場還有報名紀錄，不能刪除'; END IF;
      RETURN OLD;
    END IF;
    UPDATE public.volunteer_signups SET people = people WHERE NEW.key = ANY (sessions);
    RETURN NEW;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.guard_volunteer_session() FROM PUBLIC, anon, authenticated;

  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.guard_volunteer_signup() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  DECLARE s record; used int; today date := (now() AT TIME ZONE 'Asia/Taipei')::date;
  BEGIN
    IF jsonb_typeof(NEW.companions) IS DISTINCT FROM 'array' THEN NEW.companions := '[]'::jsonb; END IF;
    NEW.people := 1 + jsonb_array_length(NEW.companions);
    IF TG_OP = 'UPDATE' THEN
      NEW.session_text := public.volunteer_signup_text(NEW.sessions);
      SELECT max(v.event_date) INTO NEW.last_date FROM public.volunteer_sessions v WHERE v.key = ANY (NEW.sessions);
      RETURN NEW;
    END IF;

    NEW.name := btrim(NEW.name); NEW.phone := btrim(NEW.phone);
    IF coalesce(length(NEW.name), 0) NOT BETWEEN 1 AND 60 OR coalesce(length(NEW.phone), 0) NOT BETWEEN 1 AND 30
       OR length(NEW.line_id) > 60 OR length(NEW.source) > 300 OR length(NEW.note) > 300 THEN RAISE EXCEPTION 'VOLUNTEER_BAD'; END IF;
    IF jsonb_array_length(NEW.companions) > 9 THEN RAISE EXCEPTION 'VOLUNTEER_BAD'; END IF;
    -- 只留姓名與是否未成年，其他欄位一律丟掉
    SELECT coalesce(jsonb_agg(jsonb_build_object('name', btrim(x->>'name'), 'minor', coalesce(x->>'minor', '') = 'true')), '[]'::jsonb)
      INTO NEW.companions FROM jsonb_array_elements(NEW.companions) x;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.companions) x WHERE coalesce(length(x->>'name'), 0) NOT BETWEEN 1 AND 60)
      THEN RAISE EXCEPTION 'VOLUNTEER_BAD'; END IF;
    SELECT array_agg(DISTINCT k ORDER BY k) INTO NEW.sessions FROM unnest(NEW.sessions) k;
    -- 先鎖場次再往下查：同一時間改日期、刪場次、搶最後一位，都要排隊
    PERFORM 1 FROM public.volunteer_sessions cs WHERE cs.key = ANY (NEW.sessions) ORDER BY cs.key FOR UPDATE;
    IF NEW.sessions IS NULL OR EXISTS (SELECT 1 FROM unnest(NEW.sessions) k
        WHERE NOT EXISTS (SELECT 1 FROM public.volunteer_sessions cs WHERE cs.key = k)) THEN RAISE EXCEPTION 'VOLUNTEER_BAD'; END IF;

    NEW.session_text := public.volunteer_signup_text(NEW.sessions);
    SELECT max(v.event_date) INTO NEW.last_date FROM public.volunteer_sessions v WHERE v.key = ANY (NEW.sessions);

    IF public.is_admin() THEN RETURN NEW; END IF;   -- 後台補登不受名額與截止日限制
    NEW.status := 'pending'; NEW.created_at := now(); NEW.note := NULL;
    IF NEW.source LIKE 'admin/%' THEN NEW.source := 'direct'; END IF;
    FOR s IN SELECT * FROM public.volunteer_sessions cs WHERE cs.key = ANY (NEW.sessions) ORDER BY cs.key LOOP
      IF s.closed OR today > s.deadline THEN RAISE EXCEPTION 'VOLUNTEER_CLOSED:%', s.key; END IF;
      SELECT coalesce(sum(r.people), 0) INTO used FROM public.volunteer_signups r
        WHERE r.status <> 'cancelled' AND s.key = ANY (r.sessions);
      IF used + NEW.people > s.quota THEN RAISE EXCEPTION 'VOLUNTEER_FULL:%:%', s.key, greatest(s.quota - used, 0); END IF;
    END LOOP;
    RETURN NEW;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.guard_volunteer_signup() FROM PUBLIC, anon, authenticated;

  -- 前台只拿得到「哪一場、名額、已報幾人、收不收」，沒有任何個資
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.volunteer_seats()
  RETURNS TABLE (key text, quota int, taken int, deadline date, open boolean)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
    SELECT s.key, s.quota,
      (SELECT coalesce(sum(r.people), 0)::int FROM public.volunteer_signups r WHERE r.status <> 'cancelled' AND s.key = ANY (r.sessions)),
      s.deadline, NOT s.closed AND (now() AT TIME ZONE 'Asia/Taipei')::date <= s.deadline
    FROM public.volunteer_sessions s ORDER BY s.deadline
  $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.volunteer_seats() FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.volunteer_seats() TO anon, authenticated, service_role;

  DROP TRIGGER IF EXISTS guard_volunteer_signup ON public.volunteer_signups;
  CREATE TRIGGER guard_volunteer_signup BEFORE INSERT OR UPDATE ON public.volunteer_signups FOR EACH ROW EXECUTE FUNCTION public.guard_volunteer_signup();
  DROP TRIGGER IF EXISTS guard_volunteer_session_upd ON public.volunteer_sessions;
  CREATE TRIGGER guard_volunteer_session_upd AFTER UPDATE OF activity, title, event_date, time_text ON public.volunteer_sessions FOR EACH ROW EXECUTE FUNCTION public.guard_volunteer_session();
  DROP TRIGGER IF EXISTS guard_volunteer_session_del ON public.volunteer_sessions;
  CREATE TRIGGER guard_volunteer_session_del BEFORE DELETE ON public.volunteer_sessions FOR EACH ROW EXECUTE FUNCTION public.guard_volunteer_session();
  DROP TRIGGER IF EXISTS guard_insert_rate ON public.volunteer_signups;
  CREATE TRIGGER guard_insert_rate BEFORE INSERT ON public.volunteer_signups FOR EACH ROW EXECUTE FUNCTION public.guard_insert_rate();

  ALTER TABLE public.volunteer_sessions ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.volunteer_signups ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.volunteer_sessions, public.volunteer_signups FROM PUBLIC, anon, authenticated;
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_sessions TO authenticated;
  GRANT INSERT ON public.volunteer_signups TO anon, authenticated;
  GRANT SELECT, UPDATE, DELETE ON public.volunteer_signups TO authenticated;
  GRANT ALL ON public.volunteer_sessions, public.volunteer_signups TO service_role;

  DROP POLICY IF EXISTS volunteer_sessions_admin ON public.volunteer_sessions;
  CREATE POLICY volunteer_sessions_admin ON public.volunteer_sessions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
  DROP POLICY IF EXISTS volunteer_signups_insert ON public.volunteer_signups;
  CREATE POLICY volunteer_signups_insert ON public.volunteer_signups FOR INSERT TO anon, authenticated WITH CHECK (true);
  DROP POLICY IF EXISTS volunteer_signups_read ON public.volunteer_signups;
  CREATE POLICY volunteer_signups_read ON public.volunteer_signups FOR SELECT TO authenticated USING (public.is_admin());
  DROP POLICY IF EXISTS volunteer_signups_update ON public.volunteer_signups;
  CREATE POLICY volunteer_signups_update ON public.volunteer_signups FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
  DROP POLICY IF EXISTS volunteer_signups_delete ON public.volunteer_signups;
  CREATE POLICY volunteer_signups_delete ON public.volunteer_signups FOR DELETE TO authenticated USING (public.is_admin());

  -- LINE 好友確認碼多收這張表（同 line_links_more_tables.sql 的做法）
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%source_table%' LOOP
    EXECUTE format('ALTER TABLE public.line_link_codes DROP CONSTRAINT %I', c.conname);
  END LOOP;
  ALTER TABLE public.line_link_codes ADD CONSTRAINT line_link_codes_source_table_check CHECK (source_table IN
    ('bookings', 'lamp_registrations', 'blessing_registrations', 'donations', 'fahui_registrations',
     'urgent_prayers', 'volunteer_registrations', 'volunteer_signups'));
END $$;
NOTIFY pgrst, 'reload schema';

-- 預期：2 列，taijiang 與 heping，名額 30、已報 0、收件 true；後三欄都是 false
SELECT s.*, has_table_privilege('anon', 'public.volunteer_signups', 'SELECT') AS 訪客看得到名單,
  has_table_privilege('anon', 'public.volunteer_signups', 'UPDATE') AS 訪客改得到,
  has_table_privilege('anon', 'public.volunteer_sessions', 'SELECT') AS 訪客看得到設定
FROM public.volunteer_seats() s;
