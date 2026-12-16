-- Migration: 0533_commission_ledger_payout_source
-- Enforces creator-direct affiliate settlement by tagging commission_ledger rows with payout_source.
-- Existing and external affiliate network rows default to 'external_network' (never promoted to payable or paid by Sophia).
-- Only explicit 'sophia_saas_referral' rows are eligible for Sophia USDT payout promotion and batching.

ALTER TABLE commission_ledger
  ADD COLUMN payout_source TEXT NOT NULL DEFAULT 'external_network';

CREATE INDEX IF NOT EXISTS idx_commission_ledger_payout_source_status
  ON commission_ledger(payout_source, status, payable_at);
