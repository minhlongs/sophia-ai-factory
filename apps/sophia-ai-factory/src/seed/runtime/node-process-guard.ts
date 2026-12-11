/**
 * Edge runtime guard for Node-only subprocess/filesystem features.
 *
 * Detects Cloudflare Workers (`workerd`) / Edge runtimes and fails closed with
 * a typed 501 error instead of crashing module evaluation on top-level `node:*`
 * imports.
 *
 * @module seed/runtime/node-process-guard
 */

export class EdgeRuntimeUnsupportedError extends Error {
  readonly code = 'EDGE_UNSUPPORTED' as const;
  readonly statusCode = 501 as const;
  readonly feature: string;

  constructor(feature: string) {
    super(
      `[${feature}] Local OS binaries and filesystem access are not supported in Cloudflare Workers (workerd). Offload media processing to an external worker.`,
    );
    this.name = 'EdgeRuntimeUnsupportedError';
    this.feature = feature;
  }
}

let forceEdgeRuntimeOverride: boolean | null = null;

/** Test-only override to simulate Cloudflare Workers runtime in Vitest. */
export function _setForceEdgeRuntimeForTest(value: boolean | null): void {
  forceEdgeRuntimeOverride = value;
}

/** Returns true when executing inside Cloudflare Workers (`workerd`) or Edge Runtime. */
export function isEdgeRuntime(): boolean {
  if (forceEdgeRuntimeOverride !== null) return forceEdgeRuntimeOverride;
  const g = globalThis as {
    EdgeRuntime?: unknown;
    navigator?: { userAgent?: string };
    process?: { versions?: { node?: string } };
  };
  if (typeof g.navigator?.userAgent === 'string' && g.navigator.userAgent === 'Cloudflare-Workers') {
    return true;
  }
  if (typeof g.EdgeRuntime === 'string') {
    return true;
  }
  if (!g.process?.versions?.node) {
    return true;
  }
  return false;
}

/** Fail closed with EdgeRuntimeUnsupportedError when running outside Node.js. */
export function assertNodeRuntime(feature: string): void {
  if (isEdgeRuntime()) {
    throw new EdgeRuntimeUnsupportedError(feature);
  }
}
