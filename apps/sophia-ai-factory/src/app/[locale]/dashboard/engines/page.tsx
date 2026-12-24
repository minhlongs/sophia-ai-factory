import { EngineWorkbench } from '@/components/studio-kit/engine-workbench';
import { requireAdminOrRedirect } from '../_lib/require-admin-or-redirect';

export const dynamic = 'force-dynamic';

export default async function DashboardEnginesPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale } = await params;
  const { locale: normalizedLocale } = await requireAdminOrRedirect({
    locale,
    customerRedirectPath: '/dashboard',
  });
  return (
    <div className="mx-auto max-w-6xl py-2">
      <EngineWorkbench locale={normalizedLocale} />
    </div>
  );
}
