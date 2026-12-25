-- Supabase may grant API roles EXECUTE by default on new functions.
-- Trigger invocation does not require callers to execute the trigger function.
revoke all on function public.seo_assign_slug_v1() from anon, authenticated, service_role;
