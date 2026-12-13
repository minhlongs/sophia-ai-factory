-- Migration 0532: Add idempotent indexes for distribution_plans (split from 0531)
-- Split from 0531 so 0531 remains a pure ADD COLUMN migration for guard_add_column()
-- parity on databases where asset_id and metadata already exist.

CREATE INDEX IF NOT EXISTS idx_dist_plans_asset ON distribution_plans(asset_id);
CREATE INDEX IF NOT EXISTS idx_dist_plans_status ON distribution_plans(status);
