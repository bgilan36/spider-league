REVOKE EXECUTE ON FUNCTION public.start_spider_skirmish(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_private_league_with_invite(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.claim_private_league_invite(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_my_week_veteran(uuid) FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.private_leagues, public.private_league_members, public.private_league_invites FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_spider_skirmish(uuid, text), public.create_private_league_with_invite(text), public.claim_private_league_invite(text), public.set_my_week_veteran(uuid) TO service_role;