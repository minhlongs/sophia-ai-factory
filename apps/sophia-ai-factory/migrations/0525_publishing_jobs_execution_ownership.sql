-- Execution ownership and reconciliation state for durable publishing jobs.
-- Adds nullable columns without altering the existing status CHECK constraint.

ALTER TABLE publishing_jobs ADD COLUMN claim_token TEXT;
ALTER TABLE publishing_jobs ADD COLUMN claimed_at INTEGER;
ALTER TABLE publishing_jobs ADD COLUMN external_post_id TEXT;
ALTER TABLE publishing_jobs ADD COLUMN reconciliation_state TEXT CHECK (
  reconciliation_state IS NULL OR reconciliation_state IN (
    'reconciliation_required',
    'reconciled_retry_safe',
    'reconciled_live',
    'reconciled_failed'
  )
);

CREATE INDEX IF NOT EXISTS idx_publishing_jobs_reconciliation
  ON publishing_jobs(reconciliation_state, status)
  WHERE reconciliation_state IS NOT NULL;
