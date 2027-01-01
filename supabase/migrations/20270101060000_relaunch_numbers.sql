-- 1. Finding one browser's visits quickly, now that a lot more of them are on the way.
CREATE INDEX IF NOT EXISTS app_events_visitor ON public.app_events (visitor_id) WHERE visitor_id IS NOT NULL;

-- 2. How the relaunch email is doing: who got it, who clicked, who came back, and who stayed.
--    Counted from the first email sent, so test emails and our own visits beforehand don't show up.
CREATE OR REPLACE FUNCTION public.admin_relaunch()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  tz constant text := 'America/Los_Angeles';
  began timestamptz;
  is_on boolean;
  answer jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can see this' USING ERRCODE = '42501';
  END IF;
  SELECT relaunch_email INTO is_on FROM public.site_alerts WHERE id = 1;
  SELECT min(created_at) INTO began FROM public.email_log WHERE kind = 'relaunch' AND week_id = 'relaunch-2027-01' AND status = 'sent';
  IF began IS NULL THEN RETURN jsonb_build_object('on', coalesce(is_on, false), 'began', NULL); END IF;

  WITH team AS (SELECT user_id FROM public.user_roles WHERE role = 'admin'),
  mail AS MATERIALIZED (
    SELECT user_id AS uid, status, created_at AS at FROM public.email_log
    WHERE kind = 'relaunch' AND week_id = 'relaunch-2027-01' AND user_id NOT IN (SELECT user_id FROM team)
  ),
  got AS (SELECT uid, at FROM mail WHERE status = 'sent'),
  events AS MATERIALIZED (
    SELECT coalesce(e.visitor_id, e.session_id) AS browser, e.user_id, e.event, e.path, e.props, e.created_at AS at FROM public.app_events e WHERE e.created_at >= began
      AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT user_id FROM team))
      AND (e.visitor_id IS NULL OR e.visitor_id NOT IN (SELECT t.visitor_id FROM public.app_events t WHERE t.visitor_id IS NOT NULL AND t.user_id IN (SELECT user_id FROM team)))
  ),
  -- What the people who got it have done since it arrived. Signing in counts, even in a browser that asks not to be followed.
  acts AS MATERIALIZED (
    SELECT g.uid, a.at, a.kind, (a.at AT TIME ZONE tz)::date AS day FROM got g JOIN (
      SELECT owner_id AS uid, created_at AS at, 'spider'::text AS kind FROM public.spiders WHERE created_at >= began AND image_url NOT LIKE '%/starter-spider.png%'
      UNION ALL SELECT initiator_user_id, created_at, 'spar' FROM public.spider_skirmishes WHERE created_at >= began
      UNION ALL SELECT user_id, at, 'visit' FROM events WHERE user_id IS NOT NULL
      UNION ALL SELECT id, last_sign_in_at, 'visit' FROM auth.users WHERE last_sign_in_at >= began
    ) a ON a.uid = g.uid AND a.at >= g.at
  ),
  back AS MATERIALIZED (
    SELECT uid, min(at) AS first, max(at) AS last, count(DISTINCT day) AS days, count(*) FILTER (WHERE kind = 'spider') AS spiders, count(*) FILTER (WHERE kind = 'spar') AS spars FROM acts GROUP BY uid
  ),
  clicks AS MATERIALIZED (SELECT browser, min(at) AS at FROM events WHERE event = 'email_visit' AND props ->> 'campaign' = 'relaunch_2027' AND browser IS NOT NULL GROUP BY browser),
  after_click AS MATERIALIZED (
    SELECT c.browser, c.at, bool_or(e.user_id IS NOT NULL) AS logged_in, bool_or(e.path = '/auth') AS at_login FROM clicks c JOIN events e ON e.browser = c.browser AND e.at >= c.at GROUP BY c.browser, c.at
  ),
  days AS (SELECT g::date AS day FROM generate_series((began AT TIME ZONE tz)::date, least((now() AT TIME ZONE tz)::date, (began AT TIME ZONE tz)::date + 13), interval '1 day') g)
  SELECT jsonb_build_object(
    'on', coalesce(is_on, false), 'began', began,
    'emailed', (SELECT count(*) FROM got),
    'refused', (SELECT count(*) FROM mail WHERE status = 'failed'),
    'clicked', (SELECT count(*) FROM clicks),
    'back', (SELECT count(*) FROM back),
    'played', (SELECT count(*) FROM back WHERE spiders + spars > 0),
    'again', (SELECT count(*) FROM back WHERE days >= 2),
    'stuck', (SELECT count(*) FROM after_click WHERE NOT logged_in),
    'stuck_at_login', (SELECT count(*) FROM after_click WHERE NOT logged_in AND at_login),
    'joined', (SELECT count(DISTINCT e.user_id) FROM events e JOIN clicks c ON c.browser = e.browser AND e.at >= c.at WHERE e.event = 'signed_up' AND e.user_id NOT IN (SELECT uid FROM got)),
    'stopped', (SELECT count(*) FROM got g JOIN public.profile_settings s ON s.id = g.uid WHERE NOT (s.email_communications_enabled AND s.weekly_results_email)),
    'days', (SELECT jsonb_agg(jsonb_build_object('day', to_char(d.day, 'YYYY-MM-DD'),
        'emailed', (SELECT count(*) FROM got WHERE (at AT TIME ZONE tz)::date = d.day),
        'clicked', (SELECT count(*) FROM clicks WHERE (at AT TIME ZONE tz)::date = d.day),
        'back', (SELECT count(*) FROM back WHERE (first AT TIME ZONE tz)::date = d.day),
        'active', (SELECT count(DISTINCT uid) FROM acts WHERE day = d.day),
        'spiders', (SELECT count(*) FROM acts WHERE day = d.day AND kind = 'spider')) ORDER BY d.day DESC) FROM days d),
    'people', (SELECT jsonb_agg(x ORDER BY x ->> 'last' DESC) FROM (
        SELECT jsonb_build_object('id', b.uid, 'name', p.display_name, 'last', b.last, 'days', b.days, 'spiders', b.spiders, 'spars', b.spars) AS x
        FROM back b LEFT JOIN public.profiles p ON p.id = b.uid ORDER BY b.last DESC LIMIT 60) t)
  ) INTO answer;
  RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.admin_relaunch() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_relaunch() TO authenticated, service_role;

