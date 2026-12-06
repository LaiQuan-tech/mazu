-- 還原 photo_memories.sql。會失去：後台改過的說明、排序與上傳的照片紀錄（storage 裡的圖檔不會被刪）。
-- 前台讀不到這張表時會退回程式內建的 15 張，不會開天窗。
DROP TABLE IF EXISTS public.photo_memories;
SELECT to_regclass('public.photo_memories') AS 表_應為空;
