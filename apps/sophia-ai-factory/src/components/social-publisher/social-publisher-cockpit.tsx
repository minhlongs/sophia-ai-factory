/**
 * Social Publisher Cockpit Component
 * Control center integrating dispatch form, draft approval queue,
 * natural pacing, 9:16 safe-zone preview, and channel status cards.
 *
 * Layer: UI Component | File size: < 200 LOC | Zero :any.
 * @module components/social-publisher/social-publisher-cockpit
 */

'use client';

import React from 'react';
import { VerticalSafeZonePlayer } from './vertical-safe-zone-player';
import { ChannelCredentialsGrid } from './channel-credentials-grid';
import { DraftApprovalQueue } from './draft-approval-queue';
import { SocialPublisherDispatchForm } from './social-publisher-dispatch-form';
import { SocialPublisherCockpitHeader } from './social-publisher-cockpit-header';
import {
  SocialPublisherLocaleContext,
  useSocialPublisherCockpitState,
} from './social-publisher-cockpit-state';
import { createCockpitHandlers } from './social-publisher-cockpit-handlers';
import type { SocialPublisherCockpitProps } from './social-publisher-types';

export function SocialPublisherCockpit({
  locale = 'vi',
  initialChannels,
  initialDrafts,
  onDispatch,
  onToggleKillSwitch,
  onApproveDraft,
  onRefreshDrafts,
}: SocialPublisherCockpitProps) {
  const isVi = locale === 'vi';
  const state = useSocialPublisherCockpitState(initialChannels, initialDrafts);
  const handlers = createCockpitHandlers({
    locale,
    state,
    onDispatch,
    onToggleKillSwitch,
    onApproveDraft,
    onRefreshDrafts,
  });

  return (
    <SocialPublisherLocaleContext.Provider value={locale}>
      <div className="space-y-6 w-full max-w-7xl mx-auto font-body">
        <SocialPublisherCockpitHeader locale={locale} />

        <DraftApprovalQueue
          locale={locale}
          drafts={state.drafts}
          onApproveDraft={handlers.handleApproveDraft}
          onPreviewDraft={(d) => {
            state.setVideoUrl(d.videoUrl);
            state.setTitle(d.title);
            state.setCaption(d.description);
          }}
          onRefresh={onRefreshDrafts}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SocialPublisherDispatchForm
            locale={locale}
            title={state.title}
            setTitle={state.setTitle}
            caption={state.caption}
            setCaption={state.setCaption}
            videoUrl={state.videoUrl}
            setVideoUrl={state.setVideoUrl}
            selectedPlatforms={state.selectedPlatforms}
            togglePlatform={handlers.togglePlatform}
            useJitter={state.useJitter}
            setUseJitter={state.setUseJitter}
            isSubmitting={state.isSubmitting}
            alert={state.alert}
            onSubmit={handlers.handleSubmit}
          />

          <div className="lg:col-span-5 flex flex-col items-center p-5 rounded-xl bg-surface-container border border-outline-variant/25">
            <VerticalSafeZonePlayer
              locale={locale}
              videoUrl={state.videoUrl}
              activePlatform={state.activePlatform}
              onPlatformChange={state.setActivePlatform}
              title={state.title}
              caption={state.caption}
            />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-headline text-sm font-bold text-on-surface">
            {isVi ? 'Kênh đã liên kết & Hạn mức đăng bài' : 'Connected Channels & Daily Quota'}
          </h3>
          <ChannelCredentialsGrid
            channels={state.channels}
            onToggleKillSwitch={handlers.handleKillSwitch}
          />
        </div>
      </div>
    </SocialPublisherLocaleContext.Provider>
  );
}
