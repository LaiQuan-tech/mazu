-- 已執行 2026-12-23（結果 6、2、2、3、1、0、0）
-- 文案去 AI 感＋點燈公告改丁未年、拿掉 emoji＋神尊兩處錯字（2026-12-23，廟方：「都依你建議修改」）
-- 先備份到 backup schema（不在 API 上，anon 讀不到）；每一句 UPDATE 都限定「內容還是 12/23 抓到的那一版」，
-- 有人在那之後從後台改過就不會被蓋掉（回傳 0 列）。
-- 還原：UPDATE public.表 t SET 欄=b.欄 FROM backup.表_20261223 b WHERE t.id=b.id;
BEGIN;
CREATE SCHEMA IF NOT EXISTS backup;
REVOKE ALL ON SCHEMA backup FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS backup.about_sections_20261223 AS SELECT * FROM public.about_sections WHERE id IN ('db550905-4d2d-4adf-b31f-2767fc4b9541','1ee41754-7b53-44b9-9c5e-d64926f317fa','9a82e504-d54c-41b7-8738-557f01923b54','9ccace2e-fdbc-4ec3-8188-3b2b1b87b8e7','c8314e81-0ce7-40f5-aacd-c899c1779095','a0872696-9359-4aba-95ac-1806678112ad');
CREATE TABLE IF NOT EXISTS backup.relocation_plans_20261223 AS SELECT * FROM public.relocation_plans WHERE id IN ('7dee4223-7f47-4241-8d72-65763f46362d','c75b2030-a29a-4109-b953-2b78a1a8f11e');
CREATE TABLE IF NOT EXISTS backup.bulletins_20261223 AS SELECT * FROM public.bulletins WHERE id IN ('f7c9d0ed-caa9-40c3-b02d-4edb10a5c848','7bc7b8e9-4d21-4066-8169-8d086b17f1c5');
CREATE TABLE IF NOT EXISTS backup.site_settings_20261223 AS SELECT * FROM public.site_settings WHERE key = 'relocation_home_body';
CREATE TABLE IF NOT EXISTS backup.deities_20261223 AS SELECT * FROM public.deities WHERE id IN ('7b004c6d-da10-4e26-ab51-f184fa741025','8a53094d-7425-458f-bda3-74501be1f109','7aedc491-7bae-48ae-8526-9f5980dcc73f');

UPDATE public.about_sections SET heading = $t$四十年，交棒給下一代$t$, body = $t$回首這四十年，從最初的一份善念，到四位善心地主無償提供土地；從上一代數十年默默付出，到下一代承接責任。
四十年走下來，我們知道一間廟能走得久，靠的是人：有人把善留下來，有人把責任接下來，也有信眾一直陪著。
我們希望和聖壇像個家，來過的人，還會想再回來。$t$, updated_at = now()
  WHERE id = 'db550905-4d2d-4adf-b31f-2767fc4b9541' AND updated_at = '2026-08-09T07:53:50.999+00:00'::timestamptz;
UPDATE public.about_sections SET body = $t$遷壇以後，由老壇主之女王雀真執掌乩務，為信眾消災祈福、指引迷津，以實際行動陪伴信眾走過人生重要的時刻。
民國 102 年，和聖壇創壇三十週年，本壇盛大舉辦媽祖遶境慶典。全程繞境約十公里，平安餐開設近百桌，全程超過五百位以上信眾共同參與。
對和聖壇來說，那一天就像三十年後的一場大團圓。$t$, updated_at = now()
  WHERE id = '1ee41754-7b53-44b9-9c5e-d64926f317fa' AND updated_at = '2026-08-09T08:00:03.033+00:00'::timestamptz;
