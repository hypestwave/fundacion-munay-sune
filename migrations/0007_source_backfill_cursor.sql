ALTER TABLE observatory_sources
  ADD COLUMN backfill_offset INT UNSIGNED NOT NULL DEFAULT 0 AFTER last_sync_count,
  ADD COLUMN backfill_complete BOOLEAN NOT NULL DEFAULT FALSE AFTER backfill_offset;
