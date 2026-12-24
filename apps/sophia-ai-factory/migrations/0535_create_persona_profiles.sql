-- Create KOL Persona Vault table (persona_profiles).
--
-- Locks each customer KOL channel to a dedicated custom HeyGen avatar look ID,
-- ElevenLabs cloned voice ID, niche, anchor SaaS stack (5-12 offers),
-- contrarian thesis, and production_mode flag that forbids public stock
-- avatar fallback.

CREATE TABLE IF NOT EXISTS persona_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  niche TEXT NOT NULL DEFAULT 'saas_global',
  heygen_avatar_look_id TEXT,
  elevenlabs_voice_id TEXT,
  anchor_stack_json TEXT NOT NULL DEFAULT '[]',
  contrarian_thesis TEXT NOT NULL DEFAULT '',
  tone_rules_json TEXT NOT NULL DEFAULT '{}',
  production_mode INTEGER NOT NULL DEFAULT 1 CHECK(production_mode IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_persona_profiles_tenant
  ON persona_profiles(tenant_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_persona_profiles_slug
  ON persona_profiles(slug);