UPDATE public.about_sections SET body = $t$民國 108 年，受到新冠疫情影響，全國宗教活動受到限制，和聖壇的壇務也因此停擺三年。這段時間我們更加體會到一份信仰如果要走得長久，除了有人相信，更需要有人願意承擔。
民國 111 年，王雀真之子王順文決定承擔起這份責任，正式接下和聖壇使命。接手之後，和聖壇開始用網站、LINE 和社群跟大家分享，讓年輕一輩也有機會認識媽祖。$t$, updated_at = now()
  WHERE id = '9a82e504-d54c-41b7-8738-557f01923b54' AND updated_at = '2026-08-09T08:16:14.674+00:00'::timestamptz;
UPDATE public.about_sections SET body = $t$這些年，和聖壇陪著信眾走過人生的重要時刻。廟可以搬，我們想留下來的，是這份善念，和一個大家有事會想回來的家。$t$, updated_at = now()
  WHERE id = '9ccace2e-fdbc-4ec3-8188-3b2b1b87b8e7' AND updated_at = '2026-08-09T10:56:44.025+00:00'::timestamptz;
UPDATE public.about_sections SET body = $t$近四十年來，和聖壇一路走來，始終心懷感恩。當年有四位善心地主無償提供土地，讓天上聖母得以安座弘法，信眾也有了一個可以安心來拜的地方。

隨著時間推移，土地歷經世代繼承，目前已由二十餘位繼承人共同持有，其中部分持分因個人債務進入法院拍賣程序，使道場未來的使用充滿不確定性。道場以後還能不能用，誰也說不準，所以我們決定替媽祖找一個長久的新家。$t$, updated_at = now()
  WHERE id = 'c8314e81-0ce7-40f5-aacd-c899c1779095' AND updated_at = '2026-08-10T16:25:55.862+00:00'::timestamptz;
UPDATE public.about_sections SET heading = $t$先走一圈台灣，再來找新家$t$, body = $t$因此，在規劃遷址之前，我們選擇先走一段學習的路。副壇主王順文背天上聖母神尊，共同完成五十六天環臺祈福，走遍臺灣本島及五個離島，參拜一百一十間宮廟，取得八十七方宮印。這一趟除了參香祈福，也是去看各地宮廟怎麼辦事、怎麼安排道場，給未來的新道場做參考。

搬家需要大家幫忙。可以每月護持，也可以一次護持，方案就在下面。$t$, updated_at = now()
  WHERE id = 'a0872696-9359-4aba-95ac-1806678112ad' AND updated_at = '2026-08-09T10:38:29.953+00:00'::timestamptz;
UPDATE public.relocation_plans SET intro = $t$每月固定護持和聖壇遷址，金額依自己的能力選。

不論選哪一個金額，護持內容都一樣。$t$, updated_at = now()
  WHERE id = '7dee4223-7f47-4241-8d72-65763f46362d' AND updated_at = '2026-08-09T12:40:22.335+00:00'::timestamptz;
UPDATE public.relocation_plans SET intro = $t$一次護持和聖壇遷址建設，金額依自己的能力選。

各級的護持內容見下表。$t$, updated_at = now()
  WHERE id = 'c75b2030-a29a-4109-b953-2b78a1a8f11e' AND updated_at = '2026-08-09T12:40:28.834+00:00'::timestamptz;
UPDATE public.bulletins SET content = $t$2027 年 1 月 3 日至 1 月 24 日，台北和聖壇要騎單車環島 22 天。

從和聖壇出發，順時針繞台灣一圈，沿路到 47 間宮廟參拜、交流。

途中會停下來淨灘：1/10 台南台江國家公園、1/23 基隆和平島，免費參加，歡迎報名當志工：
https://heshengtan.tw/beach-cleanup

一路祈求風調雨順、國泰民安，把媽祖的平安帶到台灣各地。

完整環島路線與每日行程：
https://heshengtan.tw/island-tour

※ 實際行程可能依天候及路況調整，請以和聖壇最新公告為準。

台北和聖壇 敬啟$t$, updated_at = now()
  WHERE id = 'f7c9d0ed-caa9-40c3-b02d-4edb10a5c848' AND updated_at = '2026-12-18T21:34:41.322+00:00'::timestamptz;
