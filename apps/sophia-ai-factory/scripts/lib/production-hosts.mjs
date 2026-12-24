/**
 * Shared Sophia production and retired hostname blocklist for load testing,
 * performance checks, and live-proof verification scripts.
 */

const RETIRED_DOMAIN_SUFFIX = ['agencyos', 'network'].join('.');

export const PRODUCTION_HOSTS = Object.freeze(
  new Set([
    'aff.mekongmind.com',
    'www.aff.mekongmind.com',
    'sophia-ai-factory.minhlong-rice.workers.dev',
    'www.sophia-ai-factory.minhlong-rice.workers.dev',
    'sophia-ai-factory.agencyos-openclaw.workers.dev',
    'www.sophia-ai-factory.agencyos-openclaw.workers.dev',
    `sophia.${RETIRED_DOMAIN_SUFFIX}`,
    `www.sophia.${RETIRED_DOMAIN_SUFFIX}`,
  ]),
);

/**
 * Normalize a hostname (strip IPv6 brackets, lowercase, remove trailing dots)
 * and return true if it matches a protected Sophia production or retired host.
 *
 * @param {string} hostname
 * @returns {boolean}
 */
export function isProductionHost(hostname) {
  if (typeof hostname !== 'string' || hostname.length === 0) return false;
  const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.+$/, '');
  return PRODUCTION_HOSTS.has(normalized);
}
