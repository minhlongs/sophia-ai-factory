'use client';

import React, { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { User, Key, BarChart3, Users, Languages, HardDrive, Shield, Fingerprint, Link2 } from 'lucide-react';
import { cn } from '@/seed/utils/cn';
import { Link } from '@/navigation';
import { SettingsProfileSection } from '@/components/settings/settings-profile-section';
import { SettingsConnectionsSection } from '@/components/settings/settings-connections-section';
import { AffiliateNetworksSection } from '@/components/settings/affiliate-networks-section';
import { SettingsSecuritySection } from '@/components/settings/settings-security-section';
import { ApiKeysManager } from '@/components/settings/api-keys-manager';
import { StorageSettingsForm } from '@/components/settings/storage-settings-form';
import { AccountOwnershipView } from '@/components/settings/account-ownership-view';
import { SettingsAppearanceThemeSection } from '@/components/settings/settings-appearance-theme';
import { SettingsLocaleDangerSection } from '@/components/settings/settings-locale-danger';
import { SettingsJurisdictionPicker } from '@/components/settings/settings-jurisdiction-picker';
import { OpenCorePortabilityPanel } from '@/components/settings/open-core-portability-panel';

interface SettingsPageProps {
  userName?: string;
  userEmail?: string;
  currentTier?: string;
  periodEnd?: string | null;
  completedOrderCount?: number;
  initialTab?: string;
  embedded?: boolean;
}

const NAV_TAB_SPECS = [
  { id: 'connections', labelKey: null, icon: Link2 },
  { id: 'account', labelKey: 'tabs.account', icon: User },
  { id: 'security', labelKey: 'tabs.security', icon: Fingerprint },
  { id: 'apiKeys', labelKey: 'tabs.apiKeys', icon: Key },
  { id: 'storage', labelKey: 'tabs.storage', icon: HardDrive },
  { id: 'usage', labelKey: 'tabs.usage', icon: BarChart3 },
  { id: 'team', labelKey: 'tabs.team', icon: Users },
  { id: 'openCore', labelKey: 'tabs.openCore', icon: Shield },
  { id: 'preferences', labelKey: 'tabs.preferences', icon: Languages },
] as const;

export default function SettingsPage({
  userName = '',
  userEmail = '',
  initialTab = 'connections',
  embedded = false,
}: SettingsPageProps = {}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const t = useTranslations('stitch.settingsPage');
  const isVi = useLocale() === 'vi';
  const HeadingTag = embedded ? 'h2' : 'h1';

  return (
    <div className="text-on-surface">
      <div className={embedded ? 'space-y-6' : 'max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8'}>
        {!embedded && (
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-outline-variant/25 pb-6">
            <div>
              <HeadingTag className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface">
                {t('title')}
              </HeadingTag>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
                {t('subtitle')}
              </p>
            </div>
            <Link
              href="/settings/usage"
              className="inline-flex min-h-[44px] items-center gap-2 bg-primary/10 hover:bg-primary/20 text-primary-text border border-primary/30 px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all shadow-sm"
            >
              <BarChart3 className="w-4 h-4" />
              {t('viewBillingMetering')}
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-outline-variant/25">
          {NAV_TAB_SPECS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const tabLabel = tab.labelKey
              ? t(tab.labelKey)
              : isVi
                ? 'Kết nối'
                : 'Connections';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap',
                  isActive
                    ? 'bg-primary-container text-on-primary-container shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high',
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{tabLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-8">
          {activeTab === 'connections' && (
            <div className="space-y-8">
              <SettingsConnectionsSection />
              <AffiliateNetworksSection />
            </div>
          )}
          {activeTab === 'account' && <SettingsProfileSection initialName={userName} email={userEmail} />}
          {activeTab === 'security' && <SettingsSecuritySection />}
          {activeTab === 'apiKeys' && <ApiKeysManager />}
          {activeTab === 'storage' && (
            <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-outline-variant/25">
              <StorageSettingsForm />
            </div>
          )}
          {activeTab === 'usage' && (
            <div className="bg-card rounded-2xl p-8 shadow-sm border border-outline-variant/25 text-center space-y-4">
              <BarChart3 className="w-10 h-10 text-primary mx-auto" />
              <div className="max-w-md mx-auto space-y-2">
                <h3 className="text-lg font-bold text-on-surface">{t('usagePanel.title')}</h3>
                <p className="text-xs text-on-surface-variant">
                  {t('usagePanel.description')}
                </p>
              </div>
              <Link
                href="/settings/usage"
                className="inline-flex min-h-[44px] items-center gap-2 bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-mono font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all active:scale-95"
              >
                {t('usagePanel.cta')}
              </Link>
            </div>
          )}
          {activeTab === 'team' && <AccountOwnershipView />}
          {activeTab === 'openCore' && <OpenCorePortabilityPanel />}
          {activeTab === 'preferences' && (
            <>
              <SettingsAppearanceThemeSection />
              <SettingsJurisdictionPicker />
              <SettingsLocaleDangerSection />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