UPDATE public.bulletins SET content = $t$光明燈
一燈照破前途暗，心定路明步步穩

點一盞光明燈，祈求聖母庇佑，新的一年前途光明、平安順利。
點燈費用：300 元／盞


太歲燈
安奉太歲，化解流年沖犯

每年犯太歲的生肖不同。安奉太歲燈，祈求太歲星君護佑，新的一年少些阻礙、平安順遂。

丁未年犯太歲生肖
肖羊｜值太歲
肖牛｜沖太歲、刑太歲
肖鼠｜害太歲
肖狗｜破太歲、刑太歲

沒有犯太歲的生肖，也可以安奉太歲燈，祈求流年平安。
點燈費用：300 元／盞


財利燈
正財穩聚偏財順遂，財路清明福祿自來

祈求聖母庇佑，工作收入穩定、事業順利，不破財、不漏財。
點燈費用：500 元／盞


專屬神明燈
一燈結緣通神意，心誠祈願自相應

事業、財運、健康、家庭，想請哪一尊神明護佑，就點那一尊的燈。報名時選一尊神明。
點燈費用：1,200 元／盞$t$, updated_at = now()
  WHERE id = '7bc7b8e9-4d21-4066-8169-8d086b17f1c5' AND updated_at = '2026-11-17T08:42:45.301+00:00'::timestamptz;
UPDATE public.deities SET description = $t$民國115年，和聖壇恭請「太乙救苦天尊」聖駕親臨中元普渡，拔渡幽冥、廣施甘露，仰仗天尊大悲願力，共祈陰超陽泰、境內平安。$t$, updated_at = now()
  WHERE id = '7b004c6d-da10-4e26-ab51-f184fa741025' AND updated_at = '2026-11-09T18:49:58.108+00:00'::timestamptz;
UPDATE public.deities SET description = $t$觀世音菩薩為大慈大悲、救苦救難之化身。凡眾生遭逢苦難，一心稱念其名號，即尋聲救苦、親臨解救。菩薩廣設方便、隨類化身親近人間，護佑眾生。$t$, updated_at = now()
  WHERE id = '8a53094d-7425-458f-bda3-74501be1f109' AND updated_at = '2026-09-01T17:37:15.4+00:00'::timestamptz;
UPDATE public.deities SET is_visible = false, updated_at = now()
  WHERE id = '7aedc491-7bae-48ae-8526-9f5980dcc73f' AND updated_at = '2026-09-20T12:26:51.118+00:00'::timestamptz;

-- 首頁「幫媽祖搬家」那段（後台遷址募款可改）
UPDATE public.site_settings SET value = $t$和聖壇在晉江街快四十年了。

道場的土地有了變數，我們要替媽祖找一個長久的新家。

搬家需要大家幫忙，邀請您一起護持。$t$, updated_at = now()
  WHERE key = 'relocation_home_body' AND updated_at = '2026-12-06T18:37:56.148+00:00'::timestamptz;

COMMIT;

-- 檢查（應該是 6、2、2、3、1、0、0）
SELECT (SELECT count(*) FROM public.about_sections WHERE updated_at > now() - interval '10 minutes') AS 段落,
       (SELECT count(*) FROM public.relocation_plans WHERE updated_at > now() - interval '10 minutes') AS 方案,
       (SELECT count(*) FROM public.bulletins WHERE updated_at > now() - interval '10 minutes') AS 公告,
       (SELECT count(*) FROM public.deities WHERE updated_at > now() - interval '10 minutes') AS 神尊,
       (SELECT count(*) FROM public.site_settings WHERE key = 'relocation_home_body' AND updated_at > now() - interval '10 minutes') AS 首頁遷址,
       (SELECT count(*) FROM public.bulletins WHERE content ~ '[\U0001F300-\U0001FAFF\u2728\u2B50]') AS 剩下的emoji,
       (SELECT count(*) FROM public.about_sections WHERE body LIKE '%不只是%') AS 剩下的不只是;
