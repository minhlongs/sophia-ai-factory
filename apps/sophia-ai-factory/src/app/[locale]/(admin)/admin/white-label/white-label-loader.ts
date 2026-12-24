/**
 * Data loader for Enterprise White-Label & Custom Domain Management Route
 *
 * @module app/[locale]/(admin)/admin/white-label/white-label-loader
 */

import { getD1 } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { listCustomDomainsByOrg } from '@/tree/custom-domains/verification-service';
import { getOrgBranding } from '@/tree/branding/org-branding-repo';
import type { BrandingSettings } from '@/seed/tenant-settings/defaults';
import { DEFAULT_BRANDING } from '@/seed/tenant-settings/defaults';
import type { CustomDomainRecord } from '@/seed/types/custom-domains';

const DEFAULT_WHITE_LABEL_PRIMARY = '#4338CA';
const DEFAULT_WHITE_LABEL_ACCENT = '#B45309';

export interface WhiteLabelInitialBranding {
  orgId: string;
  agencyName: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  accentColor: string;
  pageTitle: string | null;
  footerText: string | null;
  welcomeMessage: string | null;
}

export interface AdminWhiteLabelContext {
  effectiveOrgId: string;
  initialDomains: CustomDomainRecord[];
  initialBranding: WhiteLabelInitialBranding | null;
}

async function resolveFallbackOrgId(db: D1Database): Promise<string | null> {
  try {
    const firstOrg = await db
      .prepare('SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1')
      .first<{ id: string }>();
    return firstOrg?.id ?? null;
  } catch {
    return null;
  }
}

function parseBrandingSettings(raw: string | undefined): Partial<BrandingSettings> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Partial<BrandingSettings>;
  } catch {
    return null;
  }
}

async function loadInitialBranding(
  db: D1Database,
  orgId: string,
): Promise<WhiteLabelInitialBranding | null> {
  try {
    const orgBranding = await getOrgBranding(db, orgId);
    const row = await db
      .prepare(`SELECT value FROM tenant_settings WHERE tenant_id = ?1 AND namespace = 'branding' LIMIT 1`)
      .bind(orgId)
      .first<{ value: string }>();
    const tenantSettings = parseBrandingSettings(row?.value);

    return {
      orgId,
      agencyName: tenantSettings?.agencyName ?? orgBranding?.agency_name ?? null,
      logoUrl: tenantSettings?.logoUrl ?? orgBranding?.logo_url ?? null,
      faviconUrl: tenantSettings?.faviconUrl ?? DEFAULT_BRANDING.faviconUrl,
      primaryColor:
        tenantSettings?.primaryColor ??
        orgBranding?.primary_color ??
        DEFAULT_WHITE_LABEL_PRIMARY,
      accentColor:
        tenantSettings?.accentColor ??
        DEFAULT_BRANDING.accentColor ??
        DEFAULT_WHITE_LABEL_ACCENT,
      pageTitle: tenantSettings?.socialMeta?.title ?? null,
      footerText: tenantSettings?.emailFooter ?? null,
      welcomeMessage: tenantSettings?.welcomeMessage ?? DEFAULT_BRANDING.welcomeMessage,
    };
  } catch {
    return null;
  }
}

export async function loadAdminWhiteLabelContext(userId: string): Promise<AdminWhiteLabelContext> {
  const db = await getD1();
  let orgId = await resolveOrgId(userId, db);

  if (!orgId && db) {
    orgId = await resolveFallbackOrgId(db);
  }

  const effectiveOrgId = orgId || 'platform-default-org';
  let initialDomains: CustomDomainRecord[] = [];
  let initialBranding: WhiteLabelInitialBranding | null = null;

  if (db && orgId) {
    try {
      initialDomains = await listCustomDomainsByOrg(db, orgId);
    } catch {
      initialDomains = [];
    }
    initialBranding = await loadInitialBranding(db, orgId);
  }

  return {
    effectiveOrgId,
    initialDomains,
    initialBranding,
  };
}
