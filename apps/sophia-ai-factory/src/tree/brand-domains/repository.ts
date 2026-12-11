/**
 * Brand Domain Registry Write Mutations & Immutable Audit Trail
 * Layer: tree
 *
 * @module tree/brand-domains/repository
 */

import type {
  BrandDomainAuditAction,
  BrandDomainIdentity,
  BrandDomainReadinessChecks,
} from '@/seed/domain';
import {
  EMPTY_READINESS_CHECKS,
  evaluateDomainReadiness,
  validateBrandDomainCandidate,
} from './readiness';
import { getBrandDomainById } from './repository-queries';

export {
  listBrandDomains,
  listActiveHostnamesForWorker,
  getBrandDomainById,
  listBrandDomainAuditEvents,
} from './repository-queries';

export interface ActorContext {
  readonly actorId: string;
  readonly actorEmail?: string | null;
}

export interface RegisterBrandDomainInput {
  readonly hostname: string;
  readonly workerName: string;
  readonly cloudflareZoneId?: string | null;
  readonly tenantId?: string | null;
  readonly authPolicy?: string;
  readonly isCanonical?: boolean;
}

async function appendAuditEvent(
  db: D1Database,
  domainId: string,
  hostname: string,
  action: BrandDomainAuditAction,
  actor: ActorContext,
  details: Record<string, unknown>,
): Promise<void> {
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO brand_domain_audit_events
        (id, domain_id, hostname, action, actor_id, actor_email, details_json)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
    )
    .bind(
      id,
      domainId,
      hostname,
      action,
      actor.actorId,
      actor.actorEmail ?? null,
      JSON.stringify(details),
    )
    .run();
}

export async function registerBrandDomain(
  db: D1Database,
  input: RegisterBrandDomainInput,
  actor: ActorContext,
): Promise<BrandDomainIdentity> {
  const validation = validateBrandDomainCandidate(input.hostname);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid brand domain hostname');
  }

  const existing = await db
    .prepare(`SELECT id FROM brand_domains WHERE hostname = ?1`)
    .bind(validation.hostname)
    .first<{ id: string }>();
  if (existing) {
    throw new Error(`Brand domain ${validation.hostname} is already registered`);
  }

  const id = crypto.randomUUID();
  const authPolicy = input.authPolicy?.trim() || 'standard';
  await db
    .prepare(
      `INSERT INTO brand_domains
        (id, hostname, cloudflare_zone_id, worker_name, tenant_id, status, is_canonical, auth_policy, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, 'PENDING', ?6, ?7, ?8)`,
    )
    .bind(
      id,
      validation.hostname,
      input.cloudflareZoneId?.trim() || null,
      input.workerName.trim(),
      input.tenantId?.trim() || null,
      input.isCanonical ? 1 : 0,
      authPolicy,
      actor.actorId,
    )
    .run();

  await appendAuditEvent(db, id, validation.hostname, 'REGISTERED', actor, {
    workerName: input.workerName.trim(),
    cloudflareZoneId: input.cloudflareZoneId?.trim() || null,
    tenantId: input.tenantId?.trim() || null,
  });

  const created = await getBrandDomainById(db, id);
  if (!created) throw new Error('Failed to load newly registered brand domain');
  return created;
}

function toReadinessBindFlags(merged: BrandDomainReadinessChecks): number[] {
  return [
    Number(merged.ownershipVerified),
    Number(merged.cfZoneEligible),
    Number(merged.workerAttached),
    Number(merged.tlsVerified),
    Number(merged.authOriginVerified),
    Number(merged.accessPolicyVerified),
    Number(merged.tenantAuthVerified),
    Number(merged.noPublicBypassVerified),
    Number(merged.externalCallbacksReviewed),
    Number(merged.smokeVerified),
  ];
}

export async function updateBrandDomainChecks(
  db: D1Database,
  id: string,
  partialChecks: Partial<BrandDomainReadinessChecks>,
  actor: ActorContext,
): Promise<BrandDomainIdentity> {
  const current = await getBrandDomainById(db, id);
  if (!current) throw new Error('Brand domain not found');

  const merged: BrandDomainReadinessChecks = {
    ...EMPTY_READINESS_CHECKS,
    ...current.checks,
    ...partialChecks,
  };

  const allGatesPassing = evaluateDomainReadiness(merged).readyToActivate;
  if (current.status === 'ACTIVE' && !allGatesPassing) {
    throw new Error(
      `Cannot uncheck readiness gates on ACTIVE domain ${current.hostname}; suspend or rollback first`,
    );
  }

  const updateWhereClause = allGatesPassing
    ? 'WHERE id = ?1'
    : `WHERE id = ?1 AND status != 'ACTIVE'`;

  const updateRes = await db
    .prepare(
      `UPDATE brand_domains
       SET ownership_verified = ?2, cf_zone_eligible = ?3, worker_attached = ?4,
           tls_verified = ?5, auth_origin_verified = ?6, access_policy_verified = ?7,
           tenant_auth_verified = ?8, no_public_bypass_verified = ?9,
           external_callbacks_reviewed = ?10, smoke_verified = ?11,
           updated_at = datetime('now')
       ${updateWhereClause}`,
    )
    .bind(id, ...toReadinessBindFlags(merged))
    .run();

  if (!allGatesPassing && (updateRes.meta?.changes ?? 0) !== 1) {
    throw new Error(
      `Cannot uncheck readiness gates on ACTIVE domain ${current.hostname}; suspend or rollback first`,
    );
  }

  await appendAuditEvent(db, id, current.hostname, 'CHECKS_UPDATED', actor, { checks: merged });

  const updated = await getBrandDomainById(db, id);
  if (!updated) throw new Error('Brand domain not found after update');
  return updated;
}

