/**
 * Per-Persona Hook Vault Closed-Loop Selector & Seeder (Node 8)
 *
 * Reusable `tree/strategy` helpers for `forest` dispatchers:
 * - Reads active `persona_hook_vault` entries for a persona.
 * - Selects the next hook directive using 80/20 Chính Binh / Kỳ Binh allocation.
 * - Auto-seeds approved campaign hooks into `persona_hook_vault` (best-effort).
 *
 * Layer: tree/strategy (imports seed/ and tree/ only)
 * @module tree/strategy/persona-hook-selector
 */

import type { D1Database } from '@/seed/db/client';
import type { PersonaHookVaultEntry } from '@/seed/types/persona-profile';
import { allocatePersonaHooks } from './persona-hook-allocator';

export interface NextHookDirective {
  readonly mode: 'winning' | 'contrarian';
  /** Present when mode === 'winning': top proven hook pattern to inject as few-shot anchor. */
  readonly winningHook?: string;
  /** Present when mode === 'contrarian': existing patterns to avoid duplicating. */
  readonly existingPatterns: readonly string[];
}

interface HookRow {
  readonly id: string;
  readonly tenant_id: string;
  readonly persona_id: string;
  readonly campaign_id: string | null;
  readonly hook_pattern: string;
  readonly zoom_template: string;
  readonly angle_type: string;
  readonly clicks: number;
  readonly conversions: number;
  readonly revenue_cents: number;
  readonly cost_cents: number;
  readonly status: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export async function loadActivePersonaHooks(
  db: D1Database,
  tenantId: string,
  personaId: string,
): Promise<PersonaHookVaultEntry[]> {
  try {
    const res = await db
      .prepare(
        `SELECT id, tenant_id, persona_id, campaign_id, hook_pattern, zoom_template,
                angle_type, clicks, conversions, revenue_cents, cost_cents, status,
                created_at, updated_at
         FROM persona_hook_vault
         WHERE tenant_id = ? AND persona_id = ? AND status = 'active'
         ORDER BY (revenue_cents - cost_cents) DESC, clicks DESC, created_at ASC`,
      )
      .bind(tenantId, personaId)
      .all<HookRow>();

    return (res.results ?? []).map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      personaId: row.persona_id,
      campaignId: row.campaign_id ?? null,
      hookPattern: row.hook_pattern,
      zoomTemplate: row.zoom_template,
      angleType: row.angle_type === 'contrarian' ? 'contrarian' : 'winning',
      clicks: Number(row.clicks ?? 0),
      conversions: Number(row.conversions ?? 0),
      revenueCents: Number(row.revenue_cents ?? 0),
      costCents: Number(row.cost_cents ?? 0),
      status: 'active' as const,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch {
    return [];
  }
}

/**
 * Selects the next hook directive for a persona campaign:
 * - 80% probability (roll < 80): returns top `winning` hook from Chính Binh pool.
 * - 20% probability (roll >= 80) or no winners yet: requests a fresh `contrarian` angle.
 */
export function selectNextPersonaHookDirective(
  personaId: string,
  hooks: readonly PersonaHookVaultEntry[],
  roll0To99?: number,
): NextHookDirective {
  const existingPatterns = hooks.map((h) => h.hookPattern);
  if (hooks.length === 0) {
    return { mode: 'contrarian', existingPatterns };
  }

  const allocation = allocatePersonaHooks({
    personaId,
    totalSlots: 10,
    totalBudgetCents: 10_000,
    hooks,
  });

  const roll =
    typeof roll0To99 === 'number' && Number.isFinite(roll0To99)
      ? Math.max(0, Math.min(99, Math.floor(roll0To99)))
      : Math.floor(Math.random() * 100);

  const topWinner = allocation.chinhBinhHooks[0];
  if (roll < 80 && topWinner?.hookPattern) {
    return {
      mode: 'winning',
      winningHook: topWinner.hookPattern,
      existingPatterns,
    };
  }

  return { mode: 'contrarian', existingPatterns };
}

function computeFnv1a32(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function computeDeterministicHashHex(input: string): string {
  return computeFnv1a32(input).toString(16).padStart(8, '0');
}

export function computeDeterministicHookRoll(personaId: string, campaignId: string): number {
  return computeFnv1a32(`${personaId}:${campaignId}`) % 100;
}

export async function resolvePersonaHookDirectiveForCampaign(
  db: D1Database | null,
  tenantId: string,
  personaId: string | undefined,
  campaignId: string,
): Promise<NextHookDirective | null> {
  if (!db || !tenantId.trim() || !personaId?.trim()) return null;
  const hooks = await loadActivePersonaHooks(db, tenantId, personaId);
  if (hooks.length === 0) return null;
  const roll = computeDeterministicHookRoll(personaId, campaignId);
  return selectNextPersonaHookDirective(personaId, hooks, roll);
}

/**
 * Best-effort auto-seed into `persona_hook_vault` when an approved persona
 * campaign synthesizes its opening hook. Idempotent per `(tenantId, personaId, campaignId)`.
 */
export async function seedPersonaHookBestEffort(
  db: D1Database | null,
  params: {
    readonly tenantId: string;
    readonly personaId: string;
    readonly campaignId: string;
    readonly hookPattern: string;
    readonly zoomTemplate?: string;
    readonly angleType?: 'winning' | 'contrarian';
  },
): Promise<boolean> {
  if (!db) return false;
  const hookPattern = params.hookPattern.trim();
  if (!params.tenantId.trim() || !params.personaId.trim() || !hookPattern) {
    return false;
  }

  const keyHash = computeDeterministicHashHex(
    `${params.tenantId}:${params.personaId}:${params.campaignId}`,
  );
  const sanitizedTenant = params.tenantId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 20);
  const sanitizedCampaign = params.campaignId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  const id = `hook_${sanitizedTenant}_${sanitizedCampaign || crypto.randomUUID()}_${keyHash}`;
  const nowIso = new Date().toISOString();
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO persona_hook_vault (
           id, tenant_id, persona_id, campaign_id, hook_pattern, zoom_template,
           angle_type, clicks, conversions, revenue_cents, cost_cents, status,
           created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 'active', ?, ?)`,
      )
      .bind(
        id,
        params.tenantId,
        params.personaId,
        params.campaignId,
        hookPattern.slice(0, 500),
        params.zoomTemplate ?? 'cursor_spring_1.6x',
        params.angleType ?? 'contrarian',
        nowIso,
        nowIso,
      )
      .run();
    return true;
  } catch {
    return false;
  }
}
