/**
 * Pure 4-Track Commercial Ad JSON Timeline Compiler for Shotstack Edit v1.
 *
 * Track 0: Animated HTML5 Glass Lower-Third CTA Pill (final 3.5s, XSS-escaped, no raw URLs)
 * Track 1: Safe-Zone Kinetic Captions (mid-upper y=0.14, <=4 words/cue, suppressed in CTA window)
 * Track 2: Picture-in-Picture Rounded KOL Overlay (bottom-right during demo window)
 * Track 3: Base Full-Bleed Visual Spine (Hook -> zoomIn Demo -> CTA)
 *
 * Layer: tree (imports seed + sibling module only)
 * @module tree/video/cloud-nle-byok/shotstack-timeline-compiler
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  clampNumber,
  type ShotstackCaptionCue,
  type ShotstackClip,
  type ShotstackCommercialAdInput,
  type ShotstackEditPayload,
  type ShotstackTrack,
} from './cloud-nle-types';

const CTA_PILL_DURATION_SEC = 3.5;
const MAX_CAPTION_WORDS = 4;
const RAW_URL_PATTERN = /(?:https?:\/\/[^\s]+|\/api\/track\/[^\s]*)/gi;

const CTA_PILL_CSS =
  '.cta-pill{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px 30px;border-radius:24px;background:rgba(15,23,42,0.78);border:2px solid rgba(255,255,255,0.28);color:#fff;font-family:sans-serif;text-align:center;}' +
  '.cta-product{font-size:22px;font-weight:600;opacity:0.88;margin-bottom:6px;}' +
  '.cta-main{font-size:30px;font-weight:800;letter-spacing:0.3px;}';

const CAPTION_CSS =
  '.cap{display:inline-block;padding:10px 22px;border-radius:16px;background:rgba(9,10,16,0.72);color:#fff;font-family:sans-serif;font-size:42px;font-weight:800;text-align:center;}';

/** Escapes HTML special characters to prevent XSS inside Shotstack HTML5 assets. */
export function escapeHtmlEntities(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Strips raw `https://`, `http://`, and `/api/track/...` URLs from ad copy. */
export function sanitizeCommercialCopy(raw: string): string {
  return raw.replace(RAW_URL_PATTERN, '').replace(/\s+/g, ' ').trim();
}

function buildCtaPillClip(
  productName: string,
  vanityCoupon: string | null | undefined,
  locale: 'en' | 'vi',
  start: number,
  length: number,
): ShotstackClip {
  const cleanProduct = escapeHtmlEntities(sanitizeCommercialCopy(productName) || 'Sophia Pick');
  const cleanCoupon = vanityCoupon ? escapeHtmlEntities(sanitizeCommercialCopy(vanityCoupon)) : '';
  const pinnedHint = locale === 'vi' ? 'Link ở Bình luận Ghim' : 'Link in Pinned Comment';
  const headline = cleanCoupon
    ? `${locale === 'vi' ? 'Mã' : 'Code'}: ${cleanCoupon} • ${pinnedHint}`
    : `${cleanProduct} • ${pinnedHint}`;
  const html = `<div class="cta-pill"><div class="cta-product">${cleanProduct}</div><div class="cta-main">${headline}</div></div>`;

  return {
    asset: { type: 'html', html, css: CTA_PILL_CSS, width: 960, height: 180 },
    start,
    length,
    position: 'bottom',
    offset: { x: 0, y: 0.08 },
    transition: { in: 'slideUp', out: 'fade' },
  };
}

function buildCaptionClips(
  cues: readonly ShotstackCaptionCue[] | undefined,
  ctaPillStart: number,
): ShotstackClip[] {
  if (!cues?.length) return [];
  const clips: ShotstackClip[] = [];

  for (const cue of cues) {
    if (!Number.isFinite(cue.startSec) || !Number.isFinite(cue.lengthSec)) continue;
    const start = Math.max(0, Number(cue.startSec.toFixed(3)));
    if (start >= ctaPillStart) continue;
    const maxLen = Number((ctaPillStart - start).toFixed(3));
    const length = Math.min(Math.max(0.1, Number(cue.lengthSec.toFixed(3))), maxLen);
    if (length <= 0) continue;

    const words = sanitizeCommercialCopy(cue.text).split(' ').filter(Boolean).slice(0, MAX_CAPTION_WORDS);
    if (words.length === 0) continue;

    clips.push({
      asset: {
        type: 'html',
        html: `<div class="cap">${escapeHtmlEntities(words.join(' '))}</div>`,
        css: CAPTION_CSS,
        width: 940,
        height: 140,
      },
      start,
      length,
      position: 'center',
      offset: { x: 0, y: 0.14 },
    });
  }
  return clips;
}

/** Compiles a validated 4-track Shotstack Edit v1 JSON payload for vertical 9:16 commercial ads. */
export function compileShotstackCommercialAdPayload(
  input: ShotstackCommercialAdInput,
): ShotstackEditPayload {
  const hookUrl = assertSafePublicHttpsUrl(input.hookArollUrl).toString();
  const midDemoUrl = assertSafePublicHttpsUrl(input.midDemoVideoUrl).toString();
  const ctaUrl = assertSafePublicHttpsUrl(input.ctaArollUrl).toString();
  const pipUrl = input.midPipKolVideoUrl
    ? assertSafePublicHttpsUrl(input.midPipKolVideoUrl).toString()
    : undefined;
  const voiceoverUrl = input.voiceoverUrl
    ? assertSafePublicHttpsUrl(input.voiceoverUrl).toString()
    : undefined;
  const bgmUrl = input.bgmUrl ? assertSafePublicHttpsUrl(input.bgmUrl).toString() : undefined;

  const totalDuration = Number(clampNumber(input.durationSec, 4, 300).toFixed(3));
  const hookDuration = clampNumber(input.hookDurationSec, 0.5, Math.max(0.5, totalDuration - 1));
  const ctaDuration = clampNumber(input.ctaDurationSec, 0.5, Math.max(0.5, totalDuration - hookDuration));
  const midDuration = Math.max(0, Number((totalDuration - hookDuration - ctaDuration).toFixed(3)));
  const ctaStart = Number((hookDuration + midDuration).toFixed(3));
  const ctaPillLength = Number(Math.min(CTA_PILL_DURATION_SEC, totalDuration).toFixed(3));
  const ctaPillStart = Number(Math.max(0, totalDuration - ctaPillLength).toFixed(3));

  const track0: ShotstackTrack = {
    clips: [buildCtaPillClip(input.productName, input.vanityCoupon, input.locale, ctaPillStart, ctaPillLength)],
  };
  const track1: ShotstackTrack = { clips: buildCaptionClips(input.captionCues, ctaPillStart) };
  const track2: ShotstackTrack = {
    clips:
      pipUrl && midDuration > 0
        ? [
            {
              asset: { type: 'video', src: pipUrl, volume: 1 },
              start: hookDuration,
              length: midDuration,
              fit: 'cover',
              scale: 0.34,
              offset: { x: 0.28, y: -0.24 },
            },
          ]
        : [],
  };

  const spineClips: ShotstackClip[] = [
    { asset: { type: 'video', src: hookUrl, volume: 1 }, start: 0, length: hookDuration, fit: 'cover' },
  ];
  if (midDuration > 0) {
    spineClips.push({
      asset: { type: 'video', src: midDemoUrl, volume: 0 },
      start: hookDuration,
      length: midDuration,
      fit: 'cover',
      effect: 'zoomIn',
    });
  }
  spineClips.push({
    asset: { type: 'video', src: ctaUrl, volume: 1 },
    start: ctaStart,
    length: ctaDuration,
    fit: 'cover',
  });

  const tracks: ShotstackTrack[] = [track0, track1, track2, { clips: spineClips }];
  if (voiceoverUrl) {
    tracks.push({
      clips: [{ asset: { type: 'audio', src: voiceoverUrl, volume: 1 }, start: 0, length: totalDuration }],
    });
  }

  return {
    timeline: {
      background: '#090A10',
      ...(bgmUrl
        ? {
            soundtrack: {
              src: bgmUrl,
              effect: 'fadeInFadeOut',
              volume: clampNumber(input.bgmVolume ?? 0.14, 0, 1),
            },
          }
        : {}),
      tracks,
    },
    output: { format: 'mp4', size: { width: 1080, height: 1920 }, fps: 30 },
  };
}
