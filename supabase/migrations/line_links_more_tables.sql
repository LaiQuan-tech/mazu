-- LINE 好友確認碼多收兩張表：緊急祈願燈（urgent_prayers）、志工報名（volunteer_registrations）
-- 2026-12-12 廟方：「我們應該盡可能鼓勵使用者用 LINE」→ 這兩張表的完成頁也放「加入 LINE 好友，完成報名確認」綠卡。
-- 神尊修復護持寫在 donations，原本就收，不必改。
--
-- 只改 line_link_codes.source_table 的 CHECK（不動任何資料、不動 RLS／權限）。可重複執行。
-- 先跑 SQL 再上程式：程式先上的話，這兩張表的完成頁拿不到確認碼、綠卡不顯示，其他照常。
-- 還原見 line_links_more_tables_rollback.sql。
-- 【已執行 2026-12-12，使用者在 SQL Editor 執行】

DO $$
DECLARE
  c record;
  def text;
BEGIN
  SET LOCAL lock_timeout = '5s';

  IF to_regclass('public.line_link_codes') IS NULL THEN
    RAISE EXCEPTION '找不到 line_link_codes：line_links.sql 還沒執行';
  END IF;

  -- 拿掉 source_table 上現有的 CHECK（名字可能不是預設的，所以用定義去找）
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%source_table%'
  LOOP
    EXECUTE format('ALTER TABLE public.line_link_codes DROP CONSTRAINT %I', c.conname);
  END LOOP;

  ALTER TABLE public.line_link_codes ADD CONSTRAINT line_link_codes_source_table_check CHECK (source_table IN
    ('bookings', 'lamp_registrations', 'blessing_registrations', 'donations', 'fahui_registrations',
     'urgent_prayers', 'volunteer_registrations'));

  -- 自我檢查：只剩一條、而且七張表都在
  SELECT pg_get_constraintdef(oid) INTO def FROM pg_constraint
  WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%source_table%';
  IF (SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
        AND pg_get_constraintdef(oid) LIKE '%source_table%') <> 1
     OR def NOT LIKE '%urgent_prayers%' OR def NOT LIKE '%volunteer_registrations%' OR def NOT LIKE '%fahui_registrations%' THEN
    RAISE EXCEPTION '檢查失敗：%', def;
  END IF;
END $$;

-- 預期：1 列，ok = true
SELECT pg_get_constraintdef(oid) LIKE '%urgent_prayers%'
   AND pg_get_constraintdef(oid) LIKE '%volunteer_registrations%' AS ok,
       conname
FROM pg_constraint
WHERE conrelid = 'public.line_link_codes'::regclass AND contype = 'c'
  AND pg_get_constraintdef(oid) LIKE '%source_table%';
