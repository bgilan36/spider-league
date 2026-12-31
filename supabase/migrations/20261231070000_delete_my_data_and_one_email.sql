-- 1. Old challenges couldn't be touched at all once they'd expired, which blocked deleting the match or pod they point to.
--    The expiry only needs checking when it's set.
CREATE OR REPLACE FUNCTION public.validate_challenge_expiry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.expires_at IS NOT DISTINCT FROM OLD.expires_at THEN RETURN NEW; END IF;
  IF NEW.expires_at <= now() THEN RAISE EXCEPTION 'Challenge expiry must be in the future'; END IF;
  IF NEW.expires_at > (now() + INTERVAL '7 days') THEN RAISE EXCEPTION 'Challenge cannot expire more than 7 days in the future'; END IF;
  RETURN NEW;
END $$;

-- 2. How many accounts have been deleted, when, and by whom. Nothing here says who they were.
CREATE TABLE IF NOT EXISTS public.account_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  done_at timestamptz NOT NULL DEFAULT now(),
  by_admin boolean NOT NULL,
  spiders integer NOT NULL DEFAULT 0,
  files integer NOT NULL DEFAULT 0
);
ALTER TABLE public.account_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_deletions FROM anon, authenticated;
GRANT SELECT ON public.account_deletions TO authenticated;
GRANT ALL ON public.account_deletions TO service_role;
DROP POLICY IF EXISTS "Admins read deletions" ON public.account_deletions;
CREATE POLICY "Admins read deletions" ON public.account_deletions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 3. A player's spiders: the ones they own, and any photo of theirs that someone else won in an old battle.
CREATE OR REPLACE FUNCTION public.player_spider_ids(p_user uuid)
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce(array_agg(s.id), '{}') FROM public.spiders s
  WHERE s.owner_id = p_user OR s.image_url LIKE '%/object/public/spiders/' || p_user::text || '/%';
$$;

