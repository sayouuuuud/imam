-- Assign a stable slug when content becomes public without an editor slug.
-- Existing rows are not backfilled; draft titles may change before publication.
create function public.seo_assign_slug_v1()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  stem text;
begin
  if new.publish_status = 'published' and new.is_active is not false and
     (new.slug is null or regexp_replace(new.slug, U&'[[:space:]\00A0\200B-\200F\FEFF]', '', 'g') = '') then
    -- Strip Arabic vowel marks and tatweel from the URL only; never the title.
    stem := regexp_replace(normalize(coalesce(new.title, ''), NFKC),
      U&'[\0610-\061A\064B-\065F\0670\06D6-\06ED\0640]', '', 'g');
    stem := btrim(left(regexp_replace(lower(stem), '[^[:alnum:]]+', '-', 'g'), 64), '-');
    if stem = '' then stem := 'item'; end if;
    -- The complete UUID keeps concurrent identical titles distinct and avoids
    -- reserved words and strings indistinguishable from a UUID route.
    new.slug := stem || '-' || replace(new.id::text, '-', '');
  end if;
  return new;
end;
$$;

-- Trigger functions are not application endpoints.
revoke all on function public.seo_assign_slug_v1() from public;

create trigger seo_assign_slug_before_publish
before insert or update of publish_status, is_active on public.articles for each row execute function public.seo_assign_slug_v1();
create trigger seo_assign_slug_before_publish
before insert or update of publish_status, is_active on public.sermons for each row execute function public.seo_assign_slug_v1();
create trigger seo_assign_slug_before_publish
before insert or update of publish_status, is_active on public.lessons for each row execute function public.seo_assign_slug_v1();
create trigger seo_assign_slug_before_publish
before insert or update of publish_status, is_active on public.books for each row execute function public.seo_assign_slug_v1();
