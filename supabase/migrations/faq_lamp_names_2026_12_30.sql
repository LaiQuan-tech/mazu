-- 2026-12-30 廟方：點燈燈名統一用「太歲燈、光明燈、財利燈、專屬神明燈」（跟 lamp_service_configs 一樣）
-- 首頁常見問題（faq_items）那題原本寫長名。狀態：正式資料庫已執行（2026-12-30，自檢點燈那題已是短名）
BEGIN;
SET LOCAL lock_timeout = '5s';
UPDATE public.faq_items
SET updated_at = now(), answer = replace(replace(replace(replace(answer,
      '太歲祈安燈', '太歲燈'), '光明前程祈福燈', '光明燈'), '財源廣進財利燈', '財利燈'), '本命神明祈願燈', '專屬神明燈')
WHERE answer ~ '太歲祈安燈|光明前程祈福燈|財源廣進財利燈|本命神明祈願燈';
COMMIT;
SELECT question, answer FROM public.faq_items WHERE answer LIKE '%燈%';
