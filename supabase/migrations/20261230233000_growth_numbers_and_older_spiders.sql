-- 1. Events say which visit they belong to. The visitor id is a random number kept in the browser; no name or address is stored with it.
ALTER TABLE public.app_events ADD COLUMN IF NOT EXISTS visitor_id uuid, ADD COLUMN IF NOT EXISTS session_id uuid, ADD COLUMN IF NOT EXISTS path text;
ALTER TABLE public.app_events DROP CONSTRAINT IF EXISTS app_events_small;
ALTER TABLE public.app_events ADD CONSTRAINT app_events_small CHECK (char_length(event) <= 40 AND char_length(coalesce(path, '')) <= 200 AND pg_column_size(props) <= 4096) NOT VALID;
-- Only these are counted. The same list is in src/lib/track.ts.
ALTER TABLE public.app_events DROP CONSTRAINT IF EXISTS app_events_event_check;
ALTER TABLE public.app_events ADD CONSTRAINT app_events_event_check CHECK (event IN (
  'page_view', 'signed_up', 'demo_started', 'app_visit', 'email_visit', 'identify_page_try', 'photo_chosen', 'identified', 'identify_failed',
  'spider_uploaded', 'species_opened', 'entry_changed', 'results_viewed', 'share_clicked'));
CREATE INDEX IF NOT EXISTS app_events_when ON public.app_events (created_at);

