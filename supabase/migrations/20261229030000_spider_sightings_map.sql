-- The rebuilt heat map shows which spiders were seen where, so it needs more than bare points.
-- Only players who share locations are included, demo accounts are left out, and positions are
-- rounded to about a mile on top of the random offset added at upload.
CREATE OR REPLACE FUNCTION public.get_spider_sightings()
RETURNS TABLE(
  id uuid, owner_id uuid, owner_name text, nickname text, species text, image_url text, rarity text, power_score integer,
  place text, latitude double precision, longitude double precision, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT s.id, s.owner_id, p.display_name, s.nickname, s.species, s.image_url, s.rarity::text, s.power_score,
         -- Some places were saved as bare coordinates. Those have no name worth showing.
         CASE WHEN s.location_name ~ '^\s*-?\d+(\.\d+)?\s*,' THEN NULL ELSE s.location_name END,
         (round(s.latitude / 0.02) * 0.02)::double precision, (round(s.longitude / 0.02) * 0.02)::double precision, s.created_at
  FROM public.spiders s
  JOIN public.profile_settings ps ON ps.id = s.owner_id AND ps.share_spider_locations = true
  JOIN public.profiles p ON p.id = s.owner_id AND p.is_demo = false
  WHERE s.is_approved = true AND s.latitude IS NOT NULL AND s.longitude IS NOT NULL
  ORDER BY s.created_at DESC
  LIMIT 5000;
$function$;
REVOKE ALL ON FUNCTION public.get_spider_sightings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_spider_sightings() TO authenticated, service_role;
