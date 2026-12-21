-- 廟方代墊款（2026-12-22 廟方：「揪團買經書，先由廟裡一次付款，之後要找人來付款，要清楚知道是誰沒付錢」）
-- 狀態：**2026-12-22 已執行**，結果 1、2、false、true。可重跑，不動任何既有資料。
--
-- 一張支出憑證底下一份名單，一人一列。paid_on 空白＝還沒還。
-- * 掛在 vouchers、不掛 voucher_items：明細存檔時是整批刪掉重建，編號會換。
-- * 還了的列不能改姓名金額、不能刪，要先改回未還（財務紀錄不能悄悄消失）。
-- * 名單只有管理組與財務組看得到；會計組只能從 list_advance_repayments() 看到日期與金額，沒有姓名。
DO $mig$
BEGIN
  SET LOCAL lock_timeout = '5s';
  IF to_regclass('public.vouchers') IS NULL OR to_regprocedure('public.has_finance_access()') IS NULL
     OR to_regprocedure('public.has_backend_role(text[])') IS NULL OR to_regclass('public.member_profiles') IS NULL THEN
    RAISE EXCEPTION '缺少憑證表或權限函式，停止（什麼都沒改）'; END IF;

  CREATE TABLE IF NOT EXISTS public.voucher_advances (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    voucher_id    uuid NOT NULL REFERENCES public.vouchers(id) ON DELETE RESTRICT,
    seq           int  NOT NULL DEFAULT 1,
    name          text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 60),
    amount        integer NOT NULL CHECK (amount > 0),
    note          text CHECK (length(note) <= 200),
    paid_on       date,
    received_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    received_name text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS voucher_advances_voucher_idx ON public.voucher_advances (voucher_id);

  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.guard_voucher_advance() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.paid_on IS NOT NULL THEN RAISE EXCEPTION '已經還款的不能刪除，請先改回未還'; END IF;
      RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.voucher_id <> OLD.voucher_id THEN RAISE EXCEPTION '不能換到別張支出'; END IF;
      IF OLD.paid_on IS NOT NULL AND NEW.paid_on IS NOT NULL AND (NEW.name <> OLD.name OR NEW.amount <> OLD.amount) THEN
        RAISE EXCEPTION '已經還款的不能改姓名或金額，請先改回未還'; END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.vouchers v WHERE v.id = NEW.voucher_id AND v.direction = 'expense' AND v.status <> 'void') THEN
      RAISE EXCEPTION '只有有效的支出可以加代墊名單';
    END IF;
    -- 經手人由資料庫記，前端填的不算
    IF NEW.paid_on IS NULL THEN
      NEW.received_by := NULL; NEW.received_name := NULL;
    ELSIF TG_OP = 'INSERT' OR OLD.paid_on IS NULL THEN
      NEW.received_by := auth.uid();
      NEW.received_name := (SELECT nullif(btrim(m.name), '') FROM public.member_profiles m WHERE m.user_id = auth.uid() LIMIT 1);
    ELSE
      NEW.received_name := OLD.received_name;
      -- 刪除會員帳號時外鍵會把 received_by 清空，那個要放行
      IF NEW.received_by IS NOT NULL THEN NEW.received_by := OLD.received_by; END IF;
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.guard_voucher_advance() FROM PUBLIC, anon, authenticated;
  DROP TRIGGER IF EXISTS guard_voucher_advance ON public.voucher_advances;
  CREATE TRIGGER guard_voucher_advance BEFORE INSERT OR UPDATE OR DELETE ON public.voucher_advances
    FOR EACH ROW EXECUTE FUNCTION public.guard_voucher_advance();

  -- 有人還了錢的支出不能作廢，不然收到的錢會從帳上消失
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.guard_voucher_void_advance() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
  BEGIN
    IF EXISTS (SELECT 1 FROM public.voucher_advances a WHERE a.voucher_id = NEW.id AND a.paid_on IS NOT NULL) THEN
      RAISE EXCEPTION '這筆代墊已經有人還款，請先把還款改回未還，再作廢'; END IF;
    RETURN NEW;
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.guard_voucher_void_advance() FROM PUBLIC, anon, authenticated;
  DROP TRIGGER IF EXISTS guard_voucher_void_advance ON public.vouchers;
  CREATE TRIGGER guard_voucher_void_advance BEFORE UPDATE OF status ON public.vouchers
    FOR EACH ROW WHEN (NEW.status = 'void' AND OLD.status <> 'void') EXECUTE FUNCTION public.guard_voucher_void_advance();

  ALTER TABLE public.voucher_advances ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.voucher_advances FROM PUBLIC, anon, authenticated;
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.voucher_advances TO authenticated;
  DROP POLICY IF EXISTS finance_all_voucher_advances ON public.voucher_advances;
  CREATE POLICY finance_all_voucher_advances ON public.voucher_advances FOR ALL TO authenticated
    USING ((SELECT public.has_finance_access())) WITH CHECK ((SELECT public.has_finance_access()));

  -- 收支管理用：已經收回的錢。會計組拿到的 name 是空的
  EXECUTE $f$
  CREATE OR REPLACE FUNCTION public.list_advance_repayments() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  DECLARE fin boolean := public.has_finance_access() IS TRUE;
  BEGIN
    IF NOT fin AND public.has_backend_role('{accounting}') IS NOT TRUE THEN
      RAISE EXCEPTION '沒有財務權限' USING ERRCODE = '42501'; END IF;
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'voucher_id', a.voucher_id, 'amount', a.amount, 'paid_on', a.paid_on,
        'name', CASE WHEN fin THEN a.name END) ORDER BY a.paid_on DESC, a.seq), '[]')
      FROM public.voucher_advances a JOIN public.vouchers v ON v.id = a.voucher_id
      WHERE a.paid_on IS NOT NULL AND v.status <> 'void');
  END $fn$ $f$;
  REVOKE EXECUTE ON FUNCTION public.list_advance_repayments() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.list_advance_repayments() TO authenticated;
END $mig$;
NOTIFY pgrst, 'reload schema';

-- 預期：1、2、false、true
SELECT (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'voucher_advances') AS 規則,
  (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('guard_voucher_advance', 'guard_voucher_void_advance')) AS 觸發器,
  has_table_privilege('anon', 'public.voucher_advances', 'SELECT') AS 訪客可讀,
  has_function_privilege('authenticated', 'public.list_advance_repayments()', 'EXECUTE') AS 函式可用;
