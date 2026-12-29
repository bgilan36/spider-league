-- Our own spider identifier (BioCLIP 2 on Cloud Run) looks at new photos in the background, next to the
-- AI that answers players. Nothing here changes what a player sees. It only keeps both answers so they can be compared.

CREATE TABLE public.spider_vision_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  url text CHECK (url IS NULL OR url ~ '^https://[a-z0-9.-]+\.run\.app$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.spider_vision_settings (id) VALUES (1);

CREATE TABLE public.species_model_comparisons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'upload',
  -- What the player was told.
  outcome text NOT NULL,
  answer_name text, answer_level text, answer_family text, answer_confidence integer, answer_ms integer, answer_readers text,
  -- What BioCLIP 2 made of the same photo. `picked` is its likeliest species for the area.
  bioclip_ok boolean NOT NULL,
  bioclip_error text, picked text, picked_p real, bioclip jsonb, bioclip_ms integer, bioclip_cold boolean,
  same_species boolean, same_genus boolean, same_family boolean
);
CREATE INDEX species_model_comparisons_created_idx ON public.species_model_comparisons (created_at DESC);

ALTER TABLE public.spider_vision_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.species_model_comparisons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.spider_vision_settings, public.species_model_comparisons FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.species_model_comparisons TO authenticated;
GRANT ALL ON public.spider_vision_settings, public.species_model_comparisons TO service_role;
CREATE POLICY "Admins read model comparisons" ON public.species_model_comparisons
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- The password between our two servers is made here and kept encrypted. Cloud Run is only given its fingerprint.
SELECT vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'spider_vision_key', 'Lets spider-identify call the Cloud Run spider identifier')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'spider_vision_key');

CREATE FUNCTION public.get_spider_vision()
RETURNS TABLE(url text, key text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT s.url, k.decrypted_secret
  FROM public.spider_vision_settings s
  JOIN vault.decrypted_secrets k ON k.name = 'spider_vision_key'
  WHERE s.id = 1 AND s.enabled AND s.url IS NOT NULL;
$function$;
REVOKE ALL ON FUNCTION public.get_spider_vision() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_spider_vision() TO service_role;
