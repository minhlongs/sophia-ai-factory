-- Migration 0531: Reconcile distribution_plans columns shadowed by 0238 vs 0258
-- Migration 0238 created distribution_plans without asset_id and metadata.
-- Migration 0258 used CREATE TABLE IF NOT EXISTS and was silently skipped.
-- plan-creator.ts inserts asset_id and metadata into distribution_plans.
-- Kept pure ADD COLUMN so guard_add_column() in apply-migrations.sh can safely
-- skip & record when both columns already exist; indexes live in 0532.

ALTER TABLE distribution_plans ADD COLUMN asset_id TEXT;
ALTER TABLE distribution_plans ADD COLUMN metadata TEXT;