-- 4. Every file of theirs, and the shared picture of any Cup they were in. The server deletes these through the storage service.
CREATE OR REPLACE FUNCTION public.player_files(p_user uuid)
RETURNS TABLE(bucket text, path text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT o.bucket_id, o.name FROM storage.objects o
  WHERE (o.bucket_id IN ('spiders', 'pod-images') AND o.name LIKE p_user::text || '/%')
     OR (o.bucket_id = 'spiders' AND o.name LIKE 'avatars/' || p_user::text || '/%')
     OR (o.bucket_id = 'spiders' AND EXISTS (
          SELECT 1 FROM public.brackets b CROSS JOIN LATERAL jsonb_array_elements(b.participants) e
          WHERE o.name LIKE 'cup-cards/' || b.week_id || '-%'
            AND (e ->> 'owner_id' = p_user::text OR (e ->> 'spider_id')::uuid = ANY (public.player_spider_ids(p_user)))));
$$;

-- 5. Look one player up by email, for the admin page.
CREATE OR REPLACE FUNCTION public.find_player(p_email text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object('id', u.id, 'email', u.email, 'name', p.display_name, 'joined', u.created_at, 'last_seen', u.last_sign_in_at,
    'admin', EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin'),
    'spiders', (SELECT count(*) FROM public.spiders s WHERE s.owner_id = u.id),
    'files', (SELECT count(*) FROM public.player_files(u.id)))
  FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
  WHERE lower(u.email) = lower(btrim(p_email)) LIMIT 1;
$$;

-- 6. A copy of everything we keep about one player.
CREATE OR REPLACE FUNCTION public.export_player(p_user uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  answer jsonb;
  part jsonb;
  t record;
BEGIN
  SELECT jsonb_build_object('made_at', now(),
    'account', jsonb_build_object('email', u.email, 'joined', u.created_at, 'last_signed_in', u.last_sign_in_at, 'signs_in_with', u.raw_app_meta_data -> 'providers', 'from_sign_in', u.raw_user_meta_data))
  INTO answer FROM auth.users u WHERE u.id = p_user;
  IF answer IS NULL THEN RETURN NULL; END IF;
  FOR t IN SELECT * FROM (VALUES
    ('profile', 'profiles', 'id = $1'), ('settings', 'profile_settings', 'id = $1'),
    ('spiders', 'spiders', 'owner_id = $1'), ('identifications', 'spider_finds', 'user_id = $1'), ('species_corrections', 'species_id_feedback', 'user_id = $1'), ('species_found', 'species_collected', 'user_id = $1'),
    ('sparring', 'spider_skirmishes', 'initiator_user_id = $1'), ('cup_entries', 'weekly_entries', 'user_id = $1'), ('trophies', 'trophies', 'user_id = $1'), ('badges', 'user_badges', 'user_id = $1'),
    ('challenges', 'battle_challenges', '$1 IN (challenger_id, accepter_id)'),
    ('chat_messages', 'global_chat_messages', 'user_id = $1'), ('posts', 'posts', 'user_id = $1'), ('comments', 'comments', 'user_id = $1'),
    ('wall_posts', 'profile_wall_posts', 'poster_user_id = $1'), ('wall_replies', 'profile_wall_replies', 'user_id = $1'), ('pod_messages', 'pod_chat_messages', 'user_id = $1'), ('pod_replies', 'pod_chat_replies', 'user_id = $1'),
    ('feedback', 'feedback_submissions', 'user_id = $1'), ('emails_sent', 'email_log', 'user_id = $1'), ('visits', 'app_events', 'user_id = $1')
  ) AS x(label, tbl, cond) LOOP
    EXECUTE format('SELECT jsonb_agg(to_jsonb(r) - ''unsubscribe_token'') FROM public.%I r WHERE %s', t.tbl, t.cond) INTO part USING p_user;
    answer := answer || jsonb_build_object(t.label, coalesce(part, '[]'::jsonb));
  END LOOP;
  RETURN answer;
END $$;

-- 7. Delete one player and everything that's theirs, all or nothing.
--    Past Cups keep their results, but this player's spiders become unnamed wild ones.
CREATE OR REPLACE FUNCTION public.delete_player(p_user uuid, p_by_admin boolean, p_files integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  ids uuid[];      -- their spiders
  marks text[];    -- their id and their spiders' ids, as they appear inside saved matches
  fights uuid[];   -- old battles they were in
  owned integer;
  b record;
  t record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user) THEN RAISE EXCEPTION 'No such player' USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user AND role = 'admin') THEN RAISE EXCEPTION 'Admin accounts can''t be deleted here' USING ERRCODE = '42501'; END IF;
  ids := public.player_spider_ids(p_user);
  marks := ARRAY[p_user::text] || ids::text[];
  SELECT count(*) INTO owned FROM public.spiders WHERE owner_id = p_user;

  -- Past Cups. The match text could name them, so it goes too.
  FOR b IN SELECT x.id, x.week_id, x.participants, x.final_recap FROM public.brackets x
           WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(x.participants) e WHERE e ->> 'owner_id' = p_user::text OR e ->> 'spider_id' = ANY (marks)) LOOP
    UPDATE public.matches m SET commentary = NULL WHERE m.bracket_id = b.id AND EXISTS (
      SELECT 1 FROM jsonb_array_elements(b.participants) e WHERE (e ->> 'owner_id' = p_user::text OR e ->> 'spider_id' = ANY (marks)) AND e ->> 'id' IN (m.spider_a_id::text, m.spider_b_id::text));
    UPDATE public.brackets SET
      final_recap = CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(b.participants) e WHERE (e ->> 'owner_id' = p_user::text OR e ->> 'spider_id' = ANY (marks))
        AND (strpos(lower(coalesce(b.final_recap, '')), lower(e ->> 'name')) > 0 OR strpos(lower(coalesce(b.final_recap, '')), lower(nullif(e ->> 'owner_name', ''))) > 0)) THEN NULL ELSE final_recap END,
      participants = (SELECT jsonb_agg(CASE WHEN e ->> 'owner_id' = p_user::text OR e ->> 'spider_id' = ANY (marks)
        THEN e || jsonb_build_object('spider_id', NULL, 'owner_id', NULL, 'owner_name', NULL, 'image_url', NULL, 'is_wild', true, 'is_veteran', false,
               'species', coalesce(substring(e ->> 'species' from '\(([^()]+)\)\s*$'), e ->> 'species'),
               'name', 'Wild ' || coalesce(substring(e ->> 'species' from '\(([^()]+)\)\s*$'), e ->> 'species', 'Spider'))
        ELSE e END ORDER BY o) FROM jsonb_array_elements(b.participants) WITH ORDINALITY AS y(e, o))
    WHERE id = b.id;
  END LOOP;
  UPDATE public.game_weeks SET champion_spider_id = NULL WHERE champion_spider_id = ANY (ids);

  -- Old battles and sparring matches they were in, on either side.
  SELECT coalesce(array_agg(x.id), '{}') INTO fights FROM public.battles x
  WHERE EXISTS (SELECT 1 FROM unnest(marks) k WHERE strpos(x.team_a::text || coalesce(x.team_b::text, ''), k) > 0) OR p_user IN (x.current_turn_user_id, x.awaiting_user_id, x.autoplay_user_id)
     OR x.challenge_id IN (SELECT c.id FROM public.battle_challenges c WHERE p_user IN (c.challenger_id, c.accepter_id, c.winner_id, c.target_user_id) OR c.challenger_spider_id = ANY (ids) OR c.accepter_spider_id = ANY (ids) OR c.loser_spider_id = ANY (ids));
  DELETE FROM public.matchups WHERE battle_id = ANY (fights) OR p_user IN (user_a_id, user_b_id);
  DELETE FROM public.battle_audit_log a WHERE a.battle_id = ANY (fights) OR a.modified_by = p_user OR EXISTS (SELECT 1 FROM unnest(marks) k WHERE strpos(coalesce(a.old_values::text, '') || coalesce(a.new_values::text, ''), k) > 0);
  DELETE FROM public.battle_turns WHERE battle_id = ANY (fights) OR actor_user_id = p_user;
  DELETE FROM public.battles WHERE id = ANY (fights);
  DELETE FROM public.battle_challenges c WHERE p_user IN (c.challenger_id, c.accepter_id, c.winner_id, c.target_user_id) OR c.challenger_spider_id = ANY (ids) OR c.accepter_spider_id = ANY (ids) OR c.loser_spider_id = ANY (ids);
  DELETE FROM public.spider_skirmishes WHERE initiator_user_id = p_user OR player_spider_id = ANY (ids) OR opponent_spider_id = ANY (ids) OR winner_spider_id = ANY (ids);

  -- A pod they started passes to the member who has been in it longest. With nobody else in it, it goes.
  UPDATE public.private_leagues l SET owner_id = n.user_id, image_url = CASE WHEN l.image_url LIKE '%/' || p_user::text || '/%' THEN NULL ELSE l.image_url END
  FROM (SELECT DISTINCT ON (m.league_id) m.league_id, m.user_id FROM public.private_league_members m WHERE m.user_id <> p_user ORDER BY m.league_id, m.joined_at, m.user_id) n
  WHERE l.owner_id = p_user AND n.league_id = l.id;
  UPDATE public.private_league_members m SET role = 'owner' FROM public.private_leagues l WHERE l.id = m.league_id AND l.owner_id = m.user_id AND m.role <> 'owner'
    AND EXISTS (SELECT 1 FROM public.private_league_members o WHERE o.league_id = l.id AND o.user_id = p_user AND o.role = 'owner');

  -- Their spiders, including any photo of theirs that ended up in someone else's collection.
  UPDATE public.weekly_uploads SET first_spider_id = CASE WHEN first_spider_id = ANY (ids) THEN NULL ELSE first_spider_id END,
    second_spider_id = CASE WHEN second_spider_id = ANY (ids) THEN NULL ELSE second_spider_id END, third_spider_id = CASE WHEN third_spider_id = ANY (ids) THEN NULL ELSE third_spider_id END
  WHERE user_id <> p_user AND (first_spider_id = ANY (ids) OR second_spider_id = ANY (ids) OR third_spider_id = ANY (ids));
  DELETE FROM public.weekly_uploads WHERE user_id = p_user;
  DELETE FROM public.trophies WHERE user_id = p_user OR spider_id = ANY (ids);
  DELETE FROM public.species_collected WHERE user_id = p_user OR first_spider_id = ANY (ids) OR best_spider_id = ANY (ids);
  DELETE FROM public.spiders WHERE id = ANY (ids);

  -- Visits: theirs, and signed-out ones from the same browser.
  DELETE FROM public.app_events e WHERE e.user_id = p_user OR (e.user_id IS NULL AND e.visitor_id IN (SELECT v.visitor_id FROM public.app_events v WHERE v.user_id = p_user AND v.visitor_id IS NOT NULL));

  -- Everything else that only carries their id. What isn't listed here goes with the account itself.
  FOR t IN SELECT * FROM (VALUES
    ('email_log', 'user_id'), ('feedback_submissions', 'user_id'), ('chat_mentions', 'mentioner_user_id'), ('chat_mentions', 'mentioned_user_id'), ('global_chat_messages', 'user_id'),
    ('pod_chat_likes', 'user_id'), ('pod_chat_replies', 'user_id'), ('pod_chat_messages', 'user_id'), ('pod_season_standings', 'user_id'), ('pod_season_week_points', 'user_id'),
    ('pokes', 'poker_user_id'), ('pokes', 'poked_user_id'), ('private_league_join_requests', 'user_id'), ('profile_wall_likes', 'user_id'), ('profile_wall_replies', 'user_id'),
    ('profile_wall_posts', 'poster_user_id'), ('profile_wall_posts', 'profile_user_id'), ('result_views', 'user_id'), ('roadmap_upvotes', 'user_id'),
    ('user_badges', 'user_id'), ('user_presence', 'user_id'), ('weekly_entries', 'user_id'), ('weekly_roster', 'user_id'), ('local_legend_winners', 'user_id'),
    ('species_model_comparisons', 'user_id')
  ) AS x(tbl, col) LOOP
    EXECUTE format('DELETE FROM public.%I WHERE %I = $1', t.tbl, t.col) USING p_user;
  END LOOP;
  UPDATE public.private_league_join_requests SET responded_by = NULL WHERE responded_by = p_user;

  -- The sign-in service's own notes about them, then the account.
  IF to_regclass('auth.audit_log_entries') IS NOT NULL THEN EXECUTE 'DELETE FROM auth.audit_log_entries WHERE payload ->> ''actor_id'' = $1' USING p_user::text; END IF;
  IF to_regclass('auth.flow_state') IS NOT NULL THEN EXECUTE 'DELETE FROM auth.flow_state WHERE user_id = $1' USING p_user; END IF;
  DELETE FROM auth.users WHERE id = p_user;

  INSERT INTO public.account_deletions (by_admin, spiders, files) VALUES (p_by_admin, owned, greatest(coalesce(p_files, 0), 0));
  RETURN jsonb_build_object('spiders', owned, 'files', p_files);
