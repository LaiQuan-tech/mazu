-- ═══════════════════════════════════════════════════════════════════
-- 保母車 GPS：不顯示位置時，停在「最後一次對外顯示過的位置」（2026-12-21 廟方：「八點後應該要停留在最後地點」）
-- 狀態：正式資料庫已執行（2026-12-21，自檢 true／false／有位置，相符）。前置：tour_gps_2026_12.sql、tour_gps_fix_2026_12.sql 已執行。可重跑。
--
-- 只新增 tour_gps_shown()，並讓 get_tour_gps() 改呼叫它；tour_gps_view()（15 分鐘延遲、住宿保護等規則）完全不動。
-- 回傳的一定是 tour_gps_view() 當天 05:00–20:00 之間曾經對外顯示過的內容，所以不會多露出地點：
-- 走完最後一站去住宿、晚上八點後的移動，都不會出現。當天還沒有位置時沿用前一天的（活動期間前端會因日期不同而不採用，只有試車預覽用得到）。
-- 按了「今日行程結束」、或之後又有打卡，就回 null，照打卡走。
-- 還原：tour_gps_hold_2026_12_rollback.sql
-- ═══════════════════════════════════════════════════════════════════
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('public.tour_gps_view(timestamptz)') IS NULL OR to_regprocedure('public.get_tour_gps()') IS NULL THEN
    RAISE EXCEPTION '找不到 tour_gps_view 或 get_tour_gps，停止';
  END IF;
  IF (SELECT prosrc FROM pg_proc WHERE oid = 'public.get_tour_gps()'::regprocedure) !~ '^\s*SELECT public\.tour_gps_(view|shown)\(now\(\)\);\s*$' THEN
    RAISE EXCEPTION 'get_tour_gps 的內容和預期不同，停止';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.tour_gps_shown(p_now timestamptz) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public AS $$
DECLARE v json; w json; d date; t timestamptz; v_open timestamptz; v_last timestamptz; c_stop text; c_at timestamptz;
BEGIN
  v := public.tour_gps_view(p_now);
  IF v IS NOT NULL THEN RETURN v; END IF;
  FOR i IN 0..1 LOOP
    d := (p_now AT TIME ZONE 'Asia/Taipei')::date - i;
    c_stop := NULL; c_at := NULL;
    SELECT c.stop_name, c.checked_at INTO c_stop, c_at FROM public.tour_checkins c
     WHERE (c.checked_at AT TIME ZONE 'Asia/Taipei')::date = d AND c.checked_at <= p_now ORDER BY c.checked_at DESC LIMIT 1;
    IF c_stop = '__end__' THEN RETURN NULL; END IF;
    SELECT max(at) INTO v_last FROM public.tour_gps_points WHERE day = d AND at <= p_now;
    IF v_last IS NOT NULL THEN
      v_open := (d + time '05:00') AT TIME ZONE 'Asia/Taipei';
      -- 從最後可能有顯示的時間往回，每 10 分鐘看一次當時對外顯示什麼（對齊整點，重讀時結果不會跳來跳去）
      t := least(p_now, (d + time '20:00') AT TIME ZONE 'Asia/Taipei', v_last + interval '4 hours 15 minutes');
      t := date_trunc('hour', t) + floor(extract(minute FROM t) / 10) * interval '10 minutes';
      WHILE t >= v_open LOOP
        v := public.tour_gps_view(t);
        IF v IS NOT NULL THEN
          -- 找到之後逐分鐘往後看，停留不到 10 分鐘的最後一站才不會漏掉
          FOR j IN REVERSE 9..1 LOOP
            IF t + j * interval '1 minute' <= least(p_now, (d + time '20:00') AT TIME ZONE 'Asia/Taipei') THEN
              w := public.tour_gps_view(t + j * interval '1 minute');
              IF w IS NOT NULL THEN v := w; t := t + j * interval '1 minute'; EXIT; END IF;
            END IF;
          END LOOP;
          IF c_at > t THEN RETURN NULL; END IF;   -- 之後又打了卡：以打卡為準
          RETURN v;
        END IF;
        t := t - interval '10 minutes';
      END LOOP;
    END IF;
    IF c_at IS NOT NULL THEN RETURN NULL; END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.tour_gps_shown(timestamptz) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_tour_gps() RETURNS json
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$ SELECT public.tour_gps_shown(now()); $$;

COMMIT;

-- 自檢：前兩欄應該是 true、false；第三欄是現在對外顯示的位置（試車當天有跑到站才會有內容）
SELECT has_function_privilege('anon', 'public.get_tour_gps()', 'EXECUTE') AS "信眾讀得到",
  has_function_privilege('anon', 'public.tour_gps_shown(timestamptz)', 'EXECUTE') AS "內部函式外露",
  public.get_tour_gps() AS "現在顯示";
