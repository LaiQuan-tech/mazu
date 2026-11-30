-- 天上聖母經「ㄨ血書」→「乂血書」（2026-11-30 已執行，廟方：原本誤打成注音符號 U+3128，正確是「乂」U+4E42）
-- 改三處：全文（site_settings.scripture_full_text）、第 39 段經文與解說（scripture_verses）。
-- 每處的注音「ㄨ」數量要剛好對上才改，對不上就整批不動。可重跑：改過之後數量是 0，會直接擋下。
DO $$
DECLARE nfull int; nverse int; nann int;
BEGIN
  SELECT length(value) - length(replace(value, 'ㄨ', '')) INTO nfull FROM public.site_settings WHERE key = 'scripture_full_text';
  SELECT sum(length(verse) - length(replace(verse, 'ㄨ', ''))), sum(length(coalesce(annotation, '')) - length(replace(coalesce(annotation, ''), 'ㄨ', '')))
    INTO nverse, nann FROM public.scripture_verses;
  IF nfull IS DISTINCT FROM 1 OR nverse IS DISTINCT FROM 1 OR nann IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '注音ㄨ 的數量與預期不同（全文 %、經文 %、解說 %，預期各 1），全部不改', nfull, nverse, nann;
  END IF;
  UPDATE public.site_settings SET value = replace(value, 'ㄨ血書', '乂血書') WHERE key = 'scripture_full_text';
  UPDATE public.scripture_verses SET verse = replace(verse, 'ㄨ', '乂'), annotation = replace(annotation, 'ㄨ', '乂')
   WHERE section_number = 39;
END $$;

SELECT
  (SELECT strpos(value, '乂血書') > 0 FROM public.site_settings WHERE key = 'scripture_full_text') AS 全文已改,
  (SELECT count(*) FROM public.scripture_verses WHERE verse LIKE '%乂血書%') AS 經文應為1,
  (SELECT count(*) FROM public.scripture_verses WHERE annotation LIKE '%乂，是刺%') AS 解說應為1,
  (SELECT count(*) FROM public.scripture_verses WHERE verse LIKE '%ㄨ%' OR annotation LIKE '%ㄨ%')
   + (SELECT count(*) FROM public.site_settings WHERE key = 'scripture_full_text' AND value LIKE '%ㄨ%') AS 剩餘注音應為0;

-- 還原（只有確定要改回去才跑）：
-- UPDATE public.site_settings SET value = replace(value, '乂血書', 'ㄨ血書') WHERE key = 'scripture_full_text';
-- UPDATE public.scripture_verses SET verse = replace(verse, '乂', 'ㄨ'), annotation = replace(annotation, '乂', 'ㄨ') WHERE section_number = 39;