END $$;

REVOKE ALL ON FUNCTION public.player_spider_ids(uuid), public.player_files(uuid), public.find_player(text), public.export_player(uuid), public.delete_player(uuid, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.player_spider_ids(uuid), public.player_files(uuid), public.find_player(text), public.export_player(uuid), public.delete_player(uuid, boolean, integer) TO service_role;

-- 8. One email a week, on Sunday, plus one relaunch email. Both stay off until the owner switches them on.
ALTER TABLE public.site_alerts ADD COLUMN IF NOT EXISTS weekly_email boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS relaunch_email boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS postal_address text NOT NULL DEFAULT '' CHECK (char_length(postal_address) <= 200),
  -- Which of the three relaunch emails goes out.
  ADD COLUMN IF NOT EXISTS relaunch_design text NOT NULL DEFAULT 'spider' CHECK (relaunch_design IN ('spider', 'rival', 'letter'));
GRANT UPDATE (weekly_email, relaunch_email, postal_address, relaunch_design) ON public.site_alerts TO authenticated;
ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_kind_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_kind_check CHECK (kind IN ('weekly_results', 'friday_nudge', 'relaunch'));
CREATE INDEX IF NOT EXISTS email_log_when ON public.email_log (created_at);

-- Nothing is sent without a row in email_log, so this is the lock. It used to refuse everything.
CREATE OR REPLACE FUNCTION public.block_scheduled_emails()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.site_alerts a WHERE a.id = 1 AND ((NEW.kind = 'weekly_results' AND a.weekly_email) OR (NEW.kind = 'relaunch' AND a.relaunch_email))) THEN
    RAISE EXCEPTION 'This email is switched off (site_alerts)';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pause_scheduled_emails ON public.email_log;
