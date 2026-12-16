-- 復原 tour_gps_2026_12.sql：GPS 的表、函式、密碼全部移除。打卡與合照不受影響（環島頁會退回只看打卡）。
BEGIN;
DROP FUNCTION IF EXISTS public.get_tour_gps(), public.tour_gps_status(), public.tour_gps_clear(), public.tour_gps_cleanup(),
  public.tour_gps_push(text, timestamptz, double precision, double precision, integer, integer), public.tour_gps_view(timestamptz),
  public.tour_gps_dist(double precision, double precision, double precision, double precision);
DROP TABLE IF EXISTS public.tour_gps_points, public.tour_gps_stops;
DELETE FROM public.app_secrets WHERE key = 'tour_gps_key';
COMMIT;
