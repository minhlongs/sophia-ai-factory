/**
 * 12-Locale Geo-Prime Stagger Scheduler
 *
 * Maps all 12 `GlobalVideoLocale` markets to their primary buyer UTC offset
 * and two daily local prime conversion windows (Morning 08:00, Evening 19:30),
 * enforces the 4-hour channel cooldown, and staggers YouTube (+0m), TikTok
 * (+32m), and Instagram Reels (+64m) with deterministic FNV-1a jitter (-6..+6m).
 *
 * Layer: tree (pure domain logic — imports `seed` only, zero side effects)
 * @module tree/publishing/viral-distribution/geo-prime-stagger-scheduler
 */

import {
  normalizeGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';

const MIN_LEAD_BUFFER_SEC = 300;
const CHANNEL_COOLDOWN_SEC = 4 * 3600;
const SECONDS_PER_DAY = 86_400;
const MORNING_WINDOW_SEC = 8 * 3600;
const EVENING_WINDOW_SEC = (19 * 60 + 30) * 60;
const TIKTOK_STAGGER_SEC = 32 * 60;
const INSTAGRAM_STAGGER_SEC = 64 * 60;
const MAX_JITTER_SEC = 6 * 60;

export interface GeoPrimeLocaleProfile {
  readonly locale: GlobalVideoLocale;
  readonly timezone: string;
  readonly utcOffsetMinutes: number;
  readonly morningHourLabel: '08:00';
  readonly eveningHourLabel: '19:30';
}

export const GEO_PRIME_LOCALE_PROFILES: Readonly<
  Record<GlobalVideoLocale, GeoPrimeLocaleProfile>
> = {
  en: {
    locale: 'en',
    timezone: 'America/New_York',
    utcOffsetMinutes: -300,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  vi: {
    locale: 'vi',
    timezone: 'Asia/Ho_Chi_Minh',
    utcOffsetMinutes: 420,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  es: {
    locale: 'es',
    timezone: 'America/Mexico_City',
    utcOffsetMinutes: -360,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  pt: {
    locale: 'pt',
    timezone: 'America/Sao_Paulo',
    utcOffsetMinutes: -180,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  de: {
    locale: 'de',
    timezone: 'Europe/Berlin',
    utcOffsetMinutes: 60,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  fr: {
    locale: 'fr',
    timezone: 'Europe/Paris',
    utcOffsetMinutes: 60,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  ja: {
    locale: 'ja',
    timezone: 'Asia/Tokyo',
    utcOffsetMinutes: 540,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  ko: {
    locale: 'ko',
    timezone: 'Asia/Seoul',
    utcOffsetMinutes: 540,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  id: {
    locale: 'id',
    timezone: 'Asia/Jakarta',
    utcOffsetMinutes: 420,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  th: {
    locale: 'th',
    timezone: 'Asia/Bangkok',
    utcOffsetMinutes: 420,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  hi: {
    locale: 'hi',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
  zh: {
    locale: 'zh',
    timezone: 'Asia/Taipei',
    utcOffsetMinutes: 480,
    morningHourLabel: '08:00',
    eveningHourLabel: '19:30',
  },
};

export interface GeoPrimeStaggerInput {
  readonly videoLocale: GlobalVideoLocale;
  readonly nowUnixSec: number;
  readonly seedKey: string;
  readonly lastChannelPostUnixSec?: number;
}

export interface GeoPrimeStaggerSchedule {
  readonly videoLocale: GlobalVideoLocale;
  readonly timezone: string;
  readonly utcOffsetMinutes: number;
  readonly windowType: 'morning' | 'evening';
  readonly localWindowLabel: string;
  readonly baseUnixSec: number;
  readonly baseIso: string;
  readonly youtubeUnixSec: number;
  readonly youtubeIso: string;
  readonly tiktokUnixSec: number;
  readonly tiktokIso: string;
  readonly instagramUnixSec: number;
  readonly instagramIso: string;
  readonly jitterSeconds: {
    readonly youtube: number;
    readonly tiktok: number;
    readonly instagram: number;
  };
}

function fnv1a32(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function computeJitterSec(seedKey: string, channelTag: 'yt' | 'tt' | 'ig'): number {
  const hash = fnv1a32(`${seedKey}:${channelTag}`);
  return (hash % (MAX_JITTER_SEC * 2 + 1)) - MAX_JITTER_SEC;
}

function formatUtcOffset(utcOffsetMinutes: number): string {
  const sign = utcOffsetMinutes >= 0 ? '+' : '-';
  const absMinutes = Math.abs(utcOffsetMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  return minutes === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Computes the next eligible buyer-locale prime conversion window and returns
 * deterministically jittered, staggered publish timestamps for YouTube Shorts,
 * TikTok, and Instagram Reels.
 */
export function computeGeoPrimeStaggerSchedule(
  input: GeoPrimeStaggerInput,
): GeoPrimeStaggerSchedule {
  if (!Number.isFinite(input.nowUnixSec)) {
    throw new RangeError('nowUnixSec must be a finite Unix timestamp in seconds');
  }

  const locale = normalizeGlobalVideoLocale(input.videoLocale, 'en');
  const profile = GEO_PRIME_LOCALE_PROFILES[locale];
  const utcOffsetSec = profile.utcOffsetMinutes * 60;

  const baseLeadUnixSec = Math.trunc(input.nowUnixSec) + MIN_LEAD_BUFFER_SEC;
  const hasLastPost =
    input.lastChannelPostUnixSec !== undefined &&
    Number.isFinite(input.lastChannelPostUnixSec);
  const earliestEligibleUnixSec = hasLastPost
    ? Math.max(
        baseLeadUnixSec,
        Math.trunc(input.lastChannelPostUnixSec as number) + CHANNEL_COOLDOWN_SEC,
      )
    : baseLeadUnixSec;

  const jitterYtSec = computeJitterSec(input.seedKey, 'yt');
  const jitterTtSec = computeJitterSec(input.seedKey, 'tt');
  const jitterIgSec = computeJitterSec(input.seedKey, 'ig');

  // Shift earliest eligible instant into local wall-clock seconds to enumerate
  // today's 08:00, today's 19:30, and tomorrow's 08:00/19:30 windows.
  const localEarliestSec = earliestEligibleUnixSec + utcOffsetSec;
  const localDayStartSec = Math.floor(localEarliestSec / SECONDS_PER_DAY) * SECONDS_PER_DAY;

  const candidates: ReadonlyArray<{
    readonly windowType: 'morning' | 'evening';
    readonly baseUnixSec: number;
  }> = [
    {
      windowType: 'morning',
      baseUnixSec: localDayStartSec + MORNING_WINDOW_SEC - utcOffsetSec,
    },
    {
      windowType: 'evening',
      baseUnixSec: localDayStartSec + EVENING_WINDOW_SEC - utcOffsetSec,
    },
    {
      windowType: 'morning',
      baseUnixSec: localDayStartSec + SECONDS_PER_DAY + MORNING_WINDOW_SEC - utcOffsetSec,
    },
    {
      windowType: 'evening',
      baseUnixSec: localDayStartSec + SECONDS_PER_DAY + EVENING_WINDOW_SEC - utcOffsetSec,
    },
  ];

  // Pick the first prime window where both baseUnixSec and the jittered first
  // upload (YouTube) satisfy the lead buffer and 4h channel cooldown.
  const chosen =
    candidates.find(
      (c) =>
        c.baseUnixSec >= earliestEligibleUnixSec &&
        c.baseUnixSec + jitterYtSec >= earliestEligibleUnixSec,
    ) ?? candidates[candidates.length - 1];

  const baseUnixSec = chosen.baseUnixSec;
  const youtubeUnixSec = baseUnixSec + jitterYtSec;
  const tiktokUnixSec = baseUnixSec + TIKTOK_STAGGER_SEC + jitterTtSec;
  const instagramUnixSec = baseUnixSec + INSTAGRAM_STAGGER_SEC + jitterIgSec;

  const hourLabel =
    chosen.windowType === 'morning'
      ? profile.morningHourLabel
      : profile.eveningHourLabel;
  const localWindowLabel = `${hourLabel} ${profile.timezone} (${formatUtcOffset(profile.utcOffsetMinutes)})`;

  return {
    videoLocale: locale,
    timezone: profile.timezone,
    utcOffsetMinutes: profile.utcOffsetMinutes,
    windowType: chosen.windowType,
    localWindowLabel,
    baseUnixSec,
    baseIso: new Date(baseUnixSec * 1000).toISOString(),
    youtubeUnixSec,
    youtubeIso: new Date(youtubeUnixSec * 1000).toISOString(),
    tiktokUnixSec,
    tiktokIso: new Date(tiktokUnixSec * 1000).toISOString(),
    instagramUnixSec,
    instagramIso: new Date(instagramUnixSec * 1000).toISOString(),
    jitterSeconds: {
      youtube: jitterYtSec,
      tiktok: jitterTtSec,
      instagram: jitterIgSec,
    },
  };
}
