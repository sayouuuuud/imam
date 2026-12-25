-- Backfill slug for every sermons/articles/books/lessons row that is
-- missing one, using the same convention already used by existing rows:
-- "arabic-title-with-hyphens-xxxx" (4 lowercase hex chars for uniqueness).
update sermons
set slug = trim(both '-' from regexp_replace(left(title, 100), '[^ء-يa-zA-Z0-9]+', '-', 'g'))
  || '-' || substr(md5(id::text || random()::text), 1, 4)
where slug is null or trim(slug) = '';

update articles
set slug = trim(both '-' from regexp_replace(left(title, 100), '[^ء-يa-zA-Z0-9]+', '-', 'g'))
  || '-' || substr(md5(id::text || random()::text), 1, 4)
where slug is null or trim(slug) = '';

update books
set slug = trim(both '-' from regexp_replace(left(title, 100), '[^ء-يa-zA-Z0-9]+', '-', 'g'))
  || '-' || substr(md5(id::text || random()::text), 1, 4)
where slug is null or trim(slug) = '';

update lessons
set slug = trim(both '-' from regexp_replace(left(title, 100), '[^ء-يa-zA-Z0-9]+', '-', 'g'))
  || '-' || substr(md5(id::text || random()::text), 1, 4)
where slug is null or trim(slug) = '';
