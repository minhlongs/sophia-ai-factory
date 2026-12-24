-- Migration 0528: Create dunning_settings and dunning_attempts tables in production D1
-- Fixes NOWPayments finished IPN activation rollback caused by missing dunning_settings table.

CREATE TABLE IF NOT EXISTS dunning_settings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  license_nonce TEXT NOT NULL UNIQUE,
  polar_customer_id TEXT,
  stripe_customer_id TEXT,
  grace_period_days INTEGER DEFAULT 3,
  max_retry_attempts INTEGER DEFAULT 4,
  retry_schedule TEXT DEFAULT '["1 day", "3 days", "7 days", "15 days"]',
  send_email_notifications INTEGER DEFAULT 1,
  email_language TEXT DEFAULT 'en',
  dunning_state TEXT DEFAULT 'current',
  dunning_state_changed_at TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS dunning_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  license_nonce TEXT NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  attempt_type TEXT NOT NULL,
  payment_provider TEXT NOT NULL,
  success INTEGER DEFAULT 0,
  amount REAL,
  currency TEXT DEFAULT 'USD',
  failure_reason TEXT,
  provider_response_id TEXT,
  dunning_state_before TEXT,
  dunning_state_after TEXT,
  next_retry_at TEXT,
  scheduled_retry_count INTEGER DEFAULT 0,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT,
  stripe_invoice_id TEXT,
  polar_order_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_dunning_settings_user_id ON dunning_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_dunning_attempts_user_id ON dunning_attempts(user_id);
