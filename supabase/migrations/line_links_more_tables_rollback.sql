-- 還原 line_links_more_tables.sql：source_table 回到原本五張表。
-- 會失去什麼：緊急祈願燈、志工的完成頁拿不到確認碼（綠卡不顯示）。
-- 若已有這兩張表的確認碼，ADD CONSTRAINT 會失敗、整批不動：先刪那幾筆（確認碼本身不含個資，30 天就過期）。

DO $$
DECLARE c record;
BEGIN
  SET LOCAL lock_timeout = '5s';
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%source_table%'
  LOOP
    EXECUTE format('ALTER TABLE public.line_link_codes DROP CONSTRAINT %I', c.conname);
  END LOOP;
  ALTER TABLE public.line_link_codes ADD CONSTRAINT line_link_codes_source_table_check CHECK (source_table IN
    ('bookings', 'lamp_registrations', 'blessing_registrations', 'donations', 'fahui_registrations'));
END $$;

SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c';
