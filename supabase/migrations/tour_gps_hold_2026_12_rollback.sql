-- 還原 tour_gps_hold_2026_12.sql：晚上八點後、停車休息時又會變回「沒有位置」
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.get_tour_gps() RETURNS json
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$ SELECT public.tour_gps_view(now()); $$;
DROP FUNCTION IF EXISTS public.tour_gps_shown(timestamptz);
COMMIT;
