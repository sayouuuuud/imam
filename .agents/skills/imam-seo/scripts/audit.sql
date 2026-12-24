-- Read-only. One aggregate per type, with optional inventory output (see end).
-- No key, admin data, body, title or unpublished identifier in aggregate output.
WITH raw AS (
  SELECT 'sermons' AS kind, id, title, slug, description AS descr, seo_description AS seo,
         content AS body, concat_ws('',thumbnail_path,thumbnail) AS image, category_id,
         publish_status, is_active, created_at, updated_at, 'khutba' AS prefix
    FROM public.sermons
  UNION ALL SELECT 'articles', id, title, slug, excerpt, seo_description, content,
         concat_ws('',featured_image,thumbnail), category_id, publish_status, is_active, created_at, updated_at, 'articles'
    FROM public.articles
  UNION ALL SELECT 'books', id, title, slug, description, NULL, NULL,
         concat_ws('',cover_image_path,cover_image), category_id, publish_status, is_active, created_at, updated_at, 'books'
    FROM public.books
  UNION ALL SELECT 'lessons', id, title, slug, description, NULL, content,
         concat_ws('',thumbnail_path,thumbnail), category_id, publish_status, is_active, created_at, updated_at, 'dars'
    FROM public.lessons
  UNION ALL SELECT 'media', id, title, NULL, description, NULL, NULL, thumbnail,
         category_id, publish_status, is_active, created_at, updated_at, 'videos'
    FROM public.media WHERE type='video'
), norm AS (
 SELECT *, publish_status='published' AND is_active IS NOT FALSE AS visible,
      nullif(btrim(regexp_replace(replace(title,chr(160),' '),'[[:space:]]+',' ','g')),'') AS t,
      nullif(btrim(slug),'') AS s,
      nullif(btrim(regexp_replace(replace(replace(descr,chr(160),' '),'&nbsp;',' '),'<[^>]+>|[[:space:]]+',' ','g')),'') AS d,
      nullif(btrim(seo),'') AS m
 FROM raw
), tagged AS (
 SELECT *, count(*) FILTER (WHERE visible) OVER (PARTITION BY kind,t) AS title_freq,
           count(*) FILTER (WHERE visible) OVER (PARTITION BY kind,d) AS desc_freq,
           count(*) FILTER (WHERE visible) OVER (PARTITION BY kind,s) AS slug_freq
 FROM norm
), work AS (
 SELECT kind, id, prefix, slug, created_at, updated_at, visible,
   array_remove(ARRAY[
     CASE WHEN t IS NULL THEN 'TITLE_EMPTY' END,
     CASE WHEN t IS NOT NULL AND title_freq>1 THEN 'TITLE_REPEAT' END,
     CASE WHEN t IS DISTINCT FROM title THEN 'TITLE_SPACING' END,
     CASE WHEN kind<>'media' AND s IS NULL THEN 'SLUG_MISSING' END,
     CASE WHEN s IS NOT NULL AND (slug_freq>1 OR s<>slug OR s ~ '[/?#%[:space:]]'
        OR (kind='lessons' AND lower(s) IN ('fiqh','seerah'))) THEN 'SLUG_CHECK' END,
     CASE WHEN d IS NULL THEN 'DESC_EMPTY' END,
     CASE WHEN d='السيد مراد سلامة' THEN 'DESC_NAME' END,
     CASE WHEN d IS NOT NULL AND desc_freq>1 THEN 'DESC_REPEAT' END,
     CASE WHEN kind IN ('articles','sermons') AND m IS NULL THEN 'SEO_EMPTY' END,
     CASE WHEN m ~ '<[^>]+>' THEN 'SEO_HTML' END,
     CASE WHEN category_id IS NULL THEN 'NO_CATEGORY' END,
     CASE WHEN nullif(btrim(image),'') IS NULL THEN 'NO_IMAGE_FIELD' END,
     CASE WHEN kind IN ('sermons','articles') AND nullif(btrim(body),'') IS NULL THEN 'NO_BODY' END,
     CASE WHEN created_at IS NULL OR updated_at<created_at OR created_at>now() THEN 'DATE_CHECK' END
   ],NULL) AS flags
 FROM tagged
)
-- OUTPUT: replace the remaining SELECT for a private per-record export
SELECT kind, count(*) FILTER (WHERE visible) AS published,
       count(*) FILTER (WHERE visible IS NOT TRUE) AS excluded,
       count(*) FILTER (WHERE visible AND cardinality(flags)=0) AS clear_initial,
       (SELECT jsonb_object_agg(flag,n ORDER BY flag) FROM (
          SELECT flag,count(*) AS n FROM work w CROSS JOIN LATERAL unnest(w.flags) AS flag
          WHERE w.kind=k.kind AND w.visible GROUP BY flag
       ) counts) AS findings
FROM work k GROUP BY kind ORDER BY kind;
-- Inventory variant (replace, don't append; one statement):
-- SELECT kind, id::text AS id, prefix, slug, created_at, updated_at, flags
-- FROM work WHERE visible ORDER BY kind,id;
