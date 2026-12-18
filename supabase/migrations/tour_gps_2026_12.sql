-- ═══════════════════════════════════════════════════════════════════
-- 2027 承心環島：保母車 GPS（2026-12-17 廟方：「經討論後還是要做」；原本 12/14 是「打卡就好」，打卡保留當備援）
-- 狀態：正式資料庫已執行（2026-12-17，自檢 51／64／true／0／0／三支對外函式，相符）。之後本檔的 tour_gps_push／tour_gps_view 又改過，正式庫已另外執行 tour_gps_fix_2026_12.sql（2026-12-17 廟方查函式內容確認是新版）。前置：tour_live_2026_12.sql、app_secrets.sql 已執行。**不要再重跑**：會把站點洗回最初 51 站，試車資料、笨港口港口宮改名、大安媽祖文化園區都會不見。
--
-- 手機（OwnTracks）→ /api/tour-gps（api/keepalive.ts）→ tour_gps_push(密碼, …) → tour_gps_points
-- 對外只有 get_tour_gps()：**15 分鐘前**在「哪兩站之間、走了幾成」。**經緯度永遠不對外**；05:00–20:00 以外、
-- 按了「今日行程結束」、早上離開住宿點 2 公里以內、停在宮廟以外的地方超過 10 分鐘、走完當天最後一站之後，一律回 null（住宿與信眾家不能被看出來）。
-- 原始位置 3 天後刪除（push 時順手刪、keepalive 每天也刪一次）。
-- tour_gps_stops 的座標：廟方試算表的地圖連結＋Google 地圖；**高雄皇天慈惠堂查無資料，暫用美術館車站、半徑 800m，待廟方給地址**。
-- ═══════════════════════════════════════════════════════════════════
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN RAISE EXCEPTION 'public.is_admin() 不存在，停止'; END IF;
  IF to_regclass('public.tour_checkins') IS NULL THEN RAISE EXCEPTION 'tour_checkins 不存在，請先執行 tour_live_2026_12.sql'; END IF;
  IF to_regclass('public.app_secrets') IS NULL THEN RAISE EXCEPTION 'app_secrets 不存在，停止'; END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.tour_gps_stops (
  day date NOT NULL, seq integer NOT NULL, name text NOT NULL,
  lat double precision NOT NULL, lon double precision NOT NULL, radius_m integer NOT NULL DEFAULT 300,
  PRIMARY KEY (day, seq)
);
CREATE TABLE IF NOT EXISTS public.tour_gps_points (
  at          timestamptz PRIMARY KEY,
  day         date NOT NULL,
  lat         double precision NOT NULL,
  lon         double precision NOT NULL,
  acc         integer,
  batt        integer,
  seq         integer NOT NULL DEFAULT 0,   -- 當天已經到過第幾站（0＝還沒到第一站）
  near        integer,                      -- 現在在第幾站的範圍內
  near_since  timestamptz,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tour_gps_points_day_idx ON public.tour_gps_points (day, at DESC);
ALTER TABLE public.tour_gps_stops  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_gps_points ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tour_gps_stops, public.tour_gps_points FROM PUBLIC, anon, authenticated;

DELETE FROM public.tour_gps_stops WHERE true;
INSERT INTO public.tour_gps_stops (day, seq, name, lat, lon, radius_m) VALUES
  ('2027-01-03', 1, '台北和聖壇', 25.023522, 121.523405, 300),
  ('2027-01-03', 2, '宜蘭三清宮', 24.639433, 121.730861, 300),
  ('2027-01-04', 1, '花蓮聖地慈惠堂總堂', 23.977765, 121.585872, 300),
  ('2027-01-04', 2, '花蓮勝安宮', 23.977904, 121.586703, 300),
  ('2027-01-04', 3, '花蓮吉安華榮慈惠堂', 23.939886, 121.588462, 300),
  ('2027-01-05', 1, '玉里媽祖宮', 23.359487, 121.323981, 300),
  ('2027-01-06', 1, '台東東海龍門天聖宮', 22.745018, 121.144036, 300),
  ('2027-01-07', 1, '楓港紫竹林龍峰寺', 22.183526, 120.705478, 300),
  ('2027-01-07', 2, '車城福安宮', 22.070944, 120.710889, 300),
  ('2027-01-08', 1, '高雄瑤天慈惠堂', 22.635267, 120.324130, 300),
  ('2027-01-08', 2, '高雄皇天慈惠堂', 22.652104, 120.281527, 800),
  ('2027-01-09', 1, '小南城隍廟', 22.985546, 120.210883, 300),
  ('2027-01-09', 2, '臺南開基玉皇宮', 22.999952, 120.206922, 300),
  ('2027-01-09', 3, '鹿耳門天后宮', 23.037210, 120.124458, 300),
  ('2027-01-10', 1, '台江國家公園淨灘', 23.002339, 120.138684, 400),
  ('2027-01-10', 2, '新營太子宮', 23.295232, 120.274572, 300),
  ('2027-01-11', 1, '朴子配天宮', 23.467884, 120.245227, 300),
  ('2027-01-11', 2, '嘉義菜園仔遊天宮', 23.475421, 120.441667, 300),
  ('2027-01-11', 3, '月眉潭九天宮', 23.519991, 120.349033, 300),
  ('2027-01-11', 4, '北港武德宮', 23.580920, 120.299156, 300),
  ('2027-01-11', 5, '北港朝天宮', 23.568096, 120.304695, 300),
  ('2027-01-12', 1, '蕃薯厝順天宮', 23.541335, 120.223775, 300),
  ('2027-01-12', 2, '笨港港口宮', 23.495697, 120.185861, 300),
  ('2027-01-12', 3, '下寮仔順寮宮', 23.631736, 120.164671, 300),
  ('2027-01-12', 4, '三條崙海清宮', 23.656925, 120.153461, 300),
  ('2027-01-13', 1, '四湖參天宮', 23.639504, 120.226473, 300),
  ('2027-01-13', 2, '麥寮拱範宮', 23.748255, 120.255592, 300),
  ('2027-01-14', 1, '土庫順天宮', 23.676438, 120.390708, 300),
  ('2027-01-14', 2, '西螺新社新天宮', 23.789595, 120.450007, 300),
  ('2027-01-15', 1, '竹塘慈航宮', 23.855677, 120.427657, 300),
  ('2027-01-15', 2, '彰化寶濟宮', 24.086793, 120.580378, 300),
  ('2027-01-15', 3, '彰化南瑤宮', 24.067687, 120.538547, 300),
  ('2027-01-16', 1, '鹿港天后宮', 24.059307, 120.431441, 300),
  ('2027-01-16', 2, '和美普道院', 24.101815, 120.492355, 300),
  ('2027-01-16', 3, '彰化天后三聖宮', 24.098440, 120.537940, 300),
  ('2027-01-16', 4, '無極龍華慈惠堂', 24.121050, 120.489289, 300),
  ('2027-01-17', 1, '東女慈聖宮', 24.090627, 120.630247, 300),
  ('2027-01-17', 2, '烏日聖母宮', 24.108030, 120.599036, 300),
  ('2027-01-17', 3, '梧棲鴨母寮永天宮', 24.224970, 120.533950, 300),
  ('2027-01-18', 1, '山邊媽祖宮', 24.586624, 120.715092, 300),
  ('2027-01-18', 2, '白沙屯拱天宮', 24.571432, 120.709218, 300),
  ('2027-01-19', 1, '香山財神廟', 24.767706, 120.918297, 300),
  ('2027-01-19', 2, '新竹天后宮', 24.808350, 120.981287, 300),
  ('2027-01-19', 3, '華懿慈馨閣', 24.728994, 121.100935, 300),
  ('2027-01-20', 1, '桃園八德廣興慈惠堂', 24.981049, 121.281021, 300),
  ('2027-01-21', 1, '三重玉京真法堂', 25.063589, 121.486806, 300),
  ('2027-01-22', 1, '新店靈山媽祖廟', 24.959032, 121.580698, 300),
  ('2027-01-23', 1, '和平島淨灘', 25.158229, 121.767786, 400),
  ('2027-01-23', 2, '社寮天后宮', 25.155836, 121.766588, 300),
  ('2027-01-24', 1, '台北金環太子宮', 25.071869, 121.655576, 300),
  ('2027-01-24', 2, '台北和聖壇', 25.023522, 121.523405, 300);

-- 手機用的密碼：資料庫自己產生，只有後台管理員看得到
INSERT INTO public.app_secrets (key, value)
VALUES ('tour_gps_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.tour_gps_dist(a double precision, b double precision, c double precision, d double precision)
RETURNS double precision LANGUAGE sql IMMUTABLE AS $$
  SELECT sqrt(power((a - c) * 111200, 2) + power((b - d) * 111200 * cos(radians((a + c) / 2)), 2));
$$;

-- 收位置。回傳 ok／ignored；密碼不對丟例外
CREATE OR REPLACE FUNCTION public.tour_gps_push(p_key text, p_at timestamptz, p_lat double precision, p_lon double precision,
  p_acc integer DEFAULT NULL, p_batt integer DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_day date; v_prev public.tour_gps_points; v_f0 public.tour_gps_points; v_seq integer; v_near integer; v_since timestamptz; v_moved boolean;
BEGIN
  IF p_key IS NULL OR NOT EXISTS (SELECT 1 FROM public.app_secrets WHERE key = 'tour_gps_key' AND value = p_key) THEN
    RAISE EXCEPTION 'bad key' USING ERRCODE = '28000';
  END IF;
  -- 太舊、未來、誤差太大、不在台灣：收下但不用（回錯誤的話手機會一直重送）
  IF p_at IS NULL OR p_lat IS NULL OR p_lon IS NULL OR p_at > now() + interval '5 minutes' OR p_at < now() - interval '24 hours'
     OR COALESCE(p_acc, 0) > 100 OR p_lat NOT BETWEEN 21.5 AND 25.6 OR p_lon NOT BETWEEN 119 AND 122.5 THEN
    RETURN 'ignored';
  END IF;
  v_day := (p_at AT TIME ZONE 'Asia/Taipei')::date;
  SELECT * INTO v_prev FROM public.tour_gps_points WHERE day = v_day AND at < p_at ORDER BY at DESC LIMIT 1;
  v_seq := COALESCE(v_prev.seq, 0);
  -- 在同一站範圍內待滿 3 分鐘才算到過（路過、等紅燈不算）。手機停著不動時可能不回報，離開時那一筆也會補算
  IF v_prev.near IS NOT NULL AND p_at - v_prev.near_since >= interval '3 minutes' THEN v_seq := greatest(v_seq, v_prev.near); END IF;
  -- 還在住宿點附近時只認下一站：住宿剛好在後面某一站旁邊，不可以把前面的站都跳過
  SELECT * INTO v_f0 FROM public.tour_gps_points WHERE day = v_day ORDER BY at LIMIT 1;
  v_moved := v_f0.at IS NOT NULL AND EXISTS (SELECT 1 FROM public.tour_gps_points q WHERE q.day = v_day AND public.tour_gps_dist(v_f0.lat, v_f0.lon, q.lat, q.lon) >= 2000);
  SELECT s.seq INTO v_near FROM public.tour_gps_stops s
   WHERE s.day = v_day AND s.seq >= v_seq AND (v_moved OR s.seq <= v_seq + 1) AND public.tour_gps_dist(s.lat, s.lon, p_lat, p_lon) <= s.radius_m
   ORDER BY public.tour_gps_dist(s.lat, s.lon, p_lat, p_lon) LIMIT 1;
  IF v_near IS NOT NULL THEN v_since := CASE WHEN v_prev.near = v_near THEN v_prev.near_since ELSE p_at END; END IF;
  INSERT INTO public.tour_gps_points (at, day, lat, lon, acc, batt, seq, near, near_since)
  VALUES (p_at, v_day, p_lat, p_lon, p_acc, p_batt, v_seq, v_near, v_since) ON CONFLICT (at) DO NOTHING;
  DELETE FROM public.tour_gps_points WHERE at < now() - interval '3 days';
  RETURN 'ok';
END $$;

-- 對外顯示的內容。p_now 只為了測試能指定時間，這支不開放呼叫
CREATE OR REPLACE FUNCTION public.tour_gps_view(p_now timestamptz) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public AS $$
DECLARE v_day date := (p_now AT TIME ZONE 'Asia/Taipei')::date; v_cut timestamptz := p_now - interval '15 minutes';
  p public.tour_gps_points; f0 public.tour_gps_points; a public.tour_gps_stops; b public.tour_gps_stops;
  c_stop text; c_at timestamptz; c_seq integer; s integer; da double precision; db double precision;
BEGIN
  IF (p_now AT TIME ZONE 'Asia/Taipei')::time NOT BETWEEN '05:00' AND '20:00' THEN RETURN NULL; END IF;
  SELECT * INTO p FROM public.tour_gps_points WHERE day = v_day AND at <= v_cut ORDER BY at DESC LIMIT 1;
  IF NOT FOUND OR (p.at AT TIME ZONE 'Asia/Taipei')::time < '05:00' THEN RETURN NULL; END IF;
  -- 太久沒更新就不顯示；停在宮廟時手機本來就少回報，放寬到 4 小時
  IF p.at < v_cut - (CASE WHEN p.near IS NULL THEN interval '1 hour' ELSE interval '4 hours' END) THEN RETURN NULL; END IF;
  SELECT c.stop_name, c.checked_at INTO c_stop, c_at FROM public.tour_checkins c
   WHERE (c.checked_at AT TIME ZONE 'Asia/Taipei')::date = v_day AND c.checked_at <= p_now ORDER BY c.checked_at DESC LIMIT 1;
  IF c_stop = '__end__' THEN RETURN NULL; END IF;
  SELECT x.seq INTO c_seq FROM public.tour_gps_stops x WHERE x.day = v_day AND x.name = c_stop;
  -- 打卡比這筆位置新、而且比較前面：以打卡為準
  IF c_seq IS NOT NULL AND c_at >= p.at AND c_seq >= COALESCE(p.near, p.seq) THEN RETURN NULL; END IF;
  -- 早上從住宿點出發：當天曾經離開第一個位置 2 公里以上才開始顯示（放在「在某站附近」之前，住宿可能就在廟旁邊）
  SELECT * INTO f0 FROM public.tour_gps_points WHERE day = v_day ORDER BY at LIMIT 1;
  IF NOT EXISTS (SELECT 1 FROM public.tour_gps_points q WHERE q.day = v_day AND q.at <= p.at AND public.tour_gps_dist(f0.lat, f0.lon, q.lat, q.lon) >= 2000) THEN RETURN NULL; END IF;
  -- 不在任何一站附近卻停著（信眾家、住宿、午餐）：10 分鐘內沒離開 300 公尺，或 20 分鐘沒有新位置，就不顯示
  IF p.near IS NULL AND (p.at < v_cut - interval '20 minutes'
     OR (EXISTS (SELECT 1 FROM public.tour_gps_points q WHERE q.day = v_day AND q.at <= p.at - interval '10 minutes')
         AND NOT EXISTS (SELECT 1 FROM public.tour_gps_points q WHERE q.day = v_day AND q.at <= p.at
           AND q.at >= (SELECT max(r.at) FROM public.tour_gps_points r WHERE r.day = v_day AND r.at <= p.at - interval '10 minutes')
           AND public.tour_gps_dist(q.lat, q.lon, p.lat, p.lon) > 300))) THEN RETURN NULL; END IF;
  IF p.near IS NOT NULL AND p.near >= COALESCE(c_seq, 0) THEN
    SELECT * INTO a FROM public.tour_gps_stops WHERE day = v_day AND seq = p.near;
    RETURN json_build_object('near', a.name, 'at', date_trunc('minute', p.at));
  END IF;
  s := greatest(p.seq, COALESCE(c_seq, 0));
  SELECT * INTO b FROM public.tour_gps_stops WHERE day = v_day AND seq = s + 1;
  IF NOT FOUND THEN RETURN NULL; END IF;   -- 當天最後一站走完（接下來是去住宿），或今天沒有行程
  IF s = 0 THEN
    SELECT * INTO a FROM public.tour_gps_stops WHERE day = v_day - 1 ORDER BY day DESC, seq DESC LIMIT 1;
  ELSE
    SELECT * INTO a FROM public.tour_gps_stops WHERE day = v_day AND seq = s;
  END IF;
  IF a.name IS NULL THEN RETURN NULL; END IF;
  -- 當天最後一站：已經到過 1.5 公里內又離開＝去過了只是沒記到（停得遠、停不久），接下來是去住宿
  IF NOT EXISTS (SELECT 1 FROM public.tour_gps_stops x WHERE x.day = v_day AND x.seq > b.seq)
     AND public.tour_gps_dist(b.lat, b.lon, p.lat, p.lon) > 1500
     AND EXISTS (SELECT 1 FROM public.tour_gps_points q WHERE q.day = v_day AND q.at < p.at AND q.seq >= p.seq AND public.tour_gps_dist(b.lat, b.lon, q.lat, q.lon) <= 1500)
     THEN RETURN NULL; END IF;
  da := public.tour_gps_dist(a.lat, a.lon, p.lat, p.lon); db := public.tour_gps_dist(b.lat, b.lon, p.lat, p.lon);
  RETURN json_build_object('from', a.name, 'to', b.name,
    'f', least(0.95, greatest(0.05, round((da / NULLIF(da + db, 0) * 20)::numeric) / 20)), 'at', date_trunc('minute', p.at));
END $$;

CREATE OR REPLACE FUNCTION public.get_tour_gps() RETURNS json
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$ SELECT public.tour_gps_view(now()); $$;

-- 後台：即時狀態（不延遲）、手機設定用的密碼
CREATE OR REPLACE FUNCTION public.tour_gps_status() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public AS $$
DECLARE p public.tour_gps_points;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以查看'; END IF;
  SELECT * INTO p FROM public.tour_gps_points ORDER BY at DESC LIMIT 1;
  RETURN json_build_object(
    'key', (SELECT value FROM public.app_secrets WHERE key = 'tour_gps_key'),
    'total', (SELECT count(*) FROM public.tour_gps_points),
    'last', CASE WHEN p.at IS NULL THEN NULL ELSE json_build_object('at', p.at, 'acc', p.acc, 'batt', p.batt, 'near_since', p.near_since,
      'near', (SELECT s.name FROM public.tour_gps_stops s WHERE s.day = p.day AND s.seq = p.near)) END,
    'closest', CASE WHEN p.at IS NULL THEN NULL ELSE (SELECT json_build_object('name', s.name, 'm', round(public.tour_gps_dist(s.lat, s.lon, p.lat, p.lon)))
      FROM public.tour_gps_stops s ORDER BY public.tour_gps_dist(s.lat, s.lon, p.lat, p.lon) LIMIT 1) END,
    'live', public.tour_gps_view(now()));
END $$;

CREATE OR REPLACE FUNCTION public.tour_gps_clear() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION '只有管理員可以清空'; END IF;
  DELETE FROM public.tour_gps_points WHERE true; GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;

-- keepalive 每天呼叫：活動結束、手機不再回報之後，舊位置也會自己刪掉。只會刪 3 天前的，開放呼叫沒有風險
CREATE OR REPLACE FUNCTION public.tour_gps_cleanup() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ DELETE FROM public.tour_gps_points WHERE at < now() - interval '3 days'; $$;

REVOKE EXECUTE ON FUNCTION public.tour_gps_dist(double precision, double precision, double precision, double precision),
  public.tour_gps_push(text, timestamptz, double precision, double precision, integer, integer), public.tour_gps_view(timestamptz),
  public.get_tour_gps(), public.tour_gps_status(), public.tour_gps_clear(), public.tour_gps_cleanup() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tour_gps_push(text, timestamptz, double precision, double precision, integer, integer),
  public.get_tour_gps(), public.tour_gps_cleanup() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tour_gps_status(), public.tour_gps_clear() TO authenticated;

COMMIT;

-- 自檢：應該是 stops=51、key_len=64、rls=true、policies=0、table_grants=0、anon_functions=get_tour_gps, tour_gps_cleanup, tour_gps_push
SELECT (SELECT count(*) FROM public.tour_gps_stops) AS stops,
  (SELECT length(value) FROM public.app_secrets WHERE key = 'tour_gps_key') AS key_len,
  (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.tour_gps_stops'::regclass, 'public.tour_gps_points'::regclass)) AS rls,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('tour_gps_stops', 'tour_gps_points')) AS policies,
  (SELECT count(*) FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name IN ('tour_gps_stops', 'tour_gps_points')
     AND grantee IN ('anon', 'authenticated')) AS table_grants,
  (SELECT string_agg(proname, ', ' ORDER BY proname) FROM pg_proc WHERE pronamespace = 'public'::regnamespace
     AND (proname LIKE 'tour\_gps%' OR proname = 'get_tour_gps') AND has_function_privilege('anon', oid, 'EXECUTE')) AS anon_functions;
