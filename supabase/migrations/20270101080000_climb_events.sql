-- The Climb counts when someone starts and finishes, like the other things we count.
ALTER TABLE public.app_events DROP CONSTRAINT IF EXISTS app_events_event_check;
ALTER TABLE public.app_events ADD CONSTRAINT app_events_event_check CHECK (event IN ('page_view', 'signed_up', 'demo_started', 'app_visit', 'email_visit', 'identify_page_try', 'photo_chosen', 'identified', 'identify_failed', 'spider_uploaded', 'species_opened', 'entry_changed', 'results_viewed', 'share_clicked', 'climb_started', 'climb_ended'));