CREATE TRIGGER pause_scheduled_emails BEFORE INSERT ON public.email_log FOR EACH ROW EXECUTE FUNCTION public.block_scheduled_emails();

-- 9. A spider found on Sunday evening, after the Cup locks, counts for the next Cup. Until now it fell between the two.
--    The same seven hours are in `catchesFrom` (_shared/tournament-config.ts).
CREATE OR REPLACE FUNCTION public.older_cup_spiders(p_week text)
RETURNS SETOF public.spiders LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH wk AS (SELECT starts_at - interval '7 hours' AS starts_at, locks_at FROM public.game_weeks WHERE id = p_week),
  around AS (
    SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id CROSS JOIN wk
    WHERE NOT coalesce(p.is_demo, false) AND (
      u.last_sign_in_at >= wk.locks_at - interval '90 days'
      OR EXISTS (SELECT 1 FROM public.app_events e WHERE e.user_id = p.id AND e.created_at >= wk.locks_at - interval '90 days')
      OR EXISTS (SELECT 1 FROM public.spiders s WHERE s.owner_id = p.id AND s.created_at >= wk.locks_at - interval '90 days' AND s.image_url NOT LIKE '%/starter-spider.png%'))
      AND NOT EXISTS (SELECT 1 FROM public.spiders f WHERE f.owner_id = p.id AND f.created_at >= wk.starts_at AND f.created_at < wk.locks_at
                        AND f.is_approved IS NOT FALSE AND f.image_url NOT LIKE '%/starter-spider.png%')
  ), pick AS (
    SELECT DISTINCT ON (s.owner_id) s.id
    FROM public.spiders s JOIN around a ON a.id = s.owner_id CROSS JOIN wk
    WHERE s.is_approved AND s.image_url NOT LIKE '%/starter-spider.png%' AND s.created_at < wk.starts_at
      AND NOT EXISTS (SELECT 1 FROM public.trophies t WHERE t.spider_id = s.id AND t.kind = 'global_cup')
    ORDER BY s.owner_id,
      (SELECT count(*) FROM public.weekly_entries w JOIN public.game_weeks g ON g.id = w.week_id WHERE w.spider_id = s.id AND NOT g.is_test AND w.week_id <> p_week),
      s.power_score DESC, s.created_at DESC, s.id
  )
  SELECT s.* FROM public.spiders s JOIN pick ON pick.id = s.id ORDER BY s.id;
