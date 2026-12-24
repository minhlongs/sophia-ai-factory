-- Migration 0529: Reconcile commission_ledger & payout_batches schema drift (0106 vs 0275)
-- Migration 0106 created commission_ledger and payout_batches with legacy revenue-split columns.
-- Migration 0275 used CREATE TABLE IF NOT EXISTS with autonomous-growth columns, which was
-- silently skipped when 0106 had already run. This rebuild preserves all existing 0106 rows
-- and columns while adding the missing 0275 columns, defaults, status CHECK union, and indexes.

DROP TABLE IF EXISTS commission_ledger_new;

CREATE TABLE commission_ledger_new (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT '',
  affiliate_id TEXT NOT NULL,
  conversion_event_id TEXT,
  offer_id TEXT NOT NULL DEFAULT '',
  gross_cents INTEGER NOT NULL DEFAULT 0,
  commission_pct REAL NOT NULL DEFAULT 0,
  commission_cents INTEGER NOT NULL DEFAULT 0,
  withheld_cents INTEGER NOT NULL DEFAULT 0,
  parent_conversion_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','payable','paid','clawed_back','rejected','paying','clawback')),
  payable_at INTEGER NOT NULL,
  paid_at INTEGER,
  payout_batch_id TEXT,
  clawback_reason TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  network TEXT,
  external_conversion_id TEXT,
  sub_id TEXT,
  order_value_cents INTEGER NOT NULL DEFAULT 0,
  hold_days INTEGER NOT NULL DEFAULT 14,
  attributed_at INTEGER NOT NULL DEFAULT 0,
  parent_id TEXT,
  UNIQUE(conversion_event_id)
);

INSERT INTO commission_ledger_new (
  id, tenant_id, affiliate_id, conversion_event_id, offer_id,
  gross_cents, commission_pct, commission_cents, withheld_cents,
  parent_conversion_id, status, payable_at, paid_at, payout_batch_id,
  clawback_reason, created_at, updated_at
)
SELECT
  id, tenant_id, affiliate_id, conversion_event_id, offer_id,
  gross_cents, commission_pct, commission_cents, withheld_cents,
  parent_conversion_id, status, payable_at, paid_at, payout_batch_id,
  clawback_reason, created_at, updated_at
FROM commission_ledger;

DROP TABLE commission_ledger;
ALTER TABLE commission_ledger_new RENAME TO commission_ledger;

CREATE INDEX IF NOT EXISTS idx_ledger_tenant_status
  ON commission_ledger(tenant_id, status, payable_at);
CREATE INDEX IF NOT EXISTS idx_ledger_affiliate
  ON commission_ledger(affiliate_id, status, payable_at);
CREATE INDEX IF NOT EXISTS idx_ledger_parent
  ON commission_ledger(parent_conversion_id) WHERE parent_conversion_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_commission_status_payable
  ON commission_ledger(status, payable_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_commission_ledger_network_ext_conv
  ON commission_ledger(network, external_conversion_id)
  WHERE network IS NOT NULL AND external_conversion_id IS NOT NULL;

DROP TABLE IF EXISTS payout_batches_new;

CREATE TABLE payout_batches_new (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT '',
  affiliate_id TEXT NOT NULL DEFAULT '',
  total_cents INTEGER NOT NULL DEFAULT 0,
  ledger_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('queued','sending','confirmed','failed','pending','processing','completed','reconciliation_failed')),
  payment_method TEXT NOT NULL DEFAULT '',
  external_payment_id TEXT,
  network TEXT DEFAULT 'TRC20',
  recipient_addr_encrypted TEXT NOT NULL DEFAULT '',
  test_payment_confirmed INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  finalized_at INTEGER,
  rail TEXT,
  total_amount_cents INTEGER NOT NULL DEFAULT 0,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  tx_hash TEXT,
  confirmed_at INTEGER
);

INSERT INTO payout_batches_new (
  id, tenant_id, affiliate_id, total_cents, ledger_count, status,
  payment_method, external_payment_id, network, recipient_addr_encrypted,
  test_payment_confirmed, created_at, finalized_at
)
SELECT
  id, tenant_id, affiliate_id, total_cents, ledger_count, status,
  payment_method, external_payment_id, network, recipient_addr_encrypted,
  test_payment_confirmed, created_at, finalized_at
FROM payout_batches;

DROP TABLE payout_batches;
ALTER TABLE payout_batches_new RENAME TO payout_batches;

CREATE INDEX IF NOT EXISTS idx_batch_affiliate
  ON payout_batches(affiliate_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payout_batches_status_created
  ON payout_batches(status, created_at DESC);
