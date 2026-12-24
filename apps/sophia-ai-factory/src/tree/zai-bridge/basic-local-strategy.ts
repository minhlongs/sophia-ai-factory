/**
 * Apache-2.0 BasicLocalStrategy — standalone BYOC 9:16 storyboard compiler.
 *
 * Works completely offline with zero ZAi credentials or proprietary formulas,
 * generating a complete 1-hook 1080x1920 (20–24s) Split-Screen 60/40 storyboard
 * ready for user-supplied `FAL_KEY` rendering.
 *
 * Layer: tree/zai-bridge
 * @module tree/zai-bridge/basic-local-strategy
 */

import type {
  IZAiIntelligenceProvider,
  ZAiCapabilities,
  ZAiCompiledPack,
  ZAiCompileRequest,
  ZAiStoryboardSegment,
} from './zai-intelligence-types';

const MIN_DURATION_SEC = 20;
const MAX_DURATION_SEC = 24;
const DEFAULT_DURATION_SEC = 22;
const HOOK_END_SEC = 3;
const CTA_DURATION_SEC = 5;

function clampDuration(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_DURATION_SEC;
  }
  return Math.min(MAX_DURATION_SEC, Math.max(MIN_DURATION_SEC, Math.round(raw)));
}

function sanitizeText(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export class BasicLocalStrategy implements IZAiIntelligenceProvider {
  readonly capabilities: ZAiCapabilities = {
    mode: 'basic_local_oss',
    maxHooks: 1,
    hasEvRadar: false,
  };

  async compileStoryboard(input: ZAiCompileRequest): Promise<ZAiCompiledPack> {
    const locale = input.locale === 'vi' ? 'vi' : 'en';
    const totalDurationSec = clampDuration(input.durationSeconds);
    const demoEndSec = totalDurationSec - CTA_DURATION_SEC;

    const productName = sanitizeText(input.productName, 'BYOC Product');
    const productSummary = sanitizeText(
      input.productSummary,
      locale === 'vi'
        ? 'Trải nghiệm quy trình sản phẩm trực tiếp trên màn hình.'
        : 'Live product walkthrough on screen.',
    );
    const audience = sanitizeText(
      input.targetAudience,
      locale === 'vi' ? 'người xem' : 'creators',
    );
    const ctaLabel = sanitizeText(
      input.ctaLabel,
      locale === 'vi' ? 'Xem liên kết trong mô tả' : 'Check the link in bio',
    );

    const primaryHook =
      locale === 'vi'
        ? `${productName}: giải pháp nhanh gọn dành cho ${audience}.`
        : `${productName}: a straightforward workflow built for ${audience}.`;

    const segments: readonly ZAiStoryboardSegment[] = [
      {
        id: 'hook',
        startSec: 0,
        endSec: HOOK_END_SEC,
        visualRole: 'hook_avatar',
        narration: primaryHook,
        onScreenText: productName,
      },
      {
        id: 'demo',
        startSec: HOOK_END_SEC,
        endSec: demoEndSec,
        visualRole: 'live_ui_demo',
        narration: productSummary,
        onScreenText:
          locale === 'vi' ? `Demo trực tiếp: ${productName}` : `Live demo: ${productName}`,
      },
      {
        id: 'cta',
        startSec: demoEndSec,
        endSec: totalDurationSec,
        visualRole: 'cta_overlay',
        narration: ctaLabel,
        onScreenText: ctaLabel,
      },
    ];

    return {
      providerMode: 'basic_local_oss',
      aspectRatio: '9:16',
      resolution: '1080x1920',
      layout: 'split_screen_60_40',
      totalDurationSec,
      hookCount: 1,
      hooks: [primaryHook],
      segments,
      evScoreBand: 'UNSCORED_LOCAL_OSS',
      fallbackUsed: false,
    };
  }
}
