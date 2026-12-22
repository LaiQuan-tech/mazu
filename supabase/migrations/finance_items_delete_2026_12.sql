-- 需求表 12/15 剩下的兩項（2026-12-23 廟方回覆）。狀態：**2026-12-23 已執行**，結果 true、true、true、true。可重跑。
--   1. 收支憑證「每一筆明細」加：日期（可空＝跟整張同一天）、憑證來源（發票／收據／其他）、感謝狀編號
--      廟方：「這個是指財務那邊的收支管理收入跟支出每一筆的明細嗎? 是的話就需要」
--   2. 會計傳票可以刪除（以前只能作廢）。廟方：「需要能夠刪除」
--      只有管理組與會計組能刪；分錄跟著刪（journal_lines 原本就是 ON DELETE CASCADE）。
--      刪掉就沒有了，號碼會空出來（下一張照「同一年最大號＋1」配，刪的若是最後一張，號碼會被下一張用掉）。
--      **收支憑證（財務）仍然只能作廢**：廟方這次說的是會計傳票。
-- 還原：見檔尾。
DO $mig$
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF to_regclass('public.voucher_items') IS NULL OR to_regclass('public.journal_entries') IS NULL
     OR to_regprocedure('public.has_backend_role(text[])') IS NULL THEN
    RAISE EXCEPTION '缺少資料表或函式，停止（什麼都沒改）'; END IF;

  -- 1
  ALTER TABLE public.voucher_items ADD COLUMN IF NOT EXISTS item_date date;
  ALTER TABLE public.voucher_items ADD COLUMN IF NOT EXISTS doc_source text;
  ALTER TABLE public.voucher_items ADD COLUMN IF NOT EXISTS cert_no text;
  ALTER TABLE public.voucher_items DROP CONSTRAINT IF EXISTS voucher_items_doc_source_chk;
  ALTER TABLE public.voucher_items ADD CONSTRAINT voucher_items_doc_source_chk CHECK (doc_source IN ('發票', '收據', '其他'));
  ALTER TABLE public.voucher_items DROP CONSTRAINT IF EXISTS voucher_items_cert_no_len;
  ALTER TABLE public.voucher_items ADD CONSTRAINT voucher_items_cert_no_len CHECK (length(cert_no) <= 40);

  -- 2
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.delete_journal_entry(p_id uuid) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  DECLARE v_no text;
  BEGIN
    IF public.has_backend_role('{admin,accounting}') IS NOT TRUE THEN
      RAISE EXCEPTION '只有管理組與會計組可以刪除傳票' USING ERRCODE = '42501'; END IF;
    DELETE FROM public.journal_entries WHERE id = p_id RETURNING entry_no INTO v_no;
    IF v_no IS NULL THEN RAISE EXCEPTION '找不到這張傳票（可能已經被刪除）'; END IF;
    RETURN v_no;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.delete_journal_entry(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.delete_journal_entry(uuid) TO authenticated;
END $mig$;
NOTIFY pgrst, 'reload schema';

-- 預期：true、true、true、true
SELECT (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'voucher_items'
          AND column_name IN ('item_date', 'doc_source', 'cert_no')) = 3 AS 明細三欄,
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'voucher_items_doc_source_chk') AS 憑證來源限制,
  has_function_privilege('authenticated', 'public.delete_journal_entry(uuid)', 'EXECUTE') AS 傳票刪除,
  NOT has_function_privilege('anon', 'public.delete_journal_entry(uuid)', 'EXECUTE') AS 訪客不能刪;

-- 還原（照順序；刪掉的傳票救不回來）：
-- DROP FUNCTION IF EXISTS public.delete_journal_entry(uuid);
-- ALTER TABLE public.voucher_items DROP CONSTRAINT IF EXISTS voucher_items_cert_no_len, DROP CONSTRAINT IF EXISTS voucher_items_doc_source_chk,
--   DROP COLUMN IF EXISTS cert_no, DROP COLUMN IF EXISTS doc_source, DROP COLUMN IF EXISTS item_date;
