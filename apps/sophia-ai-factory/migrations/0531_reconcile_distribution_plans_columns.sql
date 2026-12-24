-- Migration 0531: Ensure distribution_plans indexes exist (idempotent)
-- Production D1 (sophia-raas-db) already has distribution_plans.asset_id and
-- distribution_plans.metadata from 0258_distribution_tables.sql, so ADD COLUMN
-- statements are intentionally omitted to avoid unrecorded-drift halts in
-- scripts/apply-migrations.sh guard_add_column().

CREATE INDEX IF NOT EXISTS idx_dist_plans_asset ON distribution_plans(asset_id);
CREATE INDEX IF NOT EXISTS idx_dist_plans_status ON distribution_plans(status);
