/**
 * SFX Cue Generator.
 * Computes exact timestamps for whooshes, cha-chings, glitches, and alert chimes.
 */

import type { SFXCue, SFXType } from './audio-types';

export interface SFXPlacementInput {
  totalDurationSeconds: number;
  scriptText: string;
  cutTimestamps: number[];
  hasAffiliateCallout?: boolean;
  hasComplianceDisclaimer?: boolean;
}

const SFX_TRIGGER_KEYWORDS: Record<string, SFXType> = {
  // Money / Affiliate / Profit
  money: 'cha_ching',
  commission: 'cha_ching',
  dollar: 'cha_ching',
  revenue: 'cha_ching',
  payout: 'cha_ching',
  free: 'notification_ding',
  bonus: 'notification_ding',
  airdrop: 'notification_ding',
  secret: 'notification_ding',

  // Tech / Disruption / Bug
  hack: 'glitch_hit',
  mistake: 'glitch_hit',
  problem: 'glitch_hit',
  broken: 'glitch_hit',

  // Compliance
  disclaimer: 'compliance_beep',
  risk: 'compliance_beep',
  warning: 'compliance_beep',
};

function hasClashingCue(cues: SFXCue[], timestampSec: number, minGapSec: number): boolean {
  return cues.some((c) => Math.abs(c.timestampSeconds - timestampSec) < minGapSec);
}

function appendKeywordCues(
  cues: SFXCue[],
  scriptText: string,
  totalDurationSeconds: number,
  nextId: () => string,
): void {
  const words = scriptText.toLowerCase().split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const cleanWord = words[i].replace(/[^a-z0-9]/g, '');
    const triggerSfx = SFX_TRIGGER_KEYWORDS[cleanWord];
    if (!triggerSfx) continue;

    const approxTime = Number(((i / Math.max(1, words.length)) * totalDurationSeconds).toFixed(2));
    if (approxTime >= totalDurationSeconds - 0.5 || hasClashingCue(cues, approxTime, 0.4)) continue;

    cues.push({
      id: nextId(),
      type: triggerSfx,
      timestampSeconds: approxTime,
      volume: triggerSfx === 'cha_ching' ? 0.9 : 0.75,
      reason: `Keyword trigger: "${cleanWord}"`,
    });
  }
}

export function generateSFXCues(input: SFXPlacementInput): SFXCue[] {
  const {
    totalDurationSeconds,
    scriptText,
    cutTimestamps,
    hasAffiliateCallout = true,
    hasComplianceDisclaimer: _hasComplianceDisclaimer = true,
  } = input;

  const cues: SFXCue[] = [];
  let sfxCounter = 0;
  const nextId = () => `sfx-${++sfxCounter}`;

  cues.push({
    id: nextId(),
    type: 'whoosh_fast',
    timestampSeconds: 0.1,
    volume: 0.85,
    reason: 'Intro visual hook burst',
  });

  for (const cutTime of cutTimestamps) {
    if (cutTime > 0.8 && cutTime < totalDurationSeconds - 1.5) {
      cues.push({
        id: nextId(),
        type: 'whoosh_deep',
        timestampSeconds: Number(cutTime.toFixed(2)),
        volume: 0.7,
        reason: 'Scene transition whoosh',
      });
    }
  }

  appendKeywordCues(cues, scriptText, totalDurationSeconds, nextId);

  if (hasAffiliateCallout && totalDurationSeconds > 3.0) {
    const ctaTime = Number((totalDurationSeconds - 2.0).toFixed(2));
    if (!hasClashingCue(cues, ctaTime, 0.5)) {
      cues.push({
        id: nextId(),
        type: 'notification_ding',
        timestampSeconds: ctaTime,
        volume: 0.8,
        reason: 'Outro affiliate CTA highlight',
      });
    }
  }

  return cues.sort((a, b) => a.timestampSeconds - b.timestampSeconds);
}
