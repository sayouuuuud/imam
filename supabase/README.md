# Database migrations

The three 20260810 migrations were recovered from the existing project's migration history. They are history, not a complete initial schema: the tables and policies predate them. In particular, `backfill_missing_slugs` changes data and must not be replayed manually against an established database. Reconcile the migration history and capture a backup before applying migrations to another project.

`seo_future_content_slugs` only assigns a slug when a record is published/activated without an editor-supplied slug. It does not backfill existing records. `rollbacks/seo_future_content_slugs.sql` removes the triggers and function but deliberately keeps any slugs already assigned, preserving public URLs. Run `scripts/test-seo-future-slugs.sh` against its isolated Docker database before modifying this migration or its rollback.

The rollback does not erase the recorded migration history. To enable this feature again after rollback, create and apply a new forward migration; do not rerun the old migrations against an established project.
