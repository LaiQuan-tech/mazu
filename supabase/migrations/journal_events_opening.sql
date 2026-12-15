-- 會計傳票第二批：活動名稱、開帳、廠商聯絡人、會計項目的客戶。廟方 2026-12-16。
-- 請在 Supabase Dashboard > SQL Editor 執行。【已於 2026-12-16 執行，不要再跑】
--
-- 只加可留空的欄位，既有傳票、廠商、會計項目的內容都不動：
--   journal_entries.event_name    這張傳票屬於哪個活動（活動損益表用）
--   journal_entries.is_opening    開帳傳票（前期數字）。同時只能有一張有效的
--   vendors.contact               聯絡人
--   accounting_accounts.vendor_id 會計項目對應的客戶，開傳票選到它時自動帶入
-- 另外補一個會計項目 3101 累積餘絀（代號已存在就略過），開帳的差額要有地方放。
-- save_journal_entry 多兩個有預設值的參數，所以要先 DROP 舊的再建（只 CREATE 會變成兩支同名函式，
-- 呼叫時會分不出來）。舊版程式只傳三個參數，照樣能用。
--
-- 還原：重建 journal_entries.sql 裡的三參數函式，再 DROP 上述四欄（會失去已填的內容）。

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regclass('public.vendors') IS NULL OR to_regclass('public.accounting_accounts') IS NULL
     OR to_regclass('public.journal_entries') IS NULL OR to_regclass('public.journal_lines') IS NULL THEN
    RAISE EXCEPTION '找不到會計傳票的資料表，請先停下來回報';
  END IF;
END $$;

ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS contact text;
ALTER TABLE public.accounting_accounts
  ADD COLUMN IF NOT EXISTS vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS accounting_accounts_vendor_idx ON public.accounting_accounts (vendor_id);

ALTER TABLE public.journal_entries
  ADD COLUMN IF NOT EXISTS event_name text,
  ADD COLUMN IF NOT EXISTS is_opening boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS journal_entries_one_opening
  ON public.journal_entries (is_opening) WHERE is_opening AND status = 'active';

DROP FUNCTION IF EXISTS public.save_journal_entry(uuid, date, jsonb);
DROP FUNCTION IF EXISTS public.save_journal_entry(uuid, date, jsonb, text, boolean);
-- SECURITY DEFINER，所以第一行一定要先驗權限。is_opening 只在新增時決定，修改不會變
CREATE FUNCTION public.save_journal_entry(
  p_id uuid, p_date date, p_lines jsonb, p_event text DEFAULT NULL, p_opening boolean DEFAULT false)
RETURNS TABLE (id uuid, entry_no text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE v_id uuid := p_id; v_no text; v_prefix text; v_event text := nullif(btrim(p_event), '');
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
    INSERT INTO public.journal_entries (entry_no, entry_date, event_name, is_opening)
    VALUES (v_no, p_date, v_event, coalesce(p_opening, false)) RETURNING journal_entries.id INTO v_id;
  ELSE
    UPDATE public.journal_entries e SET entry_date = p_date, event_name = v_event, updated_at = now()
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
REVOKE EXECUTE ON FUNCTION public.save_journal_entry(uuid, date, jsonb, text, boolean) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.save_journal_entry(uuid, date, jsonb, text, boolean) TO authenticated;

INSERT INTO public.accounting_accounts (code, name, direction, sort_order, note)
VALUES ('3101', '累積餘絀', 'both', 4, '會計傳票用，請廟方依實際帳務調整')
ON CONFLICT (code) DO NOTHING;

-- 讓 API 立刻認得新的欄位與函式
NOTIFY pgrst, 'reload schema';

COMMIT;

-- 預期一列：新欄位 4、存檔函式 1、訪客可存檔 false、財務可存檔 true、權益項目 1 以上
SELECT (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public'
         AND (table_name, column_name) IN (('vendors', 'contact'), ('accounting_accounts', 'vendor_id'),
              ('journal_entries', 'event_name'), ('journal_entries', 'is_opening'))) AS 新欄位,
       (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname = 'save_journal_entry') AS 存檔函式,
       has_function_privilege('anon', 'public.save_journal_entry(uuid,date,jsonb,text,boolean)', 'EXECUTE') AS 訪客可存檔,
       has_function_privilege('authenticated', 'public.save_journal_entry(uuid,date,jsonb,text,boolean)', 'EXECUTE') AS 財務可存檔,
       (SELECT count(*) FROM public.accounting_accounts WHERE code LIKE '3%') AS 權益項目;
