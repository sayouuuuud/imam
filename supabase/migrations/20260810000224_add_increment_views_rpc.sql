create or replace function public.increment_views(p_table text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_table not in ('sermons', 'articles', 'books', 'lessons', 'media') then
    raise exception 'invalid table: %', p_table;
  end if;

  execute format(
    'update %I set views_count = coalesce(views_count, 0) + 1 where id = $1',
    p_table
  ) using p_id;
end;
$$;

revoke all on function public.increment_views(text, uuid) from public;
grant execute on function public.increment_views(text, uuid) to service_role;
