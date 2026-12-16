import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireAdminWithRecentAuth } from '@/seed/auth/require-admin';
import {
  getVnGeoBlockConfig,
  parseSeedAllowlist,
  saveVnGeoBlockConfig,
  type GeoBlockAllowlistEntry,
} from '@/seed/security/geo-block-config';
import { isIpInAllowlist, isValidIpOrCidr } from '@/seed/security/ip-cidr-matcher';
import { toError } from '@/seed/utils/to-error';

export const dynamic = 'force-dynamic';

const allowlistEntrySchema = z.object({
  cidr: z.string().trim().min(1).max(64),
  label: z.string().trim().max(120).optional(),
  addedAt: z.string().trim().max(64).optional(),
});

const putGeoBlockSchema = z.object({
  enabled: z.boolean(),
  allowlist: z.array(allowlistEntrySchema).max(200),
  blockAffiliateRedirects: z.boolean().optional(),
  autoWhitelistCurrentIp: z.boolean().optional(),
});

function readCallerGeo(request: NextRequest): {
  currentIp: string | null;
  currentCountry: string | null;
} {
  const currentIp = request.headers.get('cf-connecting-ip')?.trim() || null;
  const currentCountry = request.headers.get('cf-ipcountry')?.trim().toUpperCase() || null;
  return { currentIp, currentCountry };
}

function deduplicateAllowlist(entries: GeoBlockAllowlistEntry[]): GeoBlockAllowlistEntry[] {
  const seen = new Set<string>();
  const result: GeoBlockAllowlistEntry[] = [];
  for (const entry of entries) {
    const cidr = entry.cidr.trim();
    if (seen.has(cidr)) continue;
    seen.add(cidr);
    result.push({
      cidr,
      ...(entry.label ? { label: entry.label } : {}),
      ...(entry.addedAt ? { addedAt: entry.addedAt } : {}),
    });
  }
  return result;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth instanceof Response) return auth;

  const config = await getVnGeoBlockConfig({ bypassCache: true });
  const { currentIp, currentCountry } = readCallerGeo(request);

  return NextResponse.json({
    enabled: config.enabled,
    allowlist: config.allowlist,
    passes: config.passes ?? [],
    seedCount: config.seedAllowlist.length,
    blockAffiliateRedirects: config.blockAffiliateRedirects,
    currentIp,
    currentCountry,
    currentIpAllowed: isIpInAllowlist(currentIp, config.effectiveAllowlist),
  });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  let body: z.infer<typeof putGeoBlockSchema>;
  try {
    body = putGeoBlockSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      { error: 'INVALID_PAYLOAD', message: toError(error).message },
      { status: 400 },
    );
  }

  const invalidEntries = body.allowlist
    .map((entry) => entry.cidr)
    .filter((cidr) => !isValidIpOrCidr(cidr));
  if (invalidEntries.length > 0) {
    return NextResponse.json(
      {
        error: 'INVALID_CIDR',
        message: 'One or more IP/CIDR entries are invalid.',
        invalidEntries,
      },
      { status: 400 },
    );
  }

  const nextAllowlist = deduplicateAllowlist(body.allowlist);
  const seedAllowlist = parseSeedAllowlist();
  const { currentIp, currentCountry } = readCallerGeo(request);

  if (body.enabled && currentCountry === 'VN') {
    const currentlyAllowed = isIpInAllowlist(currentIp, [...nextAllowlist, ...seedAllowlist]);
    if (!currentlyAllowed) {
      if (body.autoWhitelistCurrentIp && currentIp && isValidIpOrCidr(currentIp)) {
        nextAllowlist.push({
          cidr: currentIp,
          label: 'Auto-added Admin IP',
          addedAt: new Date().toISOString(),
        });
      } else {
        return NextResponse.json(
          {
            error: 'SELF_LOCKOUT_PREVENTED',
            message:
              'Cannot enable VN geo-block while your current VN IP is not in the allowlist.',
          },
          { status: 400 },
        );
      }
    }
  }

  const blockAffiliateRedirects = body.blockAffiliateRedirects ?? false;
  const persisted = await saveVnGeoBlockConfig(
    {
      enabled: body.enabled,
      allowlist: nextAllowlist,
      blockAffiliateRedirects,
    },
    auth.user.id,
  );

  if (!persisted) {
    return NextResponse.json(
      { error: 'STORE_UNAVAILABLE', message: 'Platform config store is unavailable.' },
      { status: 503 },
    );
  }

  const effectiveAllowlist = [...nextAllowlist.map((e) => e.cidr), ...seedAllowlist];
  return NextResponse.json({
    enabled: body.enabled,
    allowlist: nextAllowlist,
    seedCount: seedAllowlist.length,
    blockAffiliateRedirects,
    currentIp,
    currentCountry,
    currentIpAllowed: isIpInAllowlist(currentIp, effectiveAllowlist),
  });
}
