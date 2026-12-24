/**
 * KOL Persona Vault Service — D1 CRUD for `persona_profiles`.
 *
 * Layer: land/personas (imports seed only — never forest)
 * @module land/personas/persona-vault-service
 */

import type { D1Database } from '@/seed/db/client';
import {
  PersonaProfileCreateSchema,
  PersonaProfileUpdateSchema,
  type AnchorStackItem,
  type PersonaProfile,
  type PersonaProfileUpdateInput,
  type ToneRules,
} from '@/seed/types/persona-profile';

export { PersonaProfileUpdateSchema, type PersonaProfileUpdateInput };

export class PersonaSlugConflictError extends Error {
  readonly code = 'PERSONA_SLUG_CONFLICT' as const;

  constructor(slug: string) {
    super(`Persona slug "${slug}" is already in use`);
    this.name = 'PersonaSlugConflictError';
  }
}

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

function mapRowToPersonaProfile(row: PersonaProfileRow): PersonaProfile {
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

function isUniqueConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('UNIQUE constraint failed') || msg.includes('SQLITE_CONSTRAINT');
}

export async function listPersonasByTenant(
  db: D1Database,
  tenantId: string,
): Promise<PersonaProfile[]> {
  const { results } = await db
    .prepare(
      `SELECT id, tenant_id, slug, display_name, niche,
              heygen_avatar_look_id, elevenlabs_voice_id,
              anchor_stack_json, contrarian_thesis, tone_rules_json,
              production_mode, created_at, updated_at
       FROM persona_profiles
       WHERE tenant_id = ?
       ORDER BY updated_at DESC, created_at DESC`,
    )
    .bind(tenantId)
    .all<PersonaProfileRow>();

  return (results ?? []).map(mapRowToPersonaProfile);
}

export async function getPersonaById(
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

  return row ? mapRowToPersonaProfile(row) : null;
}

export async function getPersonaBySlug(
  db: D1Database,
  slug: string,
): Promise<PersonaProfile | null> {
  const row = await db
    .prepare(
      `SELECT id, tenant_id, slug, display_name, niche,
              heygen_avatar_look_id, elevenlabs_voice_id,
              anchor_stack_json, contrarian_thesis, tone_rules_json,
              production_mode, created_at, updated_at
       FROM persona_profiles
       WHERE slug = ?`,
    )
    .bind(slug)
    .first<PersonaProfileRow>();

  return row ? mapRowToPersonaProfile(row) : null;
}

export async function createPersona(
  db: D1Database,
  tenantId: string,
  input: unknown,
): Promise<PersonaProfile> {
  const parsed = PersonaProfileCreateSchema.parse(input);
  const existing = await getPersonaBySlug(db, parsed.slug);
  if (existing) {
    throw new PersonaSlugConflictError(parsed.slug);
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await db
      .prepare(
        `INSERT INTO persona_profiles (
           id, tenant_id, slug, display_name, niche,
           heygen_avatar_look_id, elevenlabs_voice_id,
           anchor_stack_json, contrarian_thesis, tone_rules_json,
           production_mode, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        tenantId,
        parsed.slug,
        parsed.displayName,
        parsed.niche,
        parsed.heygenAvatarLookId ?? null,
        parsed.elevenlabsVoiceId ?? null,
        JSON.stringify(parsed.anchorStack),
        parsed.contrarianThesis,
        JSON.stringify(parsed.toneRules),
        parsed.productionMode ? 1 : 0,
        now,
        now,
      )
      .run();
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new PersonaSlugConflictError(parsed.slug);
    }
    throw err;
  }

  return {
    id,
    tenantId,
    slug: parsed.slug,
    displayName: parsed.displayName,
    niche: parsed.niche,
    heygenAvatarLookId: parsed.heygenAvatarLookId ?? null,
    elevenlabsVoiceId: parsed.elevenlabsVoiceId ?? null,
    anchorStack: parsed.anchorStack,
    contrarianThesis: parsed.contrarianThesis,
    toneRules: parsed.toneRules,
    productionMode: parsed.productionMode,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updatePersona(
  db: D1Database,
  tenantId: string,
  id: string,
  patch: unknown,
): Promise<PersonaProfile | null> {
  const parsed = PersonaProfileUpdateSchema.parse(patch);
  const current = await getPersonaById(db, tenantId, id);
  if (!current) return null;

  const nextSlug = parsed.slug ?? current.slug;
  if (nextSlug !== current.slug) {
    const conflict = await getPersonaBySlug(db, nextSlug);
    if (conflict && conflict.id !== id) {
      throw new PersonaSlugConflictError(nextSlug);
    }
  }

  const next: PersonaProfile = {
    ...current,
    slug: nextSlug,
    displayName: parsed.displayName ?? current.displayName,
    niche: parsed.niche ?? current.niche,
    heygenAvatarLookId:
      parsed.heygenAvatarLookId !== undefined
        ? parsed.heygenAvatarLookId
        : current.heygenAvatarLookId,
    elevenlabsVoiceId:
      parsed.elevenlabsVoiceId !== undefined
        ? parsed.elevenlabsVoiceId
        : current.elevenlabsVoiceId,
    anchorStack: parsed.anchorStack ?? current.anchorStack,
    contrarianThesis: parsed.contrarianThesis ?? current.contrarianThesis,
    toneRules: parsed.toneRules ?? current.toneRules,
    productionMode: parsed.productionMode ?? current.productionMode,
    updatedAt: new Date().toISOString(),
  };

  try {
    await db
      .prepare(
        `UPDATE persona_profiles
         SET slug = ?,
             display_name = ?,
             niche = ?,
             heygen_avatar_look_id = ?,
             elevenlabs_voice_id = ?,
             anchor_stack_json = ?,
             contrarian_thesis = ?,
             tone_rules_json = ?,
             production_mode = ?,
             updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
      )
      .bind(
        next.slug,
        next.displayName,
        next.niche,
        next.heygenAvatarLookId,
        next.elevenlabsVoiceId,
        JSON.stringify(next.anchorStack),
        next.contrarianThesis,
        JSON.stringify(next.toneRules),
        next.productionMode ? 1 : 0,
        next.updatedAt,
        id,
        tenantId,
      )
      .run();
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new PersonaSlugConflictError(next.slug);
    }
    throw err;
  }

  return next;
}

export async function deletePersona(
  db: D1Database,
  tenantId: string,
  id: string,
): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM persona_profiles WHERE id = ? AND tenant_id = ?')
    .bind(id, tenantId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}