-- 3. The Growth numbers, told apart by whether a visitor already had an account. Two changes: the first step counts only people without one,
--    and each source also says how many players it brought back.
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
  by_week AS (
    SELECT a.wk, count(DISTINCT a.uid) AS active, count(DISTINCT a.uid) FILTER (WHERE date_trunc('week', p.joined AT TIME ZONE tz) < a.wk) AS returning_players,
      count(*) FILTER (WHERE a.kind = 'Added a spider') AS spiders, count(DISTINCT a.uid) FILTER (WHERE a.kind = 'Sparred') AS sparrers
    FROM acts a JOIN players p ON p.id = a.uid GROUP BY a.wk
  ),
  weekly AS (
    SELECT w.wk, coalesce(j.n, 0) AS joined, coalesce(a.active, 0) AS active, coalesce(a.returning_players, 0) AS returning_players, coalesce(a.spiders, 0) AS spiders, coalesce(a.sparrers, 0) AS sparrers,
      coalesce(v.n, 0) AS visitors, coalesce(c.spiders, 0) AS cup_spiders, coalesce(c.players, 0) AS cup_players
    FROM weeks w LEFT JOIN cups c ON c.wk = w.wk LEFT JOIN by_week a ON a.wk = w.wk
      LEFT JOIN (SELECT date_trunc('week', joined AT TIME ZONE tz) AS wk, count(*) AS n FROM players GROUP BY 1) j ON j.wk = w.wk
      LEFT JOIN (SELECT wk, count(DISTINCT visitor_id) AS n FROM views GROUP BY 1) v ON v.wk = w.wk
  ),
  firsts AS (SELECT p.id, p.joined, (SELECT min(c.at) FROM catches c WHERE c.uid = p.id) AS first_spider FROM players p),
  stretches AS MATERIALIZED (
    SELECT p.id, bool_or(a.at >= p.joined + interval '1 day' AND a.at < p.joined + interval '7 days') AS w1, bool_or(a.at >= p.joined + interval '7 days' AND a.at < p.joined + interval '28 days') AS w4,
      bool_or(a.at >= p.joined + interval '28 days' AND a.at < p.joined + interval '56 days') AS m2, bool_or(a.at >= p.joined + interval '56 days' AND a.at < p.joined + interval '84 days') AS m3,
      bool_or(a.at >= p.joined + interval '7 days') AS came_back, count(DISTINCT a.wk) FILTER (WHERE a.kind = 'Added a spider') AS spider_weeks
    FROM players p JOIN acts a ON a.uid = p.id GROUP BY p.id
  ),
  cohort AS (
    SELECT date_trunc('month', p.joined AT TIME ZONE tz) AS m, count(*) AS size, max(p.joined) AS newest, count(*) FILTER (WHERE f.first_spider < p.joined + interval '7 days') AS spider7,
      count(*) FILTER (WHERE t.w1) AS w1, count(*) FILTER (WHERE t.w4) AS w4, count(*) FILTER (WHERE t.m2) AS m2, count(*) FILTER (WHERE t.m3) AS m3
    FROM players p JOIN firsts f ON f.id = p.id LEFT JOIN stretches t ON t.id = p.id
    WHERE p.joined >= (date_trunc('month', now() AT TIME ZONE tz) - interval '15 months') AT TIME ZONE tz GROUP BY 1
  ),
  joiners AS (SELECT f.*, coalesce(t.spider_weeks, 0) AS spider_weeks, coalesce(t.came_back, false) AS came_back FROM firsts f LEFT JOIN stretches t ON t.id = f.id WHERE f.joined >= now() - interval '90 days'),
  arrivals AS (SELECT v.visitor_id, min(v.at) AS at, (array_agg(v.props ->> 'source' ORDER BY v.at) FILTER (WHERE v.props ? 'source'))[1] AS source FROM views v WHERE v.at >= now() - interval '90 days' GROUP BY 1),
  -- Browsers where someone logged in to an account they already had.
  regulars AS MATERIALIZED (
    SELECT DISTINCT r.visitor_id, r.at, r.source, p.id FROM arrivals r JOIN events e ON e.visitor_id = r.visitor_id AND e.created_at >= r.at JOIN players p ON p.id = e.user_id AND p.joined < r.at - interval '10 minutes'
  ),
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
    'steps', (SELECT jsonb_build_object('visitors', (SELECT count(*) FROM arrivals r WHERE r.source IS DISTINCT FROM 'email' AND NOT EXISTS (SELECT 1 FROM regulars k WHERE k.visitor_id = r.visitor_id)), 'joined', count(*), 'spider', count(first_spider), 'came_back', count(*) FILTER (WHERE came_back), 'second_week', count(*) FILTER (WHERE spider_weeks >= 2)) FROM joiners),
    'cohorts', (SELECT jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'size', size,
        'spider7', CASE WHEN newest < now() - interval '7 days' THEN spider7 END, 'w1', CASE WHEN newest < now() - interval '7 days' THEN w1 END, 'w4', CASE WHEN newest < now() - interval '28 days' THEN w4 END,
        'm2', CASE WHEN newest < now() - interval '56 days' THEN m2 END, 'm3', CASE WHEN newest < now() - interval '84 days' THEN m3 END) ORDER BY m DESC) FROM cohort),
    'features', (SELECT jsonb_agg(x ORDER BY (x ->> 'players')::int DESC, x ->> 'what') FROM (
        SELECT jsonb_build_object('what', kind, 'players', count(DISTINCT uid) FILTER (WHERE at >= now() - interval '28 days'), 'times', count(*) FILTER (WHERE at >= now() - interval '28 days'),
          'players_before', count(DISTINCT uid) FILTER (WHERE at < now() - interval '28 days')) AS x FROM acts WHERE at >= now() - interval '56 days' GROUP BY kind) f),
    'sources', (SELECT jsonb_agg(x ORDER BY (x ->> 'visitors')::int DESC, (x ->> 'joined')::int DESC) FROM (
        SELECT jsonb_build_object('source', source, 'visitors', sum(visitors), 'back', sum(back), 'joined', sum(joined), 'spider', sum(spider)) AS x FROM (
          SELECT coalesce(source, 'unknown') AS source, count(*) AS visitors, 0 AS back, 0 AS joined, 0 AS spider FROM arrivals GROUP BY 1
          UNION ALL SELECT coalesce(source, 'unknown'), 0, count(DISTINCT id), 0, count(DISTINCT id) FILTER (WHERE EXISTS (SELECT 1 FROM catches c WHERE c.uid = k.id AND c.at >= k.at)) FROM regulars k GROUP BY 1
          UNION ALL SELECT g.source, 0, 0, count(*), count(f.first_spider) FROM signups g JOIN firsts f ON f.id = g.user_id GROUP BY 1
        ) s GROUP BY source ORDER BY sum(visitors) DESC, sum(joined) DESC LIMIT 25) t),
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
