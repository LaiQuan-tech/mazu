-- 照 12/15「財務_會計系統.xlsx」補齊（2026-12-23 廟方：「好 補齊」）。狀態：**2026-12-23 已執行**，結果 true、1、true、4、true。可重跑。
--   1. 收支憑證加「收款方式」（零用金／中信銀行／台新銀行／第一銀行），單號由前端依它配 CI／CE／BI／BE＋民國日期
--   2. 會計傳票號碼改成「月日＋三碼」（例 1209001），每年重新起算：不重複改成「同一年內」
--      （entry_year 建立時定下、之後不變，跟號碼一樣）。舊的 20261216-001 照留
--   3. 會計項目補 1105 零用金、111001 中信銀行、111002 台新銀行、111003 第一銀行（代號已存在就略過）
--   4. 會計組在收支管理看得出哪幾筆支出是廟方代墊（只有人數金額，沒有姓名）
-- 還原：見檔尾。
DO $mig$
DECLARE d text; n int; r record;
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF to_regclass('public.vouchers') IS NULL OR to_regclass('public.journal_entries') IS NULL
     OR to_regclass('public.voucher_advances') IS NULL OR to_regprocedure('public.has_backend_role(text[])') IS NULL THEN
    RAISE EXCEPTION '缺少資料表或函式（要先跑 voucher_advances.sql），停止（什麼都沒改）'; END IF;

  -- 1
  ALTER TABLE public.vouchers ADD COLUMN IF NOT EXISTS pay_method text;
  ALTER TABLE public.vouchers DROP CONSTRAINT IF EXISTS vouchers_pay_method_len;
  ALTER TABLE public.vouchers ADD CONSTRAINT vouchers_pay_method_len CHECK (length(pay_method) <= 20);

  -- 2
  ALTER TABLE public.journal_entries ADD COLUMN IF NOT EXISTS entry_year int;
  UPDATE public.journal_entries SET entry_year = extract(year FROM entry_date)::int WHERE entry_year IS NULL;
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.set_journal_entry_year() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $fn$
  BEGIN
    IF TG_OP = 'INSERT' THEN NEW.entry_year := extract(year FROM NEW.entry_date)::int;
    ELSE NEW.entry_year := OLD.entry_year; END IF;
    RETURN NEW;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.set_journal_entry_year() FROM PUBLIC, anon, authenticated;
  DROP TRIGGER IF EXISTS set_journal_entry_year ON public.journal_entries;
  CREATE TRIGGER set_journal_entry_year BEFORE INSERT OR UPDATE ON public.journal_entries
    FOR EACH ROW EXECUTE FUNCTION public.set_journal_entry_year();
  ALTER TABLE public.journal_entries ALTER COLUMN entry_year SET NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS journal_entries_year_no ON public.journal_entries (entry_year, entry_no);
  ALTER TABLE public.journal_entries DROP CONSTRAINT IF EXISTS journal_entries_entry_no_key;

  -- 配號只換那三句，權限判斷原樣留著。對不上就整批停止
  d := pg_get_functiondef('public.save_journal_entry(uuid,date,jsonb,text,boolean)'::regprocedure);
  IF position('to_char(p_date, ''MMDD'')' IN d) = 0 THEN
    FOR r IN SELECT * FROM (VALUES
        ('to_char(p_date, ''YYYYMMDD'') || ''-''', 'to_char(p_date, ''MMDD'')'),
        ('substr(e.entry_no, 10)::int', 'substr(e.entry_no, 5)::int'),
        ('WHERE e.entry_no LIKE v_prefix || ''%'')', 'WHERE e.entry_year = extract(year FROM p_date)::int AND e.entry_no ~ (''^'' || v_prefix || ''[0-9]{3,}$''))')
      ) v(a, b) LOOP
      n := (length(d) - length(replace(d, r.a, ''))) / length(r.a);
      IF n <> 1 THEN RAISE EXCEPTION 'save_journal_entry 的配號寫法跟預期不同（% 處），停止（什麼都沒改）', n; END IF;
      d := replace(d, r.a, r.b);
    END LOOP;
    EXECUTE d;
  END IF;

  -- 3
  INSERT INTO public.accounting_accounts (code, name, direction, sort_order) VALUES
    ('1105', '零用金', 'both', 0), ('111001', '中信銀行', 'both', 0), ('111002', '台新銀行', 'both', 0), ('111003', '第一銀行', 'both', 0)
  ON CONFLICT (code) DO NOTHING;

  -- 4
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.list_advance_vouchers() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF public.has_finance_access() IS NOT TRUE AND public.has_backend_role('{accounting}') IS NOT TRUE THEN
      RAISE EXCEPTION '沒有財務權限' USING ERRCODE = '42501'; END IF;
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('voucher_id', a.voucher_id, 'people', a.people, 'total', a.total, 'owed', a.owed)), '[]')
      FROM (SELECT x.voucher_id, count(*) AS people, sum(x.amount) AS total, coalesce(sum(x.amount) FILTER (WHERE x.paid_on IS NULL), 0) AS owed
              FROM public.voucher_advances x JOIN public.vouchers v ON v.id = x.voucher_id
             WHERE v.status <> 'void' GROUP BY x.voucher_id) a);
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.list_advance_vouchers() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.list_advance_vouchers() TO authenticated;
END $mig$;
NOTIFY pgrst, 'reload schema';

-- 預期：true、1、true、4、true
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'vouchers' AND column_name = 'pay_method') AS 收款方式欄,
  (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'journal_entries_year_no') AS 傳票號碼規則,
  position('MMDD' IN pg_get_functiondef('public.save_journal_entry(uuid,date,jsonb,text,boolean)'::regprocedure)) > 0 AS 新配號,
  (SELECT count(*) FROM public.accounting_accounts WHERE code IN ('1105', '111001', '111002', '111003')) AS 預設項目,
  has_function_privilege('authenticated', 'public.list_advance_vouchers()', 'EXECUTE') AS 代墊查詢;

-- 還原（照順序，不要跟上面一起跑）：
-- 1. 把 save_journal_entry 那三句換回去：to_char(p_date, 'MMDD') → to_char(p_date, 'YYYYMMDD') || '-'、substr(e.entry_no, 5) → substr(e.entry_no, 10)、
--    WHERE 那句換回 WHERE e.entry_no LIKE v_prefix || '%'）。新格式的號碼每年會重複，有跨年的新號碼時不能加回 entry_no 的 UNIQUE。
-- 2. 其餘（pay_method 欄、entry_year 欄、四個會計項目、list_advance_vouchers）留著不影響舊版。
