-- DevBlog Row Level Security (RLS) Setup

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'editor')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own display name" ON public.profiles;
CREATE POLICY "Users can update own display name"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Posts policies
DROP POLICY IF EXISTS "Public can read published posts" ON public.posts;
CREATE POLICY "Public can read published posts"
  ON public.posts FOR SELECT
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage posts" ON public.posts;
CREATE POLICY "Admins can manage posts"
  ON public.posts FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Post translations policies
DROP POLICY IF EXISTS "Public can read published translations" ON public.post_translations;
CREATE POLICY "Public can read published translations"
  ON public.post_translations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_id AND (p.status = 'published' OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Admins can manage translations" ON public.post_translations;
CREATE POLICY "Admins can manage translations"
  ON public.post_translations FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Comments policies
DROP POLICY IF EXISTS "Public can read visible comments" ON public.comments;
CREATE POLICY "Public can read visible comments"
  ON public.comments FOR SELECT
  USING (status = 'visible' OR public.is_admin());

DROP POLICY IF EXISTS "Users can delete own comments or admin" ON public.comments;
CREATE POLICY "Users can delete own comments or admin"
  ON public.comments FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- Reactions policies
DROP POLICY IF EXISTS "Public can read reaction counts" ON public.post_reactions;
CREATE POLICY "Public can read reaction counts"
  ON public.post_reactions FOR SELECT
  USING (true);

-- Bookmarks policies
DROP POLICY IF EXISTS "Users manage own bookmarks" ON public.post_bookmarks;
CREATE POLICY "Users manage own bookmarks"
  ON public.post_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Contact messages policies (admin read/update only)
DROP POLICY IF EXISTS "Admins manage contact messages" ON public.contact_messages;
CREATE POLICY "Admins manage contact messages"
  ON public.contact_messages FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());


-- Explicit schema & table grants for Supabase roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

GRANT SELECT ON public.posts, public.post_translations, public.comments, public.post_reactions TO anon, authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_bookmarks TO authenticated;
GRANT DELETE ON public.comments TO authenticated;
GRANT ALL ON public.posts, public.post_translations, public.comments, public.contact_messages TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_post_view(TEXT) TO anon, authenticated, service_role;
