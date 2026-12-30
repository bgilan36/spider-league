-- 1. Nobody is without a picture. Until a player picks one, they have one of the league's own spiders.
--    The sum matches defaultAvatar() in src/lib/avatars.ts, so nobody's spider changes when this runs.
CREATE OR REPLACE FUNCTION public.default_avatar(p_user uuid)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
DECLARE
  n bigint := 0;
  id text := p_user::text;
  names text[] := ARRAY['jumper','wolf','weaver','widow','ogre','crab','tarantula','peacock'];
BEGIN
  FOR i IN 1..length(id) LOOP
    n := (n * 31 + ascii(substr(id, i, 1))) % 4294967296;
  END LOOP;
  RETURN 'https://spiderleague.app/avatars/' || names[(n % 8) + 1] || '.webp';
END $$;

CREATE OR REPLACE FUNCTION public.never_without_a_picture()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF coalesce(btrim(NEW.avatar_url), '') = '' THEN
    NEW.avatar_url := public.default_avatar(NEW.id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS never_without_a_picture ON public.profiles;
CREATE TRIGGER never_without_a_picture BEFORE INSERT OR UPDATE OF avatar_url ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.never_without_a_picture();

UPDATE public.profiles SET avatar_url = public.default_avatar(id) WHERE coalesce(btrim(avatar_url), '') = '';

-- 2. "This week" on the leaderboard is the Cup's week: Monday to Sunday, Pacific time.
--    The older weekly ranking stopped on Saturday, so Sunday's catches never counted. Starter spiders don't count either.
CREATE OR REPLACE FUNCTION public.get_user_rankings_this_week()
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, spider_count integer, ranking_score integer, top_spider jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT s.owner_id, p.display_name, p.avatar_url, count(*)::integer,
    (sum(s.power_score) + sum(coalesce(s.xp, 0)))::integer,
    (array_agg(jsonb_build_object('id', s.id, 'nickname', s.nickname, 'species', s.species, 'image_url', s.image_url, 'power_score', s.power_score, 'rarity', s.rarity) ORDER BY s.power_score DESC, s.created_at))[1]
  FROM public.spiders s
  JOIN public.profiles p ON p.id = s.owner_id
  WHERE s.is_approved AND NOT coalesce(p.is_demo, false)
    AND s.image_url NOT LIKE '%/starter-spider.png%'
    AND s.created_at >= date_trunc('week', now() AT TIME ZONE 'America/Los_Angeles') AT TIME ZONE 'America/Los_Angeles'
  GROUP BY s.owner_id, p.display_name, p.avatar_url
  ORDER BY 5 DESC, 4 DESC, 1;
$$;
REVOKE ALL ON FUNCTION public.get_user_rankings_this_week() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_rankings_this_week() TO anon, authenticated, service_role;
