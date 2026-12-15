'use client';

/**
 * Form input fields for HeyGen v3 BYOK Quick Video Studio.
 *
 * @module components/video-studio/heygen-v3-byok-form-fields
 */

import type {
  HeygenAvatarOption,
  StudioCopy,
  StudioLocale,
  VideoPlatform,
} from './heygen-v3-byok-helpers';

const PLATFORMS: readonly VideoPlatform[] = ['youtube_shorts', 'tiktok', 'instagram_reels'];

interface HeygenStudioFormFieldsProps {
  copy: StudioCopy;
  topic: string;
  niche: string;
  platform: VideoPlatform;
  language: StudioLocale;
  avatarId: string;
  avatars: HeygenAvatarOption[];
  loadingAvatars: boolean;
  isBusy: boolean;
  onTopicChange: (value: string) => void;
  onNicheChange: (value: string) => void;
  onPlatformChange: (value: VideoPlatform) => void;
  onLanguageChange: (value: StudioLocale) => void;
  onAvatarChange: (value: string) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/10 bg-[#F8F9FC] dark:bg-[#1A1B22] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]';

export function HeygenStudioFormFields({
  copy,
  topic,
  niche,
  platform,
  language,
  avatarId,
  avatars,
  loadingAvatars,
  isBusy,
  onTopicChange,
  onNicheChange,
  onPlatformChange,
  onLanguageChange,
  onAvatarChange,
}: HeygenStudioFormFieldsProps) {
  return (
    <>
      <div className="space-y-1.5">
        <label htmlFor="heygen-topic" className="block text-sm font-medium">
          {copy.topicLabel}
        </label>
        <textarea
          id="heygen-topic"
          value={topic}
          onChange={(e) => onTopicChange(e.target.value)}
          placeholder={copy.topicPlaceholder}
          rows={3}
          maxLength={500}
          disabled={isBusy}
          className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-[#F8F9FC] dark:bg-[#1A1B22] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="heygen-niche" className="block text-sm font-medium">
            {copy.nicheLabel}
          </label>
          <input
            id="heygen-niche"
            type="text"
            value={niche}
            onChange={(e) => onNicheChange(e.target.value)}
            placeholder={copy.nichePlaceholder}
            maxLength={80}
            disabled={isBusy}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="heygen-platform" className="block text-sm font-medium">
            {copy.platformLabel}
          </label>
          <select
            id="heygen-platform"
            value={platform}
            onChange={(e) => onPlatformChange(e.target.value as VideoPlatform)}
            disabled={isBusy}
            className={INPUT_CLASS}
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {copy.platforms[p]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="heygen-language" className="block text-sm font-medium">
            {copy.languageLabel}
          </label>
          <select
            id="heygen-language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as StudioLocale)}
            disabled={isBusy}
            className={INPUT_CLASS}
          >
            <option value="vi">{copy.languages.vi}</option>
            <option value="en">{copy.languages.en}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="heygen-avatar" className="block text-sm font-medium">
            {copy.avatarLabel}
          </label>
          <select
            id="heygen-avatar"
            value={avatarId}
            onChange={(e) => onAvatarChange(e.target.value)}
            disabled={isBusy || loadingAvatars}
            className={INPUT_CLASS}
          >
            <option value="">
              {loadingAvatars ? copy.loadingAvatars : copy.avatarAutoOption}
            </option>
            {avatars.map((a) => (
              <option key={a.avatar_id} value={a.avatar_id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}
