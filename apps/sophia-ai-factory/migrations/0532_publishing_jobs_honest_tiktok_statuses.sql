-- Widen publishing_jobs.status CHECK constraint to allow honest non-public
-- TikTok distribution states ('draft_pending_manual' and 'live_private').
-- Preserves all columns, defaults, constraints, and indexes from migrations
-- 0091, 0101, 0103, 0121, 0493, 0502, 0525, and 0526.
-- Safe to re-run: staging table drops if present and indexes use IF NOT EXISTS.

PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS publishing_jobs_new;

CREATE TABLE publishing_jobs_new (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  video_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN (
    'scheduled',
    'uploading',
    'processing',
    'live',
    'draft_pending_manual',
    'live_private',
    'failed'
  )),
  caption TEXT,
  hashtags_json TEXT,
  product_link TEXT,
  scheduled_at INTEGER NOT NULL,
  started_at INTEGER,
  finished_at INTEGER,
  retry_count INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at INTEGER NOT NULL,
  provider TEXT NOT NULL DEFAULT '',
  privacy_status TEXT DEFAULT 'public',
  title TEXT,
  claim_token TEXT,
  claimed_at INTEGER,
  external_post_id TEXT,
  reconciliation_state TEXT CHECK (
    reconciliation_state IS NULL OR reconciliation_state IN (
      'reconciliation_required',
      'reconciled_retry_safe',
      'reconciled_live',
      'reconciled_failed'
    )
  ),
  dispatch_generation INTEGER NOT NULL DEFAULT 0
);

INSERT INTO publishing_jobs_new (
  id,
  tenant_id,
  video_id,
  channel_id,
  status,
  caption,
  hashtags_json,
  product_link,
  scheduled_at,
  started_at,
  finished_at,
  retry_count,
  error,
  created_at,
  provider,
  privacy_status,
  title,
  claim_token,
  claimed_at,
  external_post_id,
  reconciliation_state,
  dispatch_generation
)
SELECT
  id,
  tenant_id,
  video_id,
  channel_id,
  status,
  caption,
  hashtags_json,
  product_link,
  scheduled_at,
  started_at,
  finished_at,
  retry_count,
  error,
  created_at,
  provider,
  privacy_status,
  title,
  claim_token,
  claimed_at,
  external_post_id,
  reconciliation_state,
  dispatch_generation
FROM publishing_jobs;

DROP TABLE publishing_jobs;
ALTER TABLE publishing_jobs_new RENAME TO publishing_jobs;

CREATE INDEX IF NOT EXISTS idx_publishing_jobs_tenant_status_sched
  ON publishing_jobs(tenant_id, status, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_pub_jobs_status_sched
  ON publishing_jobs(status, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_pub_jobs_tenant
  ON publishing_jobs(tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pub_jobs_provider_status
  ON publishing_jobs(provider, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_publishing_jobs_unique_active
  ON publishing_jobs (video_id, channel_id)
  WHERE status IN ('scheduled', 'uploading', 'processing');

CREATE INDEX IF NOT EXISTS idx_publishing_jobs_reconciliation
  ON publishing_jobs(reconciliation_state, status)
  WHERE reconciliation_state IS NOT NULL;

PRAGMA foreign_keys = ON;
