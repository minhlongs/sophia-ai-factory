-- Extend affiliate_network_credentials CHECK constraint with modern SaaS
-- recurring affiliate networks: dub, firstpromoter, tolt.
--
-- SQLite does not support DROP CHECK, so we recreate the table following
-- the idempotent 0488 + 0534 PRAGMA-safe pattern (preserving all rows verbatim).

PRAGMA defer_foreign_keys = ON;

CREATE TABLE IF NOT EXISTS _migration_0536_applied (
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO _migration_0536_applied (applied_at)
  SELECT CURRENT_TIMESTAMP
  WHERE NOT EXISTS (SELECT 1 FROM _migration_0536_applied);

CREATE TABLE IF NOT EXISTS _affiliate_network_credentials_0536 (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  network TEXT NOT NULL CHECK(network IN (
    'impact_radius','partnerstack','cj','shareasale','clickbank',
    'binance','bybit','bitget','coinbase',
    'google_adsense','youtube_partner','adsense_legacy',
    'rewardful','awin','tiktok_shop','okx','amazon','accesstrade',
    'dub','firstpromoter','tolt'
  )),
  encrypted_credentials TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','invalid','rate_limited')),
  last_validated_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(tenant_id, network)
);

INSERT INTO _affiliate_network_credentials_0536
  SELECT id, tenant_id, network, encrypted_credentials, status, last_validated_at, created_at, updated_at
  FROM affiliate_network_credentials;

DROP TABLE affiliate_network_credentials;

ALTER TABLE _affiliate_network_credentials_0536 RENAME TO affiliate_network_credentials;

CREATE INDEX IF NOT EXISTS idx_affcred_tenant ON affiliate_network_credentials(tenant_id);

PRAGMA foreign_key_check;
