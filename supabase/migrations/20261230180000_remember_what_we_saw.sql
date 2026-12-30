-- Part 1 of 2. Safe to run while the old site is still live: nothing a player does today changes.
-- Each time we identify a photo, the server keeps its own copy of the answer. When the player saves the spider,
-- its species and attributes are read from here instead of being taken from the browser.
CREATE TABLE public.spider_finds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Fingerprint of the photo we looked at.
  seed text NOT NULL,
  -- 'identified' has answers to choose from. After 'unclear' and 'unavailable' the player names the kind.
  status text NOT NULL CHECK (status IN ('identified', 'unclear', 'unavailable')),
  choices jsonb NOT NULL DEFAULT '[]'::jsonb,
  used_at timestamptz,
  spider_id uuid REFERENCES public.spiders(id) ON DELETE SET NULL
);
CREATE INDEX spider_finds_user_idx ON public.spider_finds (user_id, created_at DESC);
CREATE INDEX spider_finds_seed_idx ON public.spider_finds (seed) WHERE spider_id IS NOT NULL;
CREATE INDEX spider_finds_spider_idx ON public.spider_finds (spider_id);

-- Players never read or write this themselves.
ALTER TABLE public.spider_finds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.spider_finds FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.spider_finds TO service_role;
