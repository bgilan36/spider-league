-- Our own spider identifier can now answer players first, with the AI models as backup.
-- To go back to the AI models at once: UPDATE public.spider_vision_settings SET leads = false;
ALTER TABLE public.spider_vision_settings ADD COLUMN leads boolean NOT NULL DEFAULT false;

DROP FUNCTION public.get_spider_vision();
CREATE FUNCTION public.get_spider_vision()
RETURNS TABLE(url text, key text, leads boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT s.url, k.decrypted_secret, s.leads
  FROM public.spider_vision_settings s
  JOIN vault.decrypted_secrets k ON k.name = 'spider_vision_key'
  WHERE s.id = 1 AND s.enabled AND s.url IS NOT NULL;
$function$;
REVOKE ALL ON FUNCTION public.get_spider_vision() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_spider_vision() TO service_role;

-- On fresh photos the misses were all between 70% and 80% sure, so a species now needs 80%. Below that, players see the genus.
UPDATE public.species_id_config SET min_confidence = 80, updated_at = now() WHERE id = 1 AND min_confidence = 70;
