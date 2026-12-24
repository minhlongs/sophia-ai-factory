/**
 * OpenAPI Info and Server Configuration
 *
 * Layer: seed/openapi
 */

import { getDefaultPublicOrigin } from '@/seed/domain';

export const OPENAPI_INFO = {
  title: 'Sophia AI Factory — Public v1 API',
  version: '1.0.0',
  description:
    'Public REST API for the Sophia AI Factory. Customer-facing endpoints for missions, usage metering, and content catalogs. Internal/admin routes are out of scope.',
} as const;

export const OPENAPI_SERVERS = [
  { url: getDefaultPublicOrigin({ ...process.env, NODE_ENV: 'production' }), description: 'Production' },
] as const;