$$;

CREATE OR REPLACE FUNCTION public.set_my_week_entries(p_spider_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  w public.game_weeks;
  uid uuid := auth.uid();
  n int;
  ok int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO w FROM public.current_open_game_week();
  IF w.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Entries are locked for this week'); END IF;
  n := COALESCE(array_length(p_spider_ids,1),0);
  IF n > 3 THEN RETURN jsonb_build_object('ok', false, 'error', 'You can enter up to 3 spiders'); END IF;
  SELECT count(*) INTO ok FROM public.spiders s
    WHERE s.id = ANY(p_spider_ids) AND s.owner_id = uid AND s.is_approved IS NOT FALSE
      AND s.created_at >= w.starts_at - interval '7 hours' AND s.created_at < w.locks_at
      AND s.species <> 'Spider League Starter Spider';
  IF ok <> n THEN RETURN jsonb_build_object('ok', false, 'error', 'Only spiders you caught this week can be entered'); END IF;
  DELETE FROM public.weekly_entries WHERE week_id = w.id AND user_id = uid;
  INSERT INTO public.weekly_entries(week_id, spider_id, user_id, is_veteran, effective_power, is_auto)
    SELECT w.id, s.id, uid, false, s.power_score, false FROM public.spiders s WHERE s.id = ANY(p_spider_ids);
  RETURN jsonb_build_object('ok', true, 'week_id', w.id, 'count', n);
END $$;

CREATE OR REPLACE FUNCTION public.set_my_week_veteran(p_spider_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  w public.game_weeks;
  uid uuid := auth.uid();
  fresh int;
  pw int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO w FROM public.current_open_game_week();
  IF w.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Entries are locked for this week'); END IF;
  SELECT count(*) INTO fresh FROM public.spiders WHERE owner_id = uid AND created_at >= w.starts_at - interval '7 hours' AND created_at < w.locks_at
    AND is_approved IS NOT FALSE AND species <> 'Spider League Starter Spider';
  IF fresh > 0 THEN RETURN jsonb_build_object('ok', false, 'error', 'Veterans are only for weeks without a fresh catch'); END IF;
  DELETE FROM public.weekly_entries WHERE week_id = w.id AND user_id = uid;
  IF p_spider_id IS NULL THEN RETURN jsonb_build_object('ok', true, 'week_id', w.id, 'count', 0); END IF;
  SELECT power_score INTO pw FROM public.spiders WHERE id = p_spider_id AND owner_id = uid;
  IF pw IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'That spider is not yours'); END IF;
  INSERT INTO public.weekly_entries(week_id, spider_id, user_id, is_veteran, effective_power, is_auto)
    VALUES (w.id, p_spider_id, uid, true, round(pw * 0.85)::int, false);
  RETURN jsonb_build_object('ok', true, 'week_id', w.id, 'count', 1);
END $$;

-- 10. The identifier used before December 28 got many older spiders wrong, so a black widow's page could show something else entirely.
--     Player photos only appear on a species' page once today's identifier has looked at them. Admin, Identification checks the older ones.
ALTER TABLE public.spiders ADD COLUMN IF NOT EXISTS identified_at timestamptz;
UPDATE public.spiders SET identified_at = updated_at WHERE identified_at IS NULL AND created_at >= '2026-12-27' AND species NOT ILIKE 'unverified%' AND image_url NOT LIKE '%/starter-spider.png%';
CREATE OR REPLACE FUNCTION public.league_catches()
RETURNS TABLE(id uuid, nickname text, species text, image_url text, power_score integer, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT s.id, s.nickname, s.species, s.image_url, s.power_score, s.created_at
  FROM public.spiders s JOIN public.profiles p ON p.id = s.owner_id
  WHERE s.is_approved AND s.identified_at IS NOT NULL AND NOT coalesce(p.is_demo, false) AND s.image_url NOT LIKE '%/starter-spider.png%'
  ORDER BY s.created_at DESC LIMIT 1000;
$$;
