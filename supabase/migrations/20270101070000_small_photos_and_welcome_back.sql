-- 1. Small copies of players' photos. Players already add files to their own folder. This lets an admin add the copies for older photos, and nothing else.
DROP POLICY IF EXISTS "Admins add small copies" ON storage.objects;
CREATE POLICY "Admins add small copies" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'spiders' AND name ~ '^[0-9a-f-]{36}/[^/]+\.small\.jpg$' AND public.has_role(auth.uid(), 'admin'::public.app_role));

-- 2. Players who have been away for 90 days see the welcome once more, because the game they knew has changed.
UPDATE public.profile_settings s SET has_completed_onboarding = false
FROM auth.users u JOIN public.profiles p ON p.id = u.id
WHERE s.id = u.id AND s.has_completed_onboarding AND NOT coalesce(p.is_demo, false)
  AND coalesce(u.last_sign_in_at, u.created_at) < now() - interval '90 days'
  AND NOT EXISTS (SELECT 1 FROM public.app_events e WHERE e.user_id = u.id AND e.created_at >= now() - interval '90 days')
  AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin');
