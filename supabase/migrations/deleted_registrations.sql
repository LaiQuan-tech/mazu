-- ─────────────────────────────────────────────────────────────────────────────
-- 刪除紀錄：報名與捐款被刪之前，整列存一份（2026-11-29）
--
-- 廟方：「應收帳款要能看到哪些是被刪除的報名、捐款資料」。
-- 原本點燈／祈福／法會／捐款一刪就是真的刪掉，應收管理對不起來的時候無從查起。
--
-- 作法：四張表各掛一個 BEFORE DELETE 觸發器，把 OLD 整列（to_jsonb）寫進
-- deleted_registrations。**不改成軟刪除**：那要動到前台、後台、統計每一支查詢，
-- 漏一支就會把刪掉的又算進去；觸發器只在刪除那一刻做事，其餘程式完全不用動。
--
-- 順便擋一件事：**開過收據的不能刪**（收據只能作廢、連號不可缺；receipt_items.source_id
-- 指回報名，沒有外鍵，刪了收據就指向不存在的東西）。原本只靠人記得，現在資料庫直接擋。
--
-- 權限：只有管理員或財務讀得到（裡面是完整個資）；沒有任何 INSERT／UPDATE／DELETE 政策，
-- 只有觸發器（SECURITY DEFINER）寫得進去，前端改不了也刪不掉這份紀錄。
--
-- 執行：Supabase Dashboard → SQL Editor 整段貼上執行。可重跑。
-- 還原：deleted_registrations_rollback.sql（會一併刪掉已經存下來的刪除紀錄）。
-- 狀態：已執行 2026-11-29（使用者回貼：觸發器 3、政策 1、紀錄 0、RLS 已開；舊 fahui_registrations 已不存在）
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN RAISE EXCEPTION '缺 public.is_admin()，停止（什麼都沒改）'; END IF;
  IF to_regprocedure('public.has_finance_access()') IS NULL THEN RAISE EXCEPTION '缺 public.has_finance_access()，停止（什麼都沒改）'; END IF;
  IF to_regclass('public.receipt_items') IS NULL THEN RAISE EXCEPTION '缺 receipt_items 表，停止（什麼都沒改）'; END IF;
  IF to_regclass('public.lamp_registrations') IS NULL OR to_regclass('public.blessing_registrations') IS NULL
     OR to_regclass('public.donations') IS NULL THEN
    RAISE EXCEPTION '報名表不齊（lamp_registrations／blessing_registrations／donations），停止（什麼都沒改）'; END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.deleted_registrations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL,
  source_id    text NOT NULL,
  data         jsonb NOT NULL,
  deleted_at   timestamptz NOT NULL DEFAULT now(),
  -- 在後台刪的是那位管理員；在 SQL Editor 刪的是 NULL
  deleted_by   uuid DEFAULT auth.uid()
);
CREATE INDEX IF NOT EXISTS deleted_registrations_deleted_at_idx ON public.deleted_registrations (deleted_at DESC);

ALTER TABLE public.deleted_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deleted_registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.deleted_registrations TO authenticated;
DROP POLICY IF EXISTS deleted_registrations_staff_read ON public.deleted_registrations;
CREATE POLICY deleted_registrations_staff_read ON public.deleted_registrations
  FOR SELECT TO authenticated USING (public.is_admin() OR public.has_finance_access());

CREATE OR REPLACE FUNCTION public.archive_deleted_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.receipt_items WHERE source_id::text = OLD.id::text) THEN
    RAISE EXCEPTION '這筆已經開過收據，不能刪除（收據只能作廢，連號不可缺）。';
  END IF;
  INSERT INTO public.deleted_registrations (source_table, source_id, data, deleted_by)
  VALUES (TG_TABLE_NAME, OLD.id::text, to_jsonb(OLD), auth.uid());
  RETURN OLD;
END $$;
REVOKE EXECUTE ON FUNCTION public.archive_deleted_registration() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS archive_on_delete ON public.lamp_registrations;
CREATE TRIGGER archive_on_delete BEFORE DELETE ON public.lamp_registrations
  FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_registration();
DROP TRIGGER IF EXISTS archive_on_delete ON public.blessing_registrations;
CREATE TRIGGER archive_on_delete BEFORE DELETE ON public.blessing_registrations
  FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_registration();
DROP TRIGGER IF EXISTS archive_on_delete ON public.donations;
CREATE TRIGGER archive_on_delete BEFORE DELETE ON public.donations
  FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_registration();

-- 舊的法會表（新的法會報名在 blessing_registrations，entries 有值）：還在才掛
DO $$
BEGIN
  IF to_regclass('public.fahui_registrations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS archive_on_delete ON public.fahui_registrations';
    EXECUTE 'CREATE TRIGGER archive_on_delete BEFORE DELETE ON public.fahui_registrations
             FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_registration()';
  END IF;
END $$;

COMMIT;

-- 檢查：觸發器應該有 3 或 4 個（舊法會表還在就是 4），政策 1 條，紀錄 0 筆
SELECT
  (SELECT count(*) FROM pg_trigger WHERE tgname = 'archive_on_delete' AND NOT tgisinternal) AS 觸發器,
  (SELECT count(*) FROM pg_policies WHERE tablename = 'deleted_registrations') AS 政策,
  (SELECT count(*) FROM public.deleted_registrations) AS 已存的刪除紀錄,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.deleted_registrations'::regclass) AS RLS已開;
