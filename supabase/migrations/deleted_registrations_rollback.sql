-- 還原 deleted_registrations.sql。
-- **會失去**：已經存下來的所有刪除紀錄（整張表刪掉），以及「開過收據不能刪」的資料庫保護。
-- 只有使用者明確要還原才跑。前端讀不到這張表時會當成沒有刪除紀錄，不會壞。
BEGIN;
DROP TRIGGER IF EXISTS archive_on_delete ON public.lamp_registrations;
DROP TRIGGER IF EXISTS archive_on_delete ON public.blessing_registrations;
DROP TRIGGER IF EXISTS archive_on_delete ON public.donations;
DO $$ BEGIN
  IF to_regclass('public.fahui_registrations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS archive_on_delete ON public.fahui_registrations';
  END IF;
END $$;
DROP FUNCTION IF EXISTS public.archive_deleted_registration();
DROP TABLE IF EXISTS public.deleted_registrations;
COMMIT;
SELECT (SELECT count(*) FROM pg_trigger WHERE tgname = 'archive_on_delete') AS 剩下的觸發器_應為0,
       to_regclass('public.deleted_registrations') AS 表_應為空;
