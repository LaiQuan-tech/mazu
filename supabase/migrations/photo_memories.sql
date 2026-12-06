-- 和聖壇的足跡（首頁曬衣繩的照片與說明，2026-12-06）
-- 廟方：「後台幫我建上這些照片與文字的功能」。一列＝繩上的一張照片。
-- 請在 Supabase Dashboard > SQL Editor 執行此檔案（可重複執行；已有資料就不再帶入）。
--
-- image_path 兩種寫法：
--   /memories/xxx.jpg      → 網站內建的照片（public/memories/，這次帶入的 15 張）
--   memories/1733xxxx.jpg  → 後台上傳的，在 site-images bucket（前台經 /si/ 代理）
-- caption 是小編排好的文字，換行照存；前台只在這些換行處換行、標點不顯示（見 components/PhotoMemories.tsx）。
-- 照片裡是信眾與志工本人，但本來就是要公開在首頁的；沒有電話、地址等個資。
--
-- 狀態：已執行 2026-12-06（以 anon 讀回 15 筆確認）。同日廟方改了順序，另以一段 UPDATE 調整 sort_order（見 docs/handbook/media.md）

CREATE TABLE IF NOT EXISTS public.photo_memories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  image_path  TEXT NOT NULL,
  caption     TEXT NOT NULL DEFAULT '',
  is_visible  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS photo_memories_order_idx ON public.photo_memories (sort_order);

ALTER TABLE public.photo_memories ENABLE ROW LEVEL SECURITY;

-- 訪客只讀得到「顯示中」的照片
DROP POLICY IF EXISTS "public_read_photo_memories" ON public.photo_memories;
CREATE POLICY "public_read_photo_memories" ON public.photo_memories
  FOR SELECT TO anon, authenticated USING (is_visible = TRUE);

-- 管理員可讀全部（含隱藏的）並增刪改
DROP POLICY IF EXISTS "admin_all_photo_memories" ON public.photo_memories;
CREATE POLICY "admin_all_photo_memories" ON public.photo_memories
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 帶入目前首頁繩上的 15 張（順序＝廟方口述的第 1～15 張；說明已拿掉標點）
INSERT INTO public.photo_memories (sort_order, image_path, caption, is_visible)
SELECT * FROM (VALUES
  (0, '/memories/past-1.jpg', E'照片裡的人慢慢老去\n守護的信念卻一代一代留下', TRUE),
  (1, '/memories/charity-1.jpg', E'幹部們凝聚每一份善念將愛化作實際行動\n大家一起到社區發愛心物資　齊心做公益', TRUE),
  (2, '/memories/more-3.jpg', E'相同的信仰牽起彼此　義子女齊聚\n讓這份福氣與愛長存', TRUE),
  (3, '/memories/island-1.jpg', E'揹著媽祖環島\n扛起的不是重量而是信仰\n每一步都是對土地最溫柔的守護', TRUE),
  (4, '/memories/past-2.jpg', E'民國73年創立　前身聖鳳壇\n主祀開基天上二聖母\n慈悲濟世　護佑地方', TRUE),
  (5, '/memories/more-1.jpg', E'傳承的不只是科儀\n更是一份敬天惜福的心', TRUE),
  (6, '/memories/charity-2.jpg', E'送物資到毛小孩之家\n將每一份善心大德的愛分享出去讓善循環', TRUE),
  (7, '/memories/island-2.jpg', E'副壇主抱著二媽初次渡海\n迎風笑看浪花在乘風破浪中感受守護彼此的安穩力量', TRUE),
  (8, '/memories/past-3.jpg', E'信仰教會我們慈悲\n而慈悲　是願意溫柔地靠近每一個人', TRUE),
  (9, '/memories/more-2.jpg', E'一雙溫暖的手承接了歲月的虔誠\n讓信仰的香火在笑容裡代代相傳', TRUE),
  (10, '/memories/charity-3.jpg', E'2026年亞特盃心智障礙運動會\n熱血的一天　在這場運動會並肩一起\n將愛與溫暖傳遞給每位天使勇者', TRUE),
  (11, '/memories/island-3.jpg', E'2025年環島\n我們與二媽在武嶺', TRUE),
  (12, '/memories/past-4.jpg', E'願初心不變善緣相傳\n兩代守護\n讓這份信念與香火延續不息', TRUE),
  (13, '/memories/more-4.jpg', E'濟公師父\n笑看紅塵煩惱散\n一扇清風拂心安　隨緣自在皆歡喜', TRUE),
  (14, '/memories/charity-4.jpg', E'感謝書子老師無私分享ESG 環保課題\n從認識到實踐　讓環保不只是口號\n而是生活中的每一份用心', TRUE)
) AS seed(sort_order, image_path, caption, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM public.photo_memories);

-- 確認：應該 15 張、全部顯示中、2 條政策
SELECT
  (SELECT count(*) FROM public.photo_memories) AS 照片張數,
  (SELECT count(*) FROM public.photo_memories WHERE is_visible) AS 顯示中,
  (SELECT count(*) FROM pg_policies WHERE tablename = 'photo_memories') AS 政策;
