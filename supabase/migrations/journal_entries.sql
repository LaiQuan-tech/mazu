-- 會計傳票（借貸分錄）與廠商名單。廟方 2026-12-16。
-- 請在 Supabase Dashboard > SQL Editor 執行。【已執行 2026-12-16，結果與預期一致；不要重跑】
--
-- 新增三張表：vendors 廠商、journal_entries 傳票、journal_lines 分錄；一支函式 save_journal_entry。
-- 不動任何既有資料；會計項目沿用 accounting_accounts，只補三個記帳必需的項目（代號已存在就略過）。
--
-- * 只給 has_finance_access()（管理組、財務組），anon 完全沒有權限。
-- * 傳票號碼在資料庫裡配（日期-三碼流水），配號與寫入同一個交易，兩個人同時存也不會重號。
-- * 傳票不能刪只能作廢（作廢後不能復原）、廠商不能刪只能停用，所以不給 DELETE。
-- * 借貸不平衡**允許**儲存：廟方要的是紅字提醒，不是擋下來。
-- 任一前置條件不符就整批不動。已經跑過會停下來，不會重複建立。

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regclass('public.accounting_accounts') IS NULL THEN RAISE EXCEPTION '找不到 accounting_accounts，請先停下來回報'; END IF;
  IF to_regprocedure('public.has_finance_access()') IS NULL THEN RAISE EXCEPTION '找不到 has_finance_access()，請先停下來回報'; END IF;
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'accounting_accounts'
        AND column_name IN ('code', 'name', 'direction', 'sort_order', 'note', 'parent_id', 'level')) <> 7 THEN
    RAISE EXCEPTION 'accounting_accounts 欄位不齊，請先停下來回報';
  END IF;
  IF to_regclass('public.vendors') IS NOT NULL OR to_regclass('public.journal_entries') IS NOT NULL
     OR to_regclass('public.journal_lines') IS NOT NULL THEN
    RAISE EXCEPTION '表已經存在（可能跑過了），沒有做任何變更';
  END IF;
END $$;

