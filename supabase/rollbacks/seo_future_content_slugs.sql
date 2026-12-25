-- Stop generating future slugs while preserving every slug already assigned.
-- Existing UUID redirects and newly minted URLs therefore continue to work.
begin;
drop trigger if exists seo_assign_slug_before_publish on public.articles;
drop trigger if exists seo_assign_slug_before_publish on public.sermons;
drop trigger if exists seo_assign_slug_before_publish on public.lessons;
drop trigger if exists seo_assign_slug_before_publish on public.books;
drop function if exists public.seo_assign_slug_v1();
commit;
