import { NextRequest } from 'next/server';
import { sanitizeInput } from './tenant-isolation-agency-extractor';

interface ResourcePrefixRule {
  prefix: string;
  minParts: number;
  idIndex: number;
  resourceType: string;
}

const RESOURCE_PREFIX_RULES: readonly ResourcePrefixRule[] = [
  { prefix: '/api/v1/usage/', minParts: 5, idIndex: 4, resourceType: 'usage_event' },
  { prefix: '/api/admin/licenses/', minParts: 5, idIndex: 4, resourceType: 'license' },
  { prefix: '/api/admin/usage/reconciliation/', minParts: 6, idIndex: 5, resourceType: 'reconciliation_job' },
  { prefix: '/api/user/audit-logs/', minParts: 5, idIndex: 4, resourceType: 'audit_log' },
  { prefix: '/api/usage/', minParts: 4, idIndex: 3, resourceType: 'usage_summary' },
];

/** Determine resource type and ID from request pathname. */
export function extractResourceInfo(
  pathname: string,
  method: string,
  _request: NextRequest
): { resourceType: string; resourceId: string | null } {
  const normalizedPath = pathname.replace(/^\/(en|vi)\//, '/');

  for (const rule of RESOURCE_PREFIX_RULES) {
    if (normalizedPath.startsWith(rule.prefix)) {
      const parts = normalizedPath.split('/');
      if (parts.length >= rule.minParts) {
        const resourceId = sanitizeInput(parts[rule.idIndex]);
        return { resourceType: rule.resourceType, resourceId: resourceId ?? null };
      }
      break;
    }
  }

  if (method === 'GET') {
    if (normalizedPath.startsWith('/api/v1/usage')) {
      return { resourceType: 'usage_event', resourceId: null };
    }
    if (normalizedPath.startsWith('/api/admin/licenses')) {
      return { resourceType: 'license', resourceId: null };
    }
  }

  return { resourceType: 'unknown', resourceId: null };
}
