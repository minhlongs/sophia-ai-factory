-- Create per-Persona Hook Vault table for Sun Tzu 80/20 (Chinh Binh / Ky Binh)
-- closed-loop learning from roi_records.

CREATE TABLE IF NOT EXISTS persona_hook_vault (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  persona_id TEXT NOT NULL,
  campaign_id TEXT,
  hook_pattern TEXT NOT NULL,
  zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
  angle_type TEXT NOT NULL DEFAULT 'winning' CHECK(angle_type IN ('winning', 'contrarian')),
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_persona_hook_vault_tenant_persona
  ON persona_hook_vault(tenant_id, persona_id, status);

CREATE INDEX IF NOT EXISTS idx_persona_hook_vault_campaign
  ON persona_hook_vault(campaign_id);
