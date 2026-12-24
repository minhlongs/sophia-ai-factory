-- Migration 0530: Create billing_events and overage_events tables in production D1
-- Both tables are queried/written across dunning, fulfillment compensation, email idempotency,
-- admin finance reports, and overage quota/top-up settlement, but were only created in the
-- local SQLite mock (src/seed/db/mock/database.ts) and never in a canonical D1 migration.

CREATE TABLE IF NOT EXISTS billing_events (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  license_nonce TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL,
  event_category TEXT NOT NULL DEFAULT 'general',
  event_data TEXT DEFAULT '{}',
  type TEXT,
  amount REAL,
  currency TEXT DEFAULT 'USD',
  payment_provider TEXT,
  provider_event_id TEXT,
  provider_invoice_id TEXT,
  provider_charge_id TEXT,
  email_sent INTEGER DEFAULT 0,
  email_template TEXT,
  email_recipient TEXT,
  email_sent_at TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  processed INTEGER DEFAULT 0,
  processed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_billing_events_user_created
  ON billing_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_events_license_event
  ON billing_events(license_nonce, event_type);
CREATE INDEX IF NOT EXISTS idx_billing_events_type_created
  ON billing_events(event_type, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS billing_events_compensation_unique_idx
  ON billing_events(license_nonce, event_type)
  WHERE event_type = 'compensation_granted';

CREATE TABLE IF NOT EXISTS overage_events (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  license_nonce TEXT NOT NULL,
  exceeded_type TEXT NOT NULL DEFAULT 'monthly_credits',
  exceeded_limit INTEGER NOT NULL DEFAULT 0,
  exceeded_current INTEGER NOT NULL DEFAULT 0,
  exceeded_by INTEGER NOT NULL DEFAULT 0,
  requested_credits INTEGER NOT NULL DEFAULT 0,
  endpoint TEXT,
  service_name TEXT,
  action TEXT,
  tier_at_exceeded TEXT NOT NULL DEFAULT 'BASIC',
  external_customer_id TEXT,
  billable INTEGER NOT NULL DEFAULT 0,
  overage_count INTEGER NOT NULL DEFAULT 0,
  overage_fee REAL NOT NULL DEFAULT 0,
  billing_period TEXT,
  processed INTEGER NOT NULL DEFAULT 0,
  ip_address TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_overage_events_user_billable
  ON overage_events(user_id, billable, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_overage_events_license_created
  ON overage_events(license_nonce, created_at DESC);
