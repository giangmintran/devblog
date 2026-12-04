-- Explicit schema, table, sequence, and function privileges for Supabase roles
-- (RLS policies in 002_rls_and_storage.sql still govern row-level access for anon/authenticated)

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Full access for backend service_role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Public & authenticated privileges (enforced by RLS)
GRANT SELECT ON public.posts, public.post_translations, public.comments, public.post_reactions TO anon, authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_bookmarks TO authenticated;
GRANT DELETE ON public.comments TO authenticated;
GRANT ALL ON public.posts, public.post_translations, public.comments, public.contact_messages TO authenticated;

-- RPC execution
GRANT EXECUTE ON FUNCTION public.increment_post_view(TEXT) TO anon, authenticated, service_role;

-- Ensure future tables/sequences also inherit privileges for service_role
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO service_role;