CREATE TABLE public.vendors (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (btrim(name) <> ''),
  tax_id     text,
  phone      text,
  note       text,
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX vendors_name_key ON public.vendors (btrim(name));

CREATE TABLE public.journal_entries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_no   text NOT NULL UNIQUE,
  entry_date date NOT NULL,
  status     text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journal_entries_date_idx ON public.journal_entries (entry_date DESC);

CREATE TABLE public.journal_lines (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id   uuid NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  seq        int  NOT NULL,
  account_id uuid NOT NULL REFERENCES public.accounting_accounts(id) ON DELETE RESTRICT,
  vendor_id  uuid REFERENCES public.vendors(id) ON DELETE RESTRICT,
  summary    text,
  side       text NOT NULL CHECK (side IN ('debit', 'credit')),
  amount     integer NOT NULL CHECK (amount > 0),
  UNIQUE (entry_id, seq)
);
CREATE INDEX journal_lines_account_idx ON public.journal_lines (account_id);
CREATE INDEX journal_lines_vendor_idx  ON public.journal_lines (vendor_id);

ALTER TABLE public.vendors         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines   ENABLE ROW LEVEL SECURITY;

CREATE POLICY finance_all_vendors ON public.vendors FOR ALL TO authenticated
  USING ((SELECT public.has_finance_access())) WITH CHECK ((SELECT public.has_finance_access()));
CREATE POLICY finance_read_journal_entries ON public.journal_entries FOR SELECT TO authenticated
  USING ((SELECT public.has_finance_access()));
-- 直接 UPDATE 只用來作廢；已作廢的碰不到，所以作廢是終點
CREATE POLICY finance_void_journal_entries ON public.journal_entries FOR UPDATE TO authenticated
  USING (status = 'active' AND (SELECT public.has_finance_access())) WITH CHECK ((SELECT public.has_finance_access()));
CREATE POLICY finance_read_journal_lines ON public.journal_lines FOR SELECT TO authenticated
  USING ((SELECT public.has_finance_access()));

-- Supabase 預設會把新表全開給 anon 與 authenticated，先全收再給需要的
REVOKE ALL ON public.vendors, public.journal_entries, public.journal_lines FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.vendors TO authenticated;
-- 傳票與分錄只能透過下面的函式寫入，不給直接 INSERT／DELETE：自己塞號碼會讓之後配號壞掉，
-- 也能繞過「作廢的不能改」
GRANT SELECT, UPDATE (status, updated_at) ON public.journal_entries TO authenticated;
GRANT SELECT ON public.journal_lines TO authenticated;

-- 新增（p_id 為 NULL）或修改一張傳票。SECURITY DEFINER（同 create_receipt），所以第一行一定要先驗權限
CREATE FUNCTION public.save_journal_entry(p_id uuid, p_date date, p_lines jsonb)
RETURNS TABLE (id uuid, entry_no text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE v_id uuid := p_id; v_no text; v_prefix text;
BEGIN
  IF NOT public.has_finance_access() THEN RAISE EXCEPTION '沒有財務權限' USING ERRCODE = '42501'; END IF;
  IF p_date IS NULL THEN RAISE EXCEPTION '請填日期'; END IF;
  IF jsonb_typeof(p_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION '傳票至少要有一筆';
  END IF;

  IF v_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('journal_entry_no'));
    v_prefix := to_char(p_date, 'YYYYMMDD') || '-';
    -- lpad 會把超過三碼的截斷（1000 → 100），所以滿千改用原數字
    SELECT v_prefix || CASE WHEN m.n < 1000 THEN lpad(m.n::text, 3, '0') ELSE m.n::text END INTO v_no
      FROM (SELECT coalesce(max(substr(e.entry_no, 10)::int), 0) + 1 AS n
              FROM public.journal_entries e WHERE e.entry_no LIKE v_prefix || '%') m;
    INSERT INTO public.journal_entries (entry_no, entry_date) VALUES (v_no, p_date) RETURNING journal_entries.id INTO v_id;
  ELSE
    UPDATE public.journal_entries e SET entry_date = p_date, updated_at = now()
     WHERE e.id = v_id AND e.status = 'active' RETURNING e.entry_no INTO v_no;
    IF v_no IS NULL THEN RAISE EXCEPTION '找不到這張傳票，或已經作廢'; END IF;
    DELETE FROM public.journal_lines l WHERE l.entry_id = v_id;
  END IF;

  INSERT INTO public.journal_lines (entry_id, seq, account_id, vendor_id, summary, side, amount)
  SELECT v_id, x.ord::int, (x.l->>'account_id')::uuid, nullif(x.l->>'vendor_id', '')::uuid,
         nullif(btrim(x.l->>'summary'), ''), x.l->>'side', (x.l->>'amount')::int
    FROM jsonb_array_elements(p_lines) WITH ORDINALITY AS x(l, ord);

  RETURN QUERY SELECT v_id, v_no;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_journal_entry(uuid, date, jsonb) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.save_journal_entry(uuid, date, jsonb) TO authenticated;

-- 現有項目只有收入與支出，沒有錢放哪裡，借貸記不起來
INSERT INTO public.accounting_accounts (code, name, direction, sort_order, note) VALUES
  ('1101', '現金',     'both', 1, '會計傳票用，請廟方依實際帳務調整'),
  ('1102', '銀行存款', 'both', 2, '會計傳票用，請廟方依實際帳務調整'),
  ('2101', '應付款項', 'both', 3, '會計傳票用，請廟方依實際帳務調整')
ON CONFLICT (code) DO NOTHING;

COMMIT;

-- 預期：三張表各一列，rls=true、anon=false，policies 依序是 journal_entries 2、journal_lines 1、vendors 1；函式那列 anon=false；新項目 3（代號本來就有的話會較少）
SELECT c.relname AS 名稱, c.relrowsecurity::text AS rls,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname)::text AS policies,
       has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')::text AS anon可用
  FROM pg_class c WHERE c.oid IN ('public.vendors'::regclass, 'public.journal_entries'::regclass, 'public.journal_lines'::regclass)
UNION ALL
SELECT 'save_journal_entry', '-', '-', has_function_privilege('anon', 'public.save_journal_entry(uuid,date,jsonb)', 'EXECUTE')::text
UNION ALL
SELECT '新增的會計項目', '-', count(*)::text, '-' FROM public.accounting_accounts WHERE note = '會計傳票用，請廟方依實際帳務調整'
ORDER BY 1;
