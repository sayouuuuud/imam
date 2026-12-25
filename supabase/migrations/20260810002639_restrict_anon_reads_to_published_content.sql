-- The SELECT policies on the content tables were named "Public can view
-- published X" but their USING clause was literally `true`, so an anonymous
-- visitor (or Googlebot) could read drafts straight from the REST API. The
-- only thing hiding drafts was the app-level `.eq("publish_status",
-- "published")` filter in each page.
--
-- These policies now enforce what their names always claimed. Admins are
-- unaffected: the separate "Auth can manage X" ALL policy is permissive and
-- OR's with these, so authenticated sessions still read drafts, and
-- service_role bypasses RLS entirely.

drop policy if exists "Public can view published sermons" on public.sermons;
create policy "Public can view published sermons"
  on public.sermons for select to anon
  using (publish_status = 'published' and is_active is not false);

drop policy if exists "Public can view published lessons" on public.lessons;
create policy "Public can view published lessons"
  on public.lessons for select to anon
  using (publish_status = 'published' and is_active is not false);

drop policy if exists "Public can view published books" on public.books;
create policy "Public can view published books"
  on public.books for select to anon
  using (publish_status = 'published' and is_active is not false);

drop policy if exists "Public can view published articles" on public.articles;
create policy "Public can view published articles"
  on public.articles for select to anon
  using (publish_status = 'published' and is_active is not false);

drop policy if exists "Public read media" on public.media;
create policy "Public can view published media"
  on public.media for select to anon
  using (publish_status = 'published' and is_active is not false);
