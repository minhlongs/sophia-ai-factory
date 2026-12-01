'use client';

/**
 * Bilingual Creator Studio Portal
 *
 * Route: /[locale]/(app)/creator/studio
 * Accessible at: /creator/studio, /vi/creator/studio, /en/creator/studio
 *
 * Implements Milestone 2 (R2):
 * - Autonomous Creator Marketplace & 70/30 Royalty Protocol
 * - Template Registry, Review Statuses & Quality Ratings
 * - OCC CAS Ledger Earnings & Balances
 * - Dual-Rail Withdrawals: Web3 USDT (TRC-20) & Vietnam Domestic VietQR (NAPAS 247)
 *
 * @module app/[locale]/(app)/creator/studio/page
 */

import React, { useState, use } from 'react';
import { AlertCircle } from 'lucide-react';
import { MarketplaceUnavailableNotice } from '@/components/sop-marketplace/marketplace-unavailable-notice';
import { CREATOR_MARKETPLACE_V2_ENABLED } from '@/land/sop-marketplace/availability';
import { U17ScreenSwitch } from '@/components/stitch/v2/u17/u17-screen-switch';
import { formatU17Usd } from '@/components/stitch/v2/u17/u17-contract';
import {
  type PageProps,
  useCreatorStudioData,
} from './components';
import {
  type StudioTabKey,
  StudioTabsSection,
  StudioModalsSection,
} from './studio-tabs-and-modals';

export default function CreatorStudioPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const locale = resolvedParams.locale === 'vi' ? 'vi' : 'en';
  const isVi = locale === 'vi';

  const [activeTab, setActiveTab] = useState<StudioTabKey>('templates');

  const {
    stats,
    templates,
    withdrawals,
    loading,
    errorMsg,
    isTemplateModalOpen,
    setIsTemplateModalOpen,
    submittingTemplate,
    templateForm,
    setTemplateForm,
    isWithdrawModalOpen,
    setIsWithdrawModalOpen,
    submittingWithdraw,
    withdrawForm,
    setWithdrawForm,
    activeQrModal,
    setActiveQrModal,
    handleCreateTemplate,
    handleCreateWithdrawal,
  } = useCreatorStudioData(isVi);

  if (!CREATOR_MARKETPLACE_V2_ENABLED) {
    return (
      <div className="min-h-screen bg-surface text-on-surface p-6 md:p-10 space-y-8 max-w-7xl mx-auto">
        <MarketplaceUnavailableNotice />
      </div>
    );
  }

  const totalUses = templates.reduce((acc, template) => acc + template.useCount, 0);

  const metrics = {
    grossEarningsFormatted: formatU17Usd(stats.grossEarningsCents, locale),
    creatorRoyaltyFormatted: formatU17Usd(stats.creatorRoyaltyCents, locale),
    availableBalanceFormatted: formatU17Usd(stats.availableBalanceCents, locale),
    templateCount: templates.length,
    totalUses,
    withdrawalCount: withdrawals.length,
    averageRatingFormatted: stats.averageRating > 0 ? stats.averageRating.toFixed(1) : '5.0',
    totalReviews: stats.totalReviews,
  };

  const errorAlertSlot = errorMsg ? (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-2xl bg-error/10 border border-error/30 p-4 text-sm text-error"
    >
      <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{errorMsg}</span>
    </div>
  ) : null;

  const tabsSlot = (
    <StudioTabsSection
      isVi={isVi}
      loading={loading}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      templates={templates}
      withdrawals={withdrawals}
      onOpenTemplateModal={() => setIsTemplateModalOpen(true)}
      onOpenQrModal={setActiveQrModal}
    />
  );

  const modalsSlot = (
    <StudioModalsSection
      isVi={isVi}
      availableBalanceCents={stats.availableBalanceCents}
      isTemplateModalOpen={isTemplateModalOpen}
      submittingTemplate={submittingTemplate}
      templateForm={templateForm}
      onChangeTemplateForm={setTemplateForm}
      onCloseTemplateModal={() => setIsTemplateModalOpen(false)}
      onSubmitTemplate={handleCreateTemplate}
      isWithdrawModalOpen={isWithdrawModalOpen}
      submittingWithdraw={submittingWithdraw}
      withdrawForm={withdrawForm}
      onChangeWithdrawForm={setWithdrawForm}
      onCloseWithdrawModal={() => setIsWithdrawModalOpen(false)}
      onSubmitWithdraw={handleCreateWithdrawal}
      activeQrModal={activeQrModal}
      onCloseQrModal={() => setActiveQrModal(null)}
    />
  );

  return (
    <U17ScreenSwitch
      locale={locale}
      metrics={metrics}
      onOpenTemplateModal={() => setIsTemplateModalOpen(true)}
      onOpenWithdrawModal={() => setIsWithdrawModalOpen(true)}
      errorAlertSlot={errorAlertSlot}
      tabsSlot={tabsSlot}
      modalsSlot={modalsSlot}
    />
  );
}
