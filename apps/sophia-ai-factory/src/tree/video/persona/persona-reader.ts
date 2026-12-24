/**
 * Read-Only KOL Persona Profile Lookup
 *
 * Reusable `tree` layer D1 reader for `persona_profiles` so `forest`
 * orchestrators can hydrate persona constraints without upward `land` imports.
 *
 * Layer: tree/video/persona (imports seed only)
 * @module tree/video/persona/persona-reader
 */

import type { D1Database } from '@/seed/db/client';
import type {
  AnchorStackItem,
  PersonaProfile,
  ToneRules,
} from '@/seed/types/persona-profile';

interface PersonaProfileRow {
  id: string;
  tenant_id: string;
  slug: string;
  display_name: string;
  niche: string;
  heygen_avatar_look_id: string | null;
  elevenlabs_voice_id: string | null;
  anchor_stack_json: string;
  contrarian_thesis: string;
  tone_rules_json: string;
  production_mode: number;
  created_at: string;
  updated_at: string;
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadPersonaProfileById(
  db: D1Database,
  tenantId: string,
  id: string,
): Promise<PersonaProfile | null> {
  const row = await db
    .prepare(
      `SELECT id, tenant_id, slug, display_name, niche,
              heygen_avatar_look_id, elevenlabs_voice_id,
              anchor_stack_json, contrarian_thesis, tone_rules_json,
              production_mode, created_at, updated_at
       FROM persona_profiles
       WHERE id = ? AND tenant_id = ?`,
    )
    .bind(id, tenantId)
    .first<PersonaProfileRow>();

  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenant_id,
    slug: row.slug,
    displayName: row.display_name,
    niche: row.niche,
    heygenAvatarLookId: row.heygen_avatar_look_id ?? null,
    elevenlabsVoiceId: row.elevenlabs_voice_id ?? null,
    anchorStack: parseJsonSafe<AnchorStackItem[]>(row.anchor_stack_json, []),
    contrarianThesis: row.contrarian_thesis ?? '',
    toneRules: parseJsonSafe<ToneRules>(row.tone_rules_json, {}),
    productionMode: row.production_mode === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
