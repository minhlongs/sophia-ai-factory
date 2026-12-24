-- Migration 0540: Enforce unique persona_profiles(slug) index and add pending-trial lookup index
CREATE UNIQUE INDEX IF NOT EXISTS idx_persona_profiles_slug_unique
  ON persona_profiles(slug);

CREATE INDEX IF NOT EXISTS idx_ws_ext_comm_tenant_status_campaign
  ON workspace_external_commissions(tenant_id, status, campaign_id, occurred_at);
