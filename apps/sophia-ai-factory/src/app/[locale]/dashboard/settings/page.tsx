export const dynamic = 'force-dynamic';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getUserTier } from '@/seed/db/get-user-tier';
import { listUserApiKeyProviders } from '@/tree/byok/user-api-key-store';
import { getChatIdByUserId } from '@/tree/telegram/user-mappings-service';
import SettingsPage from '@/components/stitch/screens/settings/settings-page';
import { U30ScreenSwitch } from '@/components/stitch/v2/u30/u30-screen-switch';
import type {
  U30Locale,
  U30TelemetrySnapshot,
} from '@/components/stitch/v2/u30/u30-contract';

const ALLOWED_SETTINGS_TABS = new Set([
  'connections',
  'account',
  'security',
  'apiKeys',
  'storage',
  'usage',
  'team',
  'openCore',
  'preferences',
]);

export default async function DashboardSettingsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const requestedTab = resolvedSearchParams?.tab;
  const initialTab =
    requestedTab && ALLOWED_SETTINGS_TABS.has(requestedTab) ? requestedTab : 'apiKeys';
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U30Locale =
    locale === 'en' || (locale !== 'vi' && headerLocale === 'en') ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

  const loadTelegramChatId = async (userId: string): Promise<string | null> => {
    try {
      return await getChatIdByUserId(userId);
    } catch {
      return null;
    }
  };

  const [orgResult, tierResult, providersResult, telegramResult] = await Promise.allSettled([
    resolveOrgId(user.id),
    getUserTier(user.id),
    listUserApiKeyProviders(user.id),
    loadTelegramChatId(user.id),
  ]);

  const workspaceId =
    orgResult.status === 'fulfilled' && typeof orgResult.value === 'string'
      ? orgResult.value
      : '';
  const currentTier =
    tierResult.status === 'fulfilled' && typeof tierResult.value === 'string'
      ? tierResult.value
      : 'BASIC';
  const configuredProviders =
    providersResult.status === 'fulfilled' && Array.isArray(providersResult.value)
      ? providersResult.value
      : [];
  const telegramPaired =
    telegramResult.status === 'fulfilled' &&
    typeof telegramResult.value === 'string' &&
    telegramResult.value.trim().length > 0;

  const snapshot: U30TelemetrySnapshot = {
    userName: user.full_name || '',
    userEmail: user.email || '',
    workspaceId,
    currentTier,
    configuredProviders,
    telegramPaired,
    lastSyncedEpochMs: Date.now(),
  };

  return (
    <U30ScreenSwitch
      locale={resolvedLocale}
      snapshot={snapshot}
      embeddedInShell
      settingsSlot={
        <SettingsPage
          userName={snapshot.userName}
          userEmail={snapshot.userEmail}
          currentTier={snapshot.currentTier}
          initialTab={initialTab}
          embedded
        />
      }
    />
  );
}
