import { headers } from 'next/headers';
import { requireMasterTier } from '@/seed/auth/require-master-tier';
import { getD1 } from '@/seed/db/client';
import {
  createA23Telemetry,
  type A23Locale,
} from '@/components/stitch/v2/a23/a23-contract';
import { A23ScreenSwitch } from '@/components/stitch/v2/a23/a23-screen-switch';
import { MonitoringDashboardView } from '@/app/(app)/dashboard/admin/monitoring/components/monitoring-dashboard-view';
import {
  getHoneycombDataset,
  getOtelSampleRate,
  getSentryDsn,
  hasHoneycombApiKey,
  hasSentryDsn,
} from '@/app/(app)/dashboard/admin/monitoring/components/monitoring-env';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Monitoring | Admin | Sophia AI' };

export default async function MonitoringPage({
  params,
}: {
  params: Promise<{ locale?: string }>;
}): Promise<React.JSX.Element> {
  const [reqHeaders, routeParams] = await Promise.all([headers(), params]);
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const rawLocale = headerLocale || routeParams?.locale || 'vi';
  const resolvedLocale: A23Locale = rawLocale.startsWith('en') ? 'en' : 'vi';

  const user = await requireMasterTier({
    loginRedirect: `/${resolvedLocale}/login`,
    denyRedirect: `/${resolvedLocale}/dashboard?error=admin_required`,
  });

  let d1BindingOk = false;
  try {
    const db = await getD1();
    d1BindingOk = Boolean(db);
  } catch {
    d1BindingOk = false;
  }

  const telemetry = createA23Telemetry({
    adminId: user.id,
    sentryOk: hasSentryDsn(),
    sentryDsn: getSentryDsn(),
    sentryTracesSampleRate: process.env.NODE_ENV === 'production' ? '0.05 (5%)' : '1.0 (100%)',
    honeycombKeyOk: hasHoneycombApiKey(),
    honeycombDataset: getHoneycombDataset(),
    otelSampleRate: getOtelSampleRate(),
    otelServiceName: process.env.OTEL_SERVICE_NAME || 'sophia-api',
    nodeEnv: process.env.NODE_ENV ?? 'unknown',
    releaseTag: process.env.COMMIT_SHA || process.env.SENTRY_RELEASE || 'local',
    d1BindingOk,
  });

  return (
    <A23ScreenSwitch
      locale={resolvedLocale}
      telemetry={telemetry}
      monitoringSlot={<MonitoringDashboardView locale={resolvedLocale} />}
    />
  );
}
