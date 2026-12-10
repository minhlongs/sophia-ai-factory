import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';

type ServerDbClient = ReturnType<typeof createServerClient>;

interface SingleTableOwnershipSpec {
  table: string;
  ownerColumn: string;
  idColumn: string;
  notFoundLabel: string;
}

const SINGLE_TABLE_SPECS: Record<string, SingleTableOwnershipSpec> = {
  usage_event: {
    table: 'usage_events',
    ownerColumn: 'user_id',
    idColumn: 'id',
    notFoundLabel: 'Usage event',
  },
  license: {
    table: 'raas_licenses',
    ownerColumn: 'created_by',
    idColumn: 'nonce',
    notFoundLabel: 'License',
  },
  reconciliation_job: {
    table: 'raas_licenses',
    ownerColumn: 'created_by',
    idColumn: 'id',
    notFoundLabel: 'Reconciliation job',
  },
  audit_log: {
    table: 'raas_audit_logs',
    ownerColumn: 'user_id',
    idColumn: 'id',
    notFoundLabel: 'Audit log',
  },
};

async function validateSingleTableOwnership(
  db: ServerDbClient,
  spec: SingleTableOwnershipSpec,
  agencyId: string,
  resourceId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from(spec.table)
    .select(spec.ownerColumn)
    .eq(spec.idColumn, resourceId)
    .single();

  if (error || !data) {
    logger.warn(`[Tenant Isolation] ${spec.notFoundLabel} not found`, { resourceId, agencyId });
    return false;
  }

  const record = data as Record<string, unknown>;
  return record[spec.ownerColumn] === agencyId;
}

async function validateUsageSummaryOwnership(
  db: ServerDbClient,
  agencyId: string,
  resourceId: string,
): Promise<boolean> {
  const { data: daily, error: dailyError } = await db
    .from('usage_daily_summaries')
    .select('tenant_id')
    .eq('id', resourceId)
    .single();

  if (!dailyError && daily) {
    return daily.tenant_id === agencyId;
  }

  const { data: hourly, error: hourlyError } = await db
    .from('usage_hourly_summaries')
    .select('tenant_id')
    .eq('id', resourceId)
    .single();

  if (hourlyError || !hourly) {
    logger.warn('[Tenant Isolation] Usage summary not found', { resourceId, agencyId });
    return false;
  }

  return hourly.tenant_id === agencyId;
}

/**
 * Validate if the agency has access to the specified resource.
 * Checks ownership in DB for each resource type. Deny unknown types by default.
 */
export async function validateResourceAccess(
  agencyId: string,
  resourceType: string,
  resourceId: string | null
): Promise<boolean> {
  try {
    const db = createServerClient();

    const singleSpec = Object.hasOwn(SINGLE_TABLE_SPECS, resourceType)
      ? SINGLE_TABLE_SPECS[resourceType]
      : undefined;
    if (singleSpec) {
      if (!resourceId) return true;
      return await validateSingleTableOwnership(db, singleSpec, agencyId, resourceId);
    }

    if (resourceType === 'usage_summary') {
      if (!resourceId) return true;
      return await validateUsageSummaryOwnership(db, agencyId, resourceId);
    }

    logger.warn('[Tenant Isolation] Unknown resource type access blocked', { resourceType, agencyId });
    return false;
  } catch (error) {
    logger.error('[Tenant Isolation] Error validating resource access', error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}
