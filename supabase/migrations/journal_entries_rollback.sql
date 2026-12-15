-- 還原 journal_entries.sql。**會永久刪掉所有會計傳票與廠商名單**，只有使用者明確要還原、且確認資料不要時才跑。
-- 補進去的三個會計項目（1101／1102／2101）留著，不影響任何東西；不要的話在後台停用。
BEGIN;
DROP FUNCTION IF EXISTS public.save_journal_entry(uuid, date, jsonb);
DROP TABLE IF EXISTS public.journal_lines;
DROP TABLE IF EXISTS public.journal_entries;
DROP TABLE IF EXISTS public.vendors;
COMMIT;
SELECT to_regclass('public.journal_entries') AS 應為空, to_regclass('public.vendors') AS 應為空2;
