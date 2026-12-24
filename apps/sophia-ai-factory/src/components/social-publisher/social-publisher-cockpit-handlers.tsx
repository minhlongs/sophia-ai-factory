'use client';

/**
 * Event handlers for SocialPublisherCockpit.
 * Layer: components/social-publisher
 * @module components/social-publisher/social-publisher-cockpit-handlers
 */

import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import type {
  SocialPublisherCockpitProps,
  SocialPublisherLocale,
} from './social-publisher-types';
import type { SocialPublisherCockpitState } from './social-publisher-cockpit-state';

type HandlerProps = {
  locale: SocialPublisherLocale;
  state: SocialPublisherCockpitState;
  onDispatch?: SocialPublisherCockpitProps['onDispatch'];
  onToggleKillSwitch?: SocialPublisherCockpitProps['onToggleKillSwitch'];
  onApproveDraft?: SocialPublisherCockpitProps['onApproveDraft'];
  onRefreshDrafts?: SocialPublisherCockpitProps['onRefreshDrafts'];
};

const HANDLER_COPY = {
  vi: {
    missingTitle: 'Vui lòng nhập tiêu đề video.',
    missingPlatforms: 'Vui lòng chọn ít nhất 1 nền tảng.',
    scheduled: 'Đã lên lịch đăng bài với giãn cách tự nhiên.',
    publishFailed: 'Không thể gửi yêu cầu đăng bài.',
  },
  en: {
    missingTitle: 'Please enter a video title.',
    missingPlatforms: 'Please select at least 1 platform.',
    scheduled: 'Scheduled for publishing with natural spacing.',
    publishFailed: 'Failed to publish post.',
  },
} as const;

function validateDispatchInputs(
  state: SocialPublisherCockpitState,
  copy: (typeof HANDLER_COPY)[keyof typeof HANDLER_COPY],
): string | null {
  if (!state.title.trim()) {
    return copy.missingTitle;
  }
  if (state.selectedPlatforms.length === 0) {
    return copy.missingPlatforms;
  }
  return null;
}

export function createCockpitHandlers({
  locale,
  state,
  onDispatch,
  onToggleKillSwitch,
  onApproveDraft,
}: HandlerProps) {
  const copy = HANDLER_COPY[locale === 'vi' ? 'vi' : 'en'];

  const togglePlatform = (p: SocialPlatform) => {
    state.setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
    state.setActivePlatform(p);
  };

  const handleKillSwitch = async (channelId: string, current: boolean) => {
    const nextVal = !current;
    state.setChannels((prev) =>
      prev.map((c) => (c.channelId === channelId ? { ...c, killSwitchActive: nextVal } : c)),
    );
    if (onToggleKillSwitch) {
      const ok = await onToggleKillSwitch(channelId, current);
      if (!ok) {
        state.setChannels((prev) =>
          prev.map((c) => (c.channelId === channelId ? { ...c, killSwitchActive: current } : c)),
        );
      }
    }
  };

  const handleApproveDraft = async (jobId: string): Promise<boolean> => {
    if (onApproveDraft) {
      const ok = await onApproveDraft(jobId);
      if (ok) state.setDrafts((prev) => prev.filter((d) => d.id !== jobId));
      return ok;
    }
    state.setDrafts((prev) => prev.filter((d) => d.id !== jobId));
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateDispatchInputs(state, copy);
    if (validationError) {
      return state.setAlert({ type: 'err', text: validationError });
    }
    state.setIsSubmitting(true);
    state.setAlert(null);
    try {
      const res = onDispatch
        ? await onDispatch({
            title: state.title,
            caption: state.caption,
            videoUrl: state.videoUrl,
            platforms: state.selectedPlatforms,
            useJitter: state.useJitter,
          })
        : { ok: true, message: copy.scheduled };
      state.setAlert({ type: res.ok ? 'ok' : 'err', text: res.message });
      if (res.ok) {
        state.setTitle('');
        state.setCaption('');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : copy.publishFailed;
      state.setAlert({ type: 'err', text: message });
    } finally {
      state.setIsSubmitting(false);
    }
  };

  return { togglePlatform, handleKillSwitch, handleApproveDraft, handleSubmit };
}