-- 2. The league's real photos, for the species pages. Leaves out demo and starter spiders, and says nothing about who took them.
CREATE OR REPLACE FUNCTION public.league_catches()
RETURNS TABLE(id uuid, nickname text, species text, image_url text, power_score integer, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT s.id, s.nickname, s.species, s.image_url, s.power_score, s.created_at
  FROM public.spiders s JOIN public.profiles p ON p.id = s.owner_id
  WHERE s.is_approved AND NOT coalesce(p.is_demo, false) AND s.image_url NOT LIKE '%/starter-spider.png%'
  ORDER BY s.created_at DESC LIMIT 1000;
$$;
REVOKE ALL ON FUNCTION public.league_catches() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.league_catches() TO anon, authenticated, service_role;

-- 3. Older spiders for a Cup: one for each player who has been around in the last 90 days but hasn't caught anything this week.
--    The one that has been in the fewest Cups goes, then the strongest. A spider that has already won a Cup sits out.
CREATE OR REPLACE FUNCTION public.older_cup_spiders(p_week text)
RETURNS SETOF public.spiders LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH wk AS (SELECT starts_at, locks_at FROM public.game_weeks WHERE id = p_week),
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
REVOKE ALL ON FUNCTION public.older_cup_spiders(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.older_cup_spiders(text) TO service_role;

-- 4. Everything the admin's Growth page shows, in one call. Weeks run Monday to Sunday, Pacific time.
CREATE OR REPLACE FUNCTION public.admin_growth(p_weeks integer DEFAULT 26, p_team boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  tz constant text := 'America/Los_Angeles';
  n constant integer := least(greatest(coalesce(p_weeks, 26), 4), 104);
  answer jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can see this' USING ERRCODE = '42501';
  END IF;

  WITH team AS (SELECT user_id FROM public.user_roles WHERE role = 'admin'),
  players AS MATERIALIZED (
    SELECT p.id, p.display_name, u.created_at AS joined
    FROM public.profiles p JOIN auth.users u ON u.id = p.id
    WHERE NOT coalesce(p.is_demo, false) AND (p_team OR p.id NOT IN (SELECT user_id FROM team))
  ),
  catches AS MATERIALIZED (
    SELECT s.owner_id AS uid, s.created_at AS at FROM public.spiders s JOIN players p ON p.id = s.owner_id WHERE s.image_url NOT LIKE '%/starter-spider.png%'
  ),
  -- Everything we know a player did, back to the first week of the league. Visits were only counted from October 2026.
  acts AS MATERIALIZED (
    SELECT a.uid, a.at, a.kind, date_trunc('week', a.at AT TIME ZONE tz) AS wk FROM (
      SELECT uid, at, 'Added a spider'::text AS kind FROM catches
      UNION ALL SELECT initiator_user_id, created_at, 'Sparred' FROM public.spider_skirmishes
      UNION ALL SELECT (team_a ->> 'userId')::uuid, created_at, 'Old battles' FROM public.battles WHERE NOT coalesce(is_demo, false) AND team_a ->> 'userId' ~ '^[0-9a-f-]{36}$'
      UNION ALL SELECT challenger_id, created_at, 'Old battles' FROM public.battle_challenges
      UNION ALL SELECT user_id, created_at, 'Chatted' FROM public.global_chat_messages
      UNION ALL SELECT poster_user_id, created_at, 'Chatted' FROM public.profile_wall_posts
      UNION ALL SELECT user_id, created_at, CASE event WHEN 'results_viewed' THEN 'Watched a Cup' WHEN 'share_clicked' THEN 'Shared' WHEN 'species_opened' THEN 'Opened a species' WHEN 'entry_changed' THEN 'Changed a lineup' ELSE 'Visited' END
        FROM public.app_events WHERE user_id IS NOT NULL AND event <> 'spider_uploaded'
    ) a JOIN players p ON p.id = a.uid
  ),
  -- A browser that has ever been signed in as one of the team is the team's.
  events AS MATERIALIZED (
    SELECT e.* FROM public.app_events e
    WHERE p_team OR (e.user_id IS NULL OR e.user_id NOT IN (SELECT user_id FROM team))
      AND (e.visitor_id IS NULL OR e.visitor_id NOT IN (SELECT t.visitor_id FROM public.app_events t WHERE t.visitor_id IS NOT NULL AND t.user_id IN (SELECT user_id FROM team)))
  ),
  views AS MATERIALIZED (
    SELECT e.visitor_id, e.user_id, e.path, e.props, e.created_at AS at, date_trunc('week', e.created_at AT TIME ZONE tz) AS wk
    FROM events e WHERE e.event = 'page_view' AND e.visitor_id IS NOT NULL
  ),
  weeks AS (SELECT g AS wk FROM generate_series(date_trunc('week', now() AT TIME ZONE tz) - (n - 1) * interval '1 week', date_trunc('week', now() AT TIME ZONE tz), interval '1 week') g),
  cups AS (
    SELECT date_trunc('week', w.starts_at AT TIME ZONE tz) AS wk, count(*) AS spiders, count(DISTINCT e ->> 'owner_id') AS players
    FROM public.brackets b JOIN public.game_weeks w ON w.id = b.week_id CROSS JOIN LATERAL jsonb_array_elements(b.participants) e
    WHERE b.type = 'global' AND NOT w.is_test AND e ->> 'owner_id' IS NOT NULL GROUP BY 1
  ),
  weekly AS (
    SELECT w.wk,
      (SELECT count(*) FROM players p WHERE date_trunc('week', p.joined AT TIME ZONE tz) = w.wk) AS joined,
      (SELECT count(DISTINCT a.uid) FROM acts a WHERE a.wk = w.wk) AS active,
      (SELECT count(DISTINCT a.uid) FROM acts a JOIN players p ON p.id = a.uid WHERE a.wk = w.wk AND date_trunc('week', p.joined AT TIME ZONE tz) < w.wk) AS returning_players,
      (SELECT count(*) FROM acts a WHERE a.wk = w.wk AND a.kind = 'Added a spider') AS spiders,
      (SELECT count(DISTINCT a.uid) FROM acts a WHERE a.wk = w.wk AND a.kind = 'Sparred') AS sparrers,
      (SELECT count(DISTINCT v.visitor_id) FROM views v WHERE v.wk = w.wk) AS visitors,
      coalesce(c.spiders, 0) AS cup_spiders, coalesce(c.players, 0) AS cup_players
    FROM weeks w LEFT JOIN cups c ON c.wk = w.wk
  ),
  firsts AS (SELECT p.id, p.joined, (SELECT min(c.at) FROM catches c WHERE c.uid = p.id) AS first_spider FROM players p),
  cohort AS (
    SELECT date_trunc('month', p.joined AT TIME ZONE tz) AS m, count(*) AS size, max(p.joined) AS newest,
      count(*) FILTER (WHERE f.first_spider < p.joined + interval '7 days') AS spider7,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts a WHERE a.uid = p.id AND a.at >= p.joined + interval '1 day' AND a.at < p.joined + interval '7 days')) AS w1,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts a WHERE a.uid = p.id AND a.at >= p.joined + interval '7 days' AND a.at < p.joined + interval '28 days')) AS w4,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts a WHERE a.uid = p.id AND a.at >= p.joined + interval '28 days' AND a.at < p.joined + interval '56 days')) AS m2,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts a WHERE a.uid = p.id AND a.at >= p.joined + interval '56 days' AND a.at < p.joined + interval '84 days')) AS m3
    FROM players p JOIN firsts f ON f.id = p.id
    WHERE p.joined >= (date_trunc('month', now() AT TIME ZONE tz) - interval '15 months') AT TIME ZONE tz GROUP BY 1
  ),
  joiners AS (SELECT f.*, (SELECT count(DISTINCT a.wk) FROM acts a WHERE a.uid = f.id AND a.kind = 'Added a spider') AS spider_weeks,
      EXISTS (SELECT 1 FROM acts a WHERE a.uid = f.id AND a.at >= f.joined + interval '7 days') AS came_back FROM firsts f WHERE f.joined >= now() - interval '90 days'),
  arrivals AS (SELECT v.visitor_id, min(v.at) AS at, (array_agg(v.props ->> 'source' ORDER BY v.at) FILTER (WHERE v.props ? 'source'))[1] AS source FROM views v WHERE v.at >= now() - interval '90 days' GROUP BY 1),
  signups AS (SELECT DISTINCT ON (e.user_id) e.user_id, coalesce(e.props ->> 'source', 'unknown') AS source FROM public.app_events e JOIN players p ON p.id = e.user_id WHERE e.event = 'signed_up' AND e.created_at >= now() - interval '90 days' ORDER BY e.user_id, e.created_at),
  tries AS (SELECT e.event, e.props FROM events e WHERE e.event IN ('identified', 'identify_failed') AND e.created_at >= now() - interval '28 days')
  SELECT jsonb_build_object(
    'made_at', now(),
    'visits_since', (SELECT min(at) FROM views),
    'players', (SELECT count(*) FROM players),
    'active', jsonb_build_object(
      'now', (SELECT count(DISTINCT uid) FROM acts WHERE at >= now() - interval '28 days'),
      'before', (SELECT count(DISTINCT uid) FROM acts WHERE at >= now() - interval '56 days' AND at < now() - interval '28 days')),
    'joined', jsonb_build_object(
      'now', (SELECT count(*) FROM players WHERE joined >= now() - interval '28 days'),
      'before', (SELECT count(*) FROM players WHERE joined >= now() - interval '56 days' AND joined < now() - interval '28 days')),
    -- Of the players active in the four weeks before, how many are still active.
    'kept', (SELECT jsonb_build_object('of', count(*), 'n', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts b WHERE b.uid = x.uid AND b.at >= now() - interval '28 days')))
             FROM (SELECT DISTINCT uid FROM acts WHERE at >= now() - interval '56 days' AND at < now() - interval '28 days') x),
    'kept_before', (SELECT jsonb_build_object('of', count(*), 'n', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acts b WHERE b.uid = x.uid AND b.at >= now() - interval '56 days' AND b.at < now() - interval '28 days')))
             FROM (SELECT DISTINCT uid FROM acts WHERE at >= now() - interval '84 days' AND at < now() - interval '56 days') x),
    -- Of the players who joined, how many added a spider within a week. Counted once they've all had the week.
    'started', (SELECT jsonb_build_object('of', count(*), 'n', count(*) FILTER (WHERE first_spider < joined + interval '7 days')) FROM firsts WHERE joined >= now() - interval '97 days' AND joined < now() - interval '7 days'),
    'started_before', (SELECT jsonb_build_object('of', count(*), 'n', count(*) FILTER (WHERE first_spider < joined + interval '7 days')) FROM firsts WHERE joined >= now() - interval '187 days' AND joined < now() - interval '97 days'),
    'weeks', (SELECT jsonb_agg(jsonb_build_object('week', to_char(wk, 'YYYY-MM-DD'), 'joined', joined, 'active', active, 'returning', returning_players, 'spiders', spiders, 'sparrers', sparrers, 'visitors', visitors, 'cup_spiders', cup_spiders, 'cup_players', cup_players) ORDER BY wk) FROM weekly),
    'steps', (SELECT jsonb_build_object('visitors', (SELECT count(*) FROM arrivals), 'joined', count(*), 'spider', count(first_spider), 'came_back', count(*) FILTER (WHERE came_back), 'second_week', count(*) FILTER (WHERE spider_weeks >= 2)) FROM joiners),
    'cohorts', (SELECT jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'size', size,
        'spider7', CASE WHEN newest < now() - interval '7 days' THEN spider7 END, 'w1', CASE WHEN newest < now() - interval '7 days' THEN w1 END, 'w4', CASE WHEN newest < now() - interval '28 days' THEN w4 END,
        'm2', CASE WHEN newest < now() - interval '56 days' THEN m2 END, 'm3', CASE WHEN newest < now() - interval '84 days' THEN m3 END) ORDER BY m DESC) FROM cohort),
    'features', (SELECT jsonb_agg(x ORDER BY (x ->> 'players')::int DESC, x ->> 'what') FROM (
        SELECT jsonb_build_object('what', kind, 'players', count(DISTINCT uid) FILTER (WHERE at >= now() - interval '28 days'), 'times', count(*) FILTER (WHERE at >= now() - interval '28 days'),
          'players_before', count(DISTINCT uid) FILTER (WHERE at < now() - interval '28 days')) AS x FROM acts WHERE at >= now() - interval '56 days' GROUP BY kind) f),
    'sources', (SELECT jsonb_agg(x ORDER BY (x ->> 'visitors')::int DESC, (x ->> 'joined')::int DESC) FROM (
        SELECT jsonb_build_object('source', coalesce(a.source, s.source), 'visitors', coalesce(a.visitors, 0), 'joined', coalesce(s.joined, 0), 'spider', coalesce(s.spider, 0)) AS x
        FROM (SELECT coalesce(source, 'unknown') AS source, count(*) AS visitors FROM arrivals GROUP BY 1) a
        FULL JOIN (SELECT g.source, count(*) AS joined, count(f.first_spider) AS spider FROM signups g JOIN firsts f ON f.id = g.user_id GROUP BY 1) s ON s.source = a.source LIMIT 25) t),
    'pages', (SELECT jsonb_agg(x ORDER BY (x ->> 'visitors')::int DESC, (x ->> 'views')::int DESC) FROM (
        SELECT jsonb_build_object('path', path, 'visitors', count(DISTINCT visitor_id), 'views', count(*)) AS x FROM views WHERE at >= now() - interval '28 days' GROUP BY path ORDER BY count(DISTINCT visitor_id) DESC LIMIT 25) t),
    'identify', (SELECT jsonb_build_object('tries', count(*), 'answered', count(*) FILTER (WHERE event = 'identified'),
        'seconds', percentile_cont(0.5) WITHIN GROUP (ORDER BY (props ->> 'seconds')::numeric) FILTER (WHERE event = 'identified' AND props ->> 'seconds' ~ '^[0-9]+$')) FROM tries),
    'events', (SELECT jsonb_agg(x ORDER BY (x ->> 'times')::int DESC) FROM (
        SELECT jsonb_build_object('event', event, 'times', count(*) FILTER (WHERE created_at >= now() - interval '28 days'), 'people', count(DISTINCT coalesce(user_id, visitor_id)) FILTER (WHERE created_at >= now() - interval '28 days'),
          'times_before', count(*) FILTER (WHERE created_at < now() - interval '28 days')) AS x FROM events
        WHERE created_at >= now() - interval '56 days' GROUP BY event) t),
    'people', (SELECT jsonb_agg(x ORDER BY x ->> 'last' DESC) FROM (
        SELECT jsonb_build_object('id', p.id, 'name', p.display_name, 'joined', p.joined, 'last', max(a.at), 'weeks', count(DISTINCT a.wk), 'spiders', count(*) FILTER (WHERE a.kind = 'Added a spider'), 'spars', count(*) FILTER (WHERE a.kind = 'Sparred')) AS x
        FROM players p JOIN acts a ON a.uid = p.id GROUP BY p.id, p.display_name, p.joined ORDER BY max(a.at) DESC LIMIT 40) t)
  ) INTO answer;
  RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.admin_growth(integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_growth(integer, boolean) TO authenticated, service_role;

-- 5. Four species had the wrong common name. Their pages are about to be findable, so put them right.
UPDATE public.spider_species s SET common_name = n.right_name
FROM (VALUES
  ('Cheiracanthium mildei', 'Northern Yellow Sac Spider'),
  ('Aphonopelma moderatum', 'Rio Grande Gold Tarantula'),
  ('Physocyclus globosus', 'Short-bodied Cellar Spider'),
  ('Micrathena sagittata', 'Arrow-shaped Micrathena')
) AS n(latin, right_name)
WHERE s.scientific_name = n.latin;

-- 6. An email to the owner for each new spider. One row, one switch, admins only.
CREATE TABLE IF NOT EXISTS public.site_alerts (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  new_spider_email boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_alerts (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.site_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_alerts FROM anon, authenticated;
GRANT SELECT, UPDATE (new_spider_email, updated_at) ON public.site_alerts TO authenticated;
GRANT ALL ON public.site_alerts TO service_role;
DROP POLICY IF EXISTS "Admins read alerts" ON public.site_alerts;
CREATE POLICY "Admins read alerts" ON public.site_alerts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins change alerts" ON public.site_alerts;
CREATE POLICY "Admins change alerts" ON public.site_alerts FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 7. The list of photo files, for removing hidden locations from older ones. The server only.
CREATE OR REPLACE FUNCTION public.photo_files(p_after text DEFAULT '', p_limit integer DEFAULT 8)
RETURNS TABLE(bucket text, path text, kind text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT o.bucket_id, o.name, o.metadata ->> 'mimetype' FROM storage.objects o
  WHERE o.bucket_id IN ('spiders', 'pod-images') AND o.metadata ->> 'mimetype' IN ('image/jpeg', 'image/png', 'image/webp')
    AND (o.bucket_id || '/' || o.name) COLLATE "C" > coalesce(p_after, '') COLLATE "C"
  ORDER BY (o.bucket_id || '/' || o.name) COLLATE "C" LIMIT least(greatest(p_limit, 1), 50);
$$;
REVOKE ALL ON FUNCTION public.photo_files(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.photo_files(text, integer) TO service_role;

-- 8. One older find was saved more exactly than the kilometer we promise. Blur it like the rest.
UPDATE public.spiders SET
  latitude = latitude + (random() - 0.5) * 0.0127, longitude = longitude + (random() - 0.5) * 0.0127 / greatest(cos(radians(latitude)), 0.2),
  location_accuracy_m = 1000
WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND coalesce(location_accuracy_m, 0) < 1000;
