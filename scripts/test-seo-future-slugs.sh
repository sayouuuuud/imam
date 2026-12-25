#!/usr/bin/env bash
# Runs only against a new, network-isolated disposable PostgreSQL container.
set -euo pipefail
root_dir="$(cd "$(dirname "$0")/.." && pwd)"
container_name="imam-seo-slug-test-$$-${RANDOM}"
started=0
cleanup() {
  if [ "$started" = 1 ]; then docker rm -f "$container_name" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT

docker run -d --rm --name "$container_name" --network none \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
started=1
for attempt in $(seq 1 60); do
  if docker exec "$container_name" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  if [ "$attempt" = 60 ]; then echo 'Disposable database did not start' >&2; exit 1; fi
  sleep 0.5
done

psql_test() { docker exec -i "$container_name" psql -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
psql_test <<'SQL'
create role authenticated nologin;
create role anon nologin;
create role service_role nologin;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create table public.articles(id uuid primary key default gen_random_uuid(), title text not null, slug text unique, publish_status text default 'draft', is_active boolean default true);
create table public.sermons (like public.articles including all);
create table public.lessons (like public.articles including all);
create table public.books (like public.articles including all);
grant usage on schema public to authenticated;
grant select,insert,update on public.articles,public.sermons,public.lessons,public.books to authenticated;
alter table public.articles enable row level security;
create policy allow_test_insert on public.articles for insert to authenticated with check (true);
create policy allow_test_select on public.articles for select to authenticated using (true);
create policy allow_test_update on public.articles for update to authenticated using (true) with check (true);
insert into public.articles(id,title,slug) values ('00000000-0000-4000-8000-000000000001','عنوان قديم',null),('00000000-0000-4000-8000-000000000002','عنوان يدوي','custom-old');
SQL
psql_test < "$root_dir/supabase/migrations/20261225045137_seo_future_content_slugs.sql"
psql_test < "$root_dir/supabase/migrations/20261225045230_seo_restrict_slug_trigger_execution.sql"
psql_test <<'SQL'
set role authenticated;
insert into public.articles(id,title,publish_status) values ('88888888-8888-4888-8888-888888888888','عنوان مبدئي','draft');
update public.articles set title='خُطْبَةُ الصَّلَاةِ والأخلاق' where id='88888888-8888-4888-8888-888888888888';
do $$ begin if (select slug from public.articles where id='88888888-8888-4888-8888-888888888888') is not null then raise exception 'draft received a slug'; end if; end $$;
update public.articles set publish_status='published' where id='88888888-8888-4888-8888-888888888888';
update public.articles set title='عنوان معدل',publish_status='published' where id='88888888-8888-4888-8888-888888888888';
insert into public.articles(id,title,slug,publish_status) values ('99999999-9999-4999-8999-999999999999','عنوان يدوي','manual-slug','published');
insert into public.articles(id,title,publish_status,is_active) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','عنوان مخفي','published',false);
do $$ begin if (select slug from public.articles where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') is not null then raise exception 'inactive content received a slug'; end if; end $$;
update public.articles set title='عنوان بعد التفعيل',is_active=true where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
do $$ begin if (select slug from public.articles where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') <> 'عنوان-بعد-التفعيل-eeeeeeeeeeee4eee8eeeeeeeeeeeeeee' then raise exception 'activation slug incorrect'; end if; end $$;
reset role;
insert into public.sermons(id,title,publish_status) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','عنوان خطبة','published');
insert into public.lessons(id,title,publish_status) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','fiqh','published');
insert into public.books(id,title,publish_status) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','!!!','published');
insert into public.books(id,title,slug,publish_status) values ('ffffffff-ffff-4fff-8fff-ffffffffffff','عنوان مسافات',U&' \00A0\200B','published');
do $$ begin
 if (select slug from public.articles where id='00000000-0000-4000-8000-000000000001') is not null then raise exception 'existing blank slug changed'; end if;
 if (select slug from public.articles where id='00000000-0000-4000-8000-000000000002') <> 'custom-old' then raise exception 'existing manual slug changed'; end if;
 if (select slug from public.articles where id='88888888-8888-4888-8888-888888888888') <> 'خطبة-الصلاة-والأخلاق-88888888888848888888888888888888' then raise exception 'slug normalization or stability failed'; end if;
 if (select slug from public.articles where id='99999999-9999-4999-8999-999999999999') <> 'manual-slug' then raise exception 'manual slug overwritten'; end if;
 if (select slug from public.lessons where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')='fiqh' then raise exception 'reserved slug'; end if;
 if (select slug from public.books where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc') not like 'item-%' then raise exception 'empty stem'; end if;
 if (select slug from public.books where id='ffffffff-ffff-4fff-8fff-ffffffffffff') <> 'عنوان-مسافات-ffffffffffff4fff8fffffffffffffff' then raise exception 'blank Unicode slug not filled'; end if;
 if (select slug from public.sermons where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is null then raise exception 'no sermon slug'; end if;
 if has_function_privilege('authenticated','public.seo_assign_slug_v1()','execute') then raise exception 'trigger function exposed'; end if;
 if has_function_privilege('anon','public.seo_assign_slug_v1()','execute') or has_function_privilege('service_role','public.seo_assign_slug_v1()','execute') then raise exception 'trigger function exposed to another API role'; end if;
end $$;
SQL
psql_test -c "insert into public.articles(title,publish_status) select 'عنوان نشر مكرر','published' from generate_series(1,100);" &
pid_one=$!
psql_test -c "insert into public.articles(title,publish_status) select 'عنوان نشر مكرر','published' from generate_series(1,100);" &
pid_two=$!
wait "$pid_one"
wait "$pid_two"
psql_test <<'SQL'
do $$ begin
 if (select count(*) from public.articles where title='عنوان نشر مكرر') <> 200 or
    (select count(distinct slug) from public.articles where title='عنوان نشر مكرر') <> 200 then
   raise exception 'concurrent generated slugs are not unique';
 end if;
end $$;
SQL
psql_test < "$root_dir/supabase/rollbacks/seo_future_content_slugs.sql"
psql_test <<'SQL'
insert into public.books(id,title,publish_status) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','بعد التراجع','published');
do $$ begin
 if (select slug from public.articles where id='88888888-8888-4888-8888-888888888888') <> 'خطبة-الصلاة-والأخلاق-88888888888848888888888888888888' then raise exception 'published slug lost on rollback'; end if;
 if (select slug from public.books where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd') is not null then raise exception 'trigger not removed'; end if;
end $$;
SQL
printf 'Future slug and rollback tests passed on isolated PostgreSQL 17.\n'
