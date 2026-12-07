/**
 * Strict Tenant Identifier Validation Helpers
 *
 * Layer: seed/auth (foundational — importable by all layers)
 *
 * @module seed/auth/tenant-validation
 */

const FORBIDDEN_TENANT_TOKENS = new Set([
  'default',
  'sophia-global',
  'global',
  'all',
  'all-tenants',
  'all_tenants',
  'any',
  'wildcard',
  '*',
]);

export const FORBIDDEN_TENANT_OVERRIDE_KEYS = new Set([
  'tenantid',
  'tenant_id',
  'orgid',
  'org_id',
  'orgidoverride',
  'tenantidoverride',
]);

/**
 * Returns true iff the given value is a non-empty, non-wildcard, non-fallback
 * tenant identifier safe for strict tenant-scoped DB queries and mutations.
 */
export function isValidTenantId(tenantId: unknown): tenantId is string {
  if (typeof tenantId !== 'string') return false;
  const normalized = tenantId.trim().toLowerCase();
  if (!normalized) return false;
  if (FORBIDDEN_TENANT_TOKENS.has(normalized)) return false;
  if (normalized.includes('*') || normalized.includes('%')) return false;
  return true;
}

/**
 * Checks whether an object (e.g. parsed JSON request body) contains any
 * client-supplied tenant or organization override field.
 */
export function hasForbiddenTenantOverrideKey(obj: Record<string, unknown>): boolean {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_TENANT_OVERRIDE_KEYS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether URL search params contain any client-supplied tenant or
 * organization override parameter.
 */
export function hasForbiddenTenantQueryParam(url: URL): boolean {
  for (const key of url.searchParams.keys()) {
    if (FORBIDDEN_TENANT_OVERRIDE_KEYS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}
