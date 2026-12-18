-- 還原 volunteer_activities_2026_12.sql。**會刪掉全部志工報名，先匯出 Excel 再跑**。程式要先撤掉 /beach-cleanup 與後台志工報名專頁。
BEGIN;
DROP TABLE IF EXISTS public.volunteer_signups;
DROP FUNCTION IF EXISTS public.volunteer_seats();
DROP FUNCTION IF EXISTS public.guard_volunteer_signup();
DROP TABLE IF EXISTS public.volunteer_sessions;
DROP FUNCTION IF EXISTS public.guard_volunteer_session();
DROP FUNCTION IF EXISTS public.volunteer_signup_text(text[]);
DELETE FROM public.line_links WHERE source_table = 'volunteer_signups';
DELETE FROM public.line_link_codes WHERE source_table = 'volunteer_signups';
ALTER TABLE public.line_link_codes DROP CONSTRAINT IF EXISTS line_link_codes_source_table_check;
ALTER TABLE public.line_link_codes ADD CONSTRAINT line_link_codes_source_table_check CHECK (source_table IN
  ('bookings', 'lamp_registrations', 'blessing_registrations', 'donations', 'fahui_registrations', 'urgent_prayers', 'volunteer_registrations'));
COMMIT;
NOTIFY pgrst, 'reload schema';
