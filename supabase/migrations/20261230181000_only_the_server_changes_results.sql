-- Part 2 of 2. Run after the site that saves through the add-spider function is live.
-- Players could write straight to the tables behind the game: raise a spider's attributes, add one with perfect
-- numbers, give themselves XP, species, badges or roster slots. From here on only the server can.

-- Spiders: created and changed by the server. A player's browser may only save the picture for its own link previews.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.spiders FROM PUBLIC, anon, authenticated;
GRANT UPDATE (share_image_url) ON public.spiders TO authenticated;
DROP POLICY IF EXISTS "Users can create their own spiders" ON public.spiders;
DROP POLICY IF EXISTS "Users can update their own spiders" ON public.spiders;
CREATE POLICY "Owners save their spider's link preview" ON public.spiders
  FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id AND (share_image_url IS NULL OR share_image_url LIKE '%/storage/v1/object/public/spiders/' || auth.uid()::text || '/%'));

-- Profiles: name, picture and bio only. XP, wins and streaks belong to the server.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT UPDATE (display_name, avatar_url, bio) ON public.profiles TO authenticated;

-- Settings: everything on the Settings screen, but not the record of one-time rewards already claimed.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.profile_settings FROM PUBLIC, anon, authenticated;
GRANT INSERT (id, email_communications_enabled, weekly_results_email, friday_reminder_email, share_spider_locations, has_completed_onboarding, rookie_season_dismissed),
      UPDATE (id, email_communications_enabled, weekly_results_email, friday_reminder_email, share_spider_locations, has_completed_onboarding, rookie_season_dismissed)
  ON public.profile_settings TO authenticated;

-- Species found and weekly uploads: counted by the server when a spider is saved.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.species_collected, public.weekly_uploads FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Users manage their own species rows" ON public.species_collected;

-- Functions that hand out rewards or recalculate the league. Anyone could call these, even signed out.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'award_badge_by_name', 'award_recruiter_tier', 'grant_referral_slot_bonus', 'qualify_referral_on_first_battle',
      'award_local_legends_for_current_week', 'update_weekly_rankings', 'select_spider_of_the_day', 'recompute_rarity_thresholds',
      'claim_species_for_spider', 'increment_weekly_upload', 'process_battle_turn')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
