-- ═══════════════════════════════════════════════════════════════════
-- 保母車 GPS 修正（2026-12-17 獨立驗收後）：停在信眾家／住宿時不顯示、住宿在廟旁邊時不誤判、誤差 100 公尺以上不收、
-- 最後一站沒記到時不會一路顯示到晚上。只換兩支函式，資料、密碼、權限都不動（內容與 tour_gps_2026_12.sql 相同）。可重跑。
-- 狀態：正式資料庫已執行（2026-12-17 廟方用唯讀查詢確認兩支函式都是新版）
-- ═══════════════════════════════════════════════════════════════════
BEGIN;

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

COMMIT;

-- 自檢：應該是 fixed=true、anon_functions=get_tour_gps, tour_gps_cleanup, tour_gps_push
SELECT (SELECT bool_and(prosrc LIKE '%2000%') FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('tour_gps_push', 'tour_gps_view')) AS fixed,
  (SELECT string_agg(proname, ', ' ORDER BY proname) FROM pg_proc WHERE pronamespace = 'public'::regnamespace
     AND (proname LIKE 'tour\_gps%' OR proname = 'get_tour_gps') AND has_function_privilege('anon', oid, 'EXECUTE')) AS anon_functions;