async function applyVerifyTransition(
  db: D1Database,
  id: string,
  current: BrandDomainIdentity,
  actor: ActorContext,
  reason?: string,
): Promise<void> {
  if (current.status !== 'PENDING' && current.status !== 'SUSPENDED') {
    throw new Error(
      `Cannot verify ${current.hostname}: domain must be PENDING or SUSPENDED (current status: ${current.status})`,
    );
  }
  if (!current.checks.ownershipVerified || !current.checks.cfZoneEligible) {
    throw new Error('Ownership and Cloudflare zone eligibility must be verified first');
  }
  const verifyResult = await db
    .prepare(
      `UPDATE brand_domains
       SET status = 'VERIFIED', updated_at = datetime('now')
       WHERE id = ?1
         AND status IN ('PENDING', 'SUSPENDED')
         AND ownership_verified = 1
         AND cf_zone_eligible = 1`,
    )
    .bind(id)
    .run();
  if ((verifyResult.meta?.changes ?? 0) !== 1) {
    throw new Error(
      `Cannot verify ${current.hostname}: status or verification gates changed concurrently`,
    );
  }
  await appendAuditEvent(db, id, current.hostname, 'VERIFIED', actor, {
    previousStatus: current.status,
    reason: reason ?? null,
  });
}

async function applyActivateTransition(
  db: D1Database,
  id: string,
  current: BrandDomainIdentity,
  actor: ActorContext,
): Promise<void> {
  if (current.status !== 'VERIFIED') {
    throw new Error(
      `Cannot activate ${current.hostname}: domain must be VERIFIED first (current status: ${current.status})`,
    );
  }
  const evalResult = evaluateDomainReadiness(current.checks);
  if (!evalResult.readyToActivate) {
    throw new Error(
      `Cannot activate ${current.hostname}: missing gates (${evalResult.missingChecks.join(', ')})`,
    );
  }
  const activationResult = await db
    .prepare(
      `UPDATE brand_domains
       SET status = 'ACTIVE', activated_by = ?2, activated_at = datetime('now'),
           suspended_at = NULL, updated_at = datetime('now')
       WHERE id = ?1
         AND status = 'VERIFIED'
         AND ownership_verified = 1
         AND cf_zone_eligible = 1
         AND worker_attached = 1
         AND tls_verified = 1
         AND auth_origin_verified = 1
         AND access_policy_verified = 1
         AND tenant_auth_verified = 1
         AND no_public_bypass_verified = 1
         AND external_callbacks_reviewed = 1
         AND smoke_verified = 1`,
    )
    .bind(id, actor.actorId)
    .run();
  if ((activationResult.meta?.changes ?? 0) !== 1) {
    throw new Error(
      `Cannot activate ${current.hostname}: status or readiness gates changed concurrently before activation`,
    );
  }
  await appendAuditEvent(db, id, current.hostname, 'ACTIVATED', actor, {
    previousStatus: current.status,
    passedGates: evalResult.passedCount,
  });
}

async function applySuspendOrRollbackTransition(
  db: D1Database,
  id: string,
  current: BrandDomainIdentity,
  action: 'suspend' | 'rollback',
  actor: ActorContext,
  reason?: string,
): Promise<void> {
  const auditAction: BrandDomainAuditAction = action === 'rollback' ? 'ROLLED_BACK' : 'SUSPENDED';
  await db
    .prepare(
      `UPDATE brand_domains
       SET status = 'SUSPENDED',
           worker_attached = 0,
           tls_verified = 0,
           smoke_verified = 0,
           suspended_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?1`,
    )
    .bind(id)
    .run();
  await appendAuditEvent(db, id, current.hostname, auditAction, actor, {
    previousStatus: current.status,
    reason: reason ?? null,
  });
}

export async function transitionBrandDomainStatus(
  db: D1Database,
  id: string,
  action: 'verify' | 'activate' | 'suspend' | 'rollback',
  actor: ActorContext,
  reason?: string,
): Promise<BrandDomainIdentity> {
  const current = await getBrandDomainById(db, id);
  if (!current) throw new Error('Brand domain not found');

  if (action === 'verify') {
    await applyVerifyTransition(db, id, current, actor, reason);
  } else if (action === 'activate') {
    await applyActivateTransition(db, id, current, actor);
  } else {
    await applySuspendOrRollbackTransition(db, id, current, action, actor, reason);
  }

  const updated = await getBrandDomainById(db, id);
  if (!updated) throw new Error('Brand domain not found after transition');
  return updated;
}
