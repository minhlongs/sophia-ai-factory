export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { loadUserCampaigns } from '@/land/campaigns';
import CampaignsPage from '@/components/stitch/screens/campaigns/campaigns-page';
import { OpcFiveStageAutopilotRail } from '@/components/opc/opc-five-stage-autopilot-rail';

export default async function DashboardCampaignsRoute(props?: {
  params?: Promise<{ locale?: string }>;
}) {
  const resolvedParams = props?.params ? await props.params : undefined;
  const locale = resolvedParams?.locale === 'en' ? 'en' : 'vi';
  const isVi = locale === 'vi';
  const user = await getCurrentUser();
  const campaigns = user ? await loadUserCampaigns(user.id) : [];

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-7xl space-y-3 px-4 pt-4 sm:px-6">
        <OpcFiveStageAutopilotRail locale={locale} activeStage={3} />
        <div
          data-testid="opc-campaigns-handoff-strip"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-xs shadow-sm"
        >
          <p className="text-muted-foreground">
            {isVi
              ? 'Các chiến dịch đồng bộ từ /zai-atoz (zai.sophia_handoff.v1) đi qua Cổng Duyệt Exit-7 → Tuần Tra 6 Mốc → Kho Tệp B2B Vault.'
              : 'Campaigns synced from /zai-atoz (zai.sophia_handoff.v1) flow through Exit-7 Approvals → 6-Window Patrol → Owned B2B Vault.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/${locale}/dashboard/approvals`}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-background px-3.5 py-2 font-semibold text-foreground hover:bg-muted/50"
            >
              {isVi ? 'Mở Cổng Duyệt Exit-7' : 'Open Exit-7 Approvals'}
            </Link>
            <Link
              href={`/${locale}/dashboard/youtube/analytics`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-3.5 py-2 font-semibold text-primary-foreground hover:opacity-90"
            >
              {isVi ? 'Tuần Tra Hậu Kỳ 6 Mốc' : 'Post-Publish Patrol'}
            </Link>
          </div>
        </div>
      </div>
      <CampaignsPage initialCampaigns={campaigns} totalCampaigns={campaigns.length} />
    </div>
  );
}
