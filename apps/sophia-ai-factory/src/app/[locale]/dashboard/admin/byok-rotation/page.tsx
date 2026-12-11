/**
 * /dashboard/admin/byok-rotation — BYOK Master Key Rotation console (Admin Archetype A06).
 *
 * Server Component gated to MASTER tier. Reads the current active master key
 * version, the last 10 key_versions rows, and the last 20 key-rotation audit
 * events from raas_audit_logs, then hands them to the Golden Reference A06 shell
 * with the interactive rotation console mounted via slot.
 *
 * @module app/(app)/dashboard/admin/byok-rotation/page
 */

import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { requireMasterTier } from '@/seed/auth/require-master-tier';
import { getD1 } from '@/seed/db/client';
import {
  createA06Telemetry,
  type A06Locale,
} from '@/components/stitch/v2/a06/a06-contract';
import { A06ScreenSwitch } from '@/components/stitch/v2/a06/a06-screen-switch';
import { ByokRotationClient } from '@/app/(app)/dashboard/admin/byok-rotation/byok-rotation-client';

export const dynamic = 'force-dynamic';

export interface KeyVersionItem {
  id: string;
  key_type: string;
  version: number;
  created_at: string;
  rotated_at: string | null;
  rotated_by: string | null;
  is_active: number;
}

export interface AuditLogItem {
  id: string;
  action: string;
  user_id: string | null;
  details: string | null;
  created_at: number | string;
}

interface PageProps {
  params?: Promise<{ locale?: string }>;
}

export default async function AdminByokRotationPage({ params }: PageProps = {}) {
  let headerLocale: string | null = null;
  try {
    const reqHeaders = await headers();
    headerLocale = reqHeaders.get('x-next-intl-locale');
  } catch {
    // Fallback outside Next.js request scope (e.g. direct unit test invocation)
  }

  const paramLocale = params ? (await params)?.locale : undefined;
  const resolvedLocale: A06Locale =
    headerLocale === 'en' || (!headerLocale && paramLocale === 'en') ? 'en' : 'vi';

  // Gate: non-MASTER redirects to /${resolvedLocale}/dashboard?error=admin_required, unauthenticated to /${resolvedLocale}/login
  const masterUser = await requireMasterTier(
    resolvedLocale === 'en'
      ? {
          loginRedirect: `/${resolvedLocale}/login`,
          denyRedirect: `/${resolvedLocale}/dashboard?error=admin_required`,
        }
      : {
          denyRedirect: `/${resolvedLocale}/dashboard?error=admin_required`,
        },
  );

  const t = await getTranslations({ locale: resolvedLocale, namespace: 'admin.keyRotation' });

  const d1 = await getD1();
  if (!d1) {
    return (
      <main className="min-h-screen bg-surface p-8 text-on-surface">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-on-surface-variant">{t('dbUnavailable')}</p>
        </div>
      </main>
    );
  }

  // 1. Current active master key version
  const currentVersion = await d1
    .prepare(
      `SELECT id, key_type, version, created_at, rotated_at, rotated_by, is_active
       FROM key_versions
       WHERE is_active = 1
       ORDER BY version DESC
       LIMIT 1`,
    )
    .first<KeyVersionItem | null>();

  // 2. Last 10 key versions (history)
  const versionHistory = await d1
    .prepare(
      `SELECT id, key_type, version, created_at, rotated_at, rotated_by, is_active
       FROM key_versions
       ORDER BY version DESC
       LIMIT 10`,
    )
    .all<KeyVersionItem>();

  // 3. Last 20 key-rotation audit events (action LIKE 'key_rotation.%' or 'KEY_ROTATION.%')
  const auditLogs = await d1
    .prepare(
      `SELECT id, action, user_id, details, created_at
       FROM raas_audit_logs
       WHERE LOWER(action) LIKE 'key_rotation.%'
       ORDER BY created_at DESC
       LIMIT 20`,
    )
    .all<AuditLogItem>();

  const resolvedCurrentVersion = currentVersion ?? null;
  const resolvedVersionHistory = versionHistory.results ?? [];
  const resolvedAuditLogs = auditLogs.results ?? [];

  const telemetry = createA06Telemetry({
    adminId: masterUser.id,
    currentVersion: resolvedCurrentVersion,
    versionHistory: resolvedVersionHistory,
    auditLogs: resolvedAuditLogs,
  });

  return (
    <div className="min-h-screen w-full">
      <A06ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        rotationConsoleSlot={
          <ByokRotationClient
            locale={resolvedLocale}
            currentVersion={resolvedCurrentVersion}
            versionHistory={resolvedVersionHistory}
            auditLogs={resolvedAuditLogs}
          />
        }
      />
    </div>
  );
}
