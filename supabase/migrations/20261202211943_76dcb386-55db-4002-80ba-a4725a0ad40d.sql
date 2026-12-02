-- 1. weekly_entries: players can only read their own entries (admins can read all)
DROP POLICY IF EXISTS "Entries viewable by signed-in players" ON public.weekly_entries;
CREATE POLICY "Players can view their own weekly entries"
ON public.weekly_entries
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- 2. matchups: only matchup participants or admins can read matchups
DROP POLICY IF EXISTS "Matchups viewable by authenticated users" ON public.matchups;
CREATE POLICY "Participants can view their own matchups"
ON public.matchups
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_a_id
  OR auth.uid() = user_b_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- 3. global_chat_messages: signed-in players see messages within their own real/demo environment
DROP POLICY IF EXISTS "Authenticated users can view global chat" ON public.global_chat_messages;
CREATE POLICY "Authenticated users can view global chat"
ON public.global_chat_messages
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR (NOT public.is_demo_user(user_id) AND NOT public.is_demo_user(auth.uid()))
  OR (public.is_demo_user(user_id) AND public.is_demo_user(auth.uid()))
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- 4. profile_wall_likes: signed-in players can view likes on wall posts they can access
DROP POLICY IF EXISTS "Users can view all likes" ON public.profile_wall_likes;
CREATE POLICY "Authenticated users can view wall likes"
ON public.profile_wall_likes
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.profile_wall_posts p
    WHERE p.id = profile_wall_likes.post_id
  )
);

-- 5. profile_wall_spider_reactions: signed-in players can view reactions on wall posts they can access
DROP POLICY IF EXISTS "Users can view all spider reactions" ON public.profile_wall_spider_reactions;
CREATE POLICY "Authenticated users can view wall spider reactions"
ON public.profile_wall_spider_reactions
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.profile_wall_posts p
    WHERE p.id = profile_wall_spider_reactions.post_id
  )
);

-- 6. profile_wall_replies: signed-in players can view replies on wall posts they can access
DROP POLICY IF EXISTS "Replies are viewable by everyone" ON public.profile_wall_replies;
CREATE POLICY "Authenticated users can view wall replies"
ON public.profile_wall_replies
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.profile_wall_posts p
    WHERE p.id = profile_wall_replies.post_id
  )
);

-- 7. user_badges: signed-in players see badges within their own real/demo environment
DROP POLICY IF EXISTS "Users can view all user badges" ON public.user_badges;
CREATE POLICY "Authenticated users can view user badges"
ON public.user_badges
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR (NOT public.is_demo_user(user_id) AND NOT public.is_demo_user(auth.uid()))
  OR (public.is_demo_user(user_id) AND public.is_demo_user(auth.uid()))
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- 8. species_collected: signed-in players see species collections within their own real/demo environment
DROP POLICY IF EXISTS "Anyone can view species collections" ON public.species_collected;
CREATE POLICY "Authenticated users can view species collections"
ON public.species_collected
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR (NOT public.is_demo_user(user_id) AND NOT public.is_demo_user(auth.uid()))
  OR (public.is_demo_user(user_id) AND public.is_demo_user(auth.uid()))
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);