import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "@/land/webhooks/signature";

// IMPORTANT: do NOT add `export const revalidate = N` here. The route reads
// COMMIT_SHA / DEPLOYED_AT / OPENNEXT_VERSION from the runtime env. `revalidate`
// opts the route into build-time static generation where those vars are empty,
// baking stale values into the cached response.
export const dynamic = "force-dynamic";

// RED-TEAM #10: Public response returns short SHA + OpenNext version only.
// Full SHA + branch + commitMsg gated behind INTROSPECT_TOKEN bearer.

interface CloudflareEnv {
  COMMIT_SHA?: string;
  DEPLOYED_AT?: string;
  DEPLOY_BRANCH?: string;
  INTROSPECT_TOKEN?: string;
  OPENNEXT_VERSION?: string;
}

interface PublicVersionResponse {
  shortSha: string;
  deployedAt: string;
  opennextVersion: string;
}

interface FullVersionResponse extends PublicVersionResponse {
  commitSha: string;
  branch: string;
}

// Fallback — overridden at deploy time by deploy-with-sha.sh injecting
// OPENNEXT_VERSION into CF [vars]. The installed version is read from
// node_modules/@opennextjs/cloudflare/package.json during the deploy script.
const OPENNEXT_FALLBACK = "1.19.9";

function getEnv(request: NextRequest): CloudflareEnv {
  // CF Workers exposes env via request context; Next.js falls back to process.env
  const ctx = (request as NextRequest & { env?: CloudflareEnv }).env;
  return {
    COMMIT_SHA: ctx?.COMMIT_SHA ?? process.env.COMMIT_SHA,
    DEPLOYED_AT: ctx?.DEPLOYED_AT ?? process.env.DEPLOYED_AT,
    DEPLOY_BRANCH: ctx?.DEPLOY_BRANCH ?? process.env.DEPLOY_BRANCH,
    INTROSPECT_TOKEN: ctx?.INTROSPECT_TOKEN ?? process.env.INTROSPECT_TOKEN,
    OPENNEXT_VERSION: ctx?.OPENNEXT_VERSION ?? process.env.OPENNEXT_VERSION,
  };
}

function resolveVersion(env: CloudflareEnv): string {
  return env.OPENNEXT_VERSION ?? OPENNEXT_FALLBACK;
}

function isIntrospectAuthorized(request: NextRequest, env: CloudflareEnv): boolean {
  const token = env.INTROSPECT_TOKEN;
  if (!token) return false;
  const auth = request.headers.get("authorization") ?? "";
  return timingSafeEqual(auth, `Bearer ${token}`);
}

// Always serve fresh deployment metadata so post-deploy verification and
// callers never observe stale commit SHAs from CDN or browser caches.
const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "no-store",
  "Vary": "Authorization",
} as const;

export async function GET(request: NextRequest): Promise<Response> {
  const env = getEnv(request);
  const opennextVersion = resolveVersion(env);

  // Authorized path: always fresh, never cached.
  if (isIntrospectAuthorized(request, env)) {
    const commitSha = env.COMMIT_SHA ?? "unknown";
    const fullBody: FullVersionResponse = {
      shortSha: commitSha.slice(0, 8),
      deployedAt: env.DEPLOYED_AT ?? new Date().toISOString(),
      opennextVersion,
      commitSha,
      branch: env.DEPLOY_BRANCH ?? "unknown",
    };
    return NextResponse.json(fullBody, {
      headers: { "Cache-Control": "no-store", "Vary": "Authorization" },
    });
  }

  // Anonymous path — bypass `caches.default` in OpenNext Workers runtime.
  // CF CDN caches on Cache-Control headers alone; no Worker-side cache needed.
  return NextResponse.json(
    {
      shortSha: env.COMMIT_SHA?.slice(0, 8) ?? "unknown",
      deployedAt: env.DEPLOYED_AT ?? new Date().toISOString(),
      opennextVersion,
    },
    { headers: PUBLIC_CACHE_HEADERS },
  );
}
