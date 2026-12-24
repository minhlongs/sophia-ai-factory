/**
 * SaaS Script Prompt Builder
 *
 * Generates conversion-optimized system and user prompts for SaaS AI video scripts.
 * Layer: tree (domain reusable prompt synthesis)
 * @module tree/video/prompts/saas-script-prompt-builder
 */

import type { VideoBlueprint } from '@/seed/config/video-blueprints/blueprint-types';
import type { ToneRules } from '@/seed/types/persona-profile';
import {
  buildShortVideoRetentionDirectives,
  formatShortVideoPlatformLabel,
  type ShortVideoPlatform,
} from './short-video-retention-directives';

export interface ScriptPromptPair {
  systemPrompt: string;
  userPrompt: string;
}

export interface SaasScriptPersonaInput {
  displayName?: string;
  contrarianThesis?: string;
  toneRules?: ToneRules;
  anchorStackNames?: string[];
}

export interface SaasScriptPromptInput {
  productName: string;
  targetAudience?: string;
  coreBenefit?: string;
  competitorName?: string;
  trialOffer?: string;
  vanityCoupon?: string | null;
  blueprint: VideoBlueprint;
  locale?: 'en' | 'vi';
  platform?: ShortVideoPlatform;
  persona?: SaasScriptPersonaInput;
  hybridFormat?: boolean;
}

function buildPersonaDirectives(persona?: SaasScriptPersonaInput): string[] {
  if (!persona) return [];
  const lines: string[] = [];
  if (persona.displayName?.trim()) {
    lines.push(`- Creator Persona: ${persona.displayName.trim()}.`);
  }
  if (persona.contrarianThesis?.trim()) {
    lines.push(`- Contrarian Thesis (anchor the hook & angle around this): "${persona.contrarianThesis.trim()}".`);
  }
  if (persona.anchorStackNames && persona.anchorStackNames.length > 0) {
    lines.push(`- Anchor SaaS Stack: ${persona.anchorStackNames.join(', ')}.`);
  }
  const rules = persona.toneRules;
  if (rules?.voiceStyle?.trim()) {
    lines.push(`- Voice Style: ${rules.voiceStyle.trim()}.`);
  }
  if (rules?.pacingWpm) {
    lines.push(`- Target Pacing: ${rules.pacingWpm} words per minute.`);
  }
  if (rules?.catchphrases && rules.catchphrases.length > 0) {
    lines.push(`- Signature Catchphrases (weave naturally): ${rules.catchphrases.join(' | ')}.`);
  }
  if (rules?.forbiddenPhrases && rules.forbiddenPhrases.length > 0) {
    lines.push(`- Forbidden Phrases (NEVER use): ${rules.forbiddenPhrases.join(', ')}.`);
  }
  return lines;
}

export function buildSaasScriptPrompt(input: SaasScriptPromptInput): ScriptPromptPair {
  const {
    productName,
    targetAudience = 'solopreneurs and growth teams',
    coreBenefit = 'automate manual repetitive workflows',
    competitorName = 'legacy software',
    trialOffer = '14-day free trial with 50 bonus credits',
    vanityCoupon,
    blueprint,
    locale = 'en',
    platform,
    persona,
    hybridFormat = false,
  } = input;

  const couponText = vanityCoupon ? `using code "${vanityCoupon}"` : '';
  const retentionDirectives = buildShortVideoRetentionDirectives({ platform });
  const personaDirectives = buildPersonaDirectives(persona);

  const hybridSystemDirectives = hybridFormat
    ? [
        'HYBRID 20/80 SAAS UI VIDEO ARCHITECTURE (60s 9:16 VERTICAL):',
        '- 0-3.5s (A-Roll Hook, full-screen avatar, NO greetings): Deliver an immediate contrarian or high-stakes pattern interrupt.',
        '- 3.5-48s (B-Roll SaaS UI Proof-of-Work with PiP avatar): Structure concrete visual proof beats with cuts every 2.5-3.5s demonstrating real workflow clicks and outputs.',
        '- 48-60s (Before/After Payoff + KOL Toolkit Hub CTA): Quantify the before/after transformation and direct viewers to the KOL Toolkit Hub link.',
      ]
    : [];

  const systemPrompt = [
    'You are a world-class Direct Response Copywriter and Video Scriptwriter specializing in Global B2B/SaaS software.',
    'Your goal is generating viral, high-converting video scripts for YouTube Shorts, TikTok, and Instagram Reels.',
    'CRITICAL GUIDELINES:',
    '- Hook (0-3s): Visceral, direct pain point or bold polarizing statement. No "Hey guys" or generic intros.',
    '- Agitation: Quantifiable wasted hours, spreadsheet chaos, or latency lag.',
    '- Solution: 3-step automated flow, 300ms cut rhythm, zero fluff.',
    '- Proof: Contrast Before vs After metrics (e.g., 8 hours to 45 seconds).',
    `- CTA: Direct friction removal pointing to link in pinned comment / bio ${couponText}.`,
    `- Output language: ${locale === 'vi' ? 'Vietnamese' : 'English'}.`,
    '- Maximum narration length: 130-150 words total (timed strictly for a 60-second video).',
    ...hybridSystemDirectives,
    ...(personaDirectives.length > 0 ? ['PERSONA VOICE & THESIS DIRECTIVES:', ...personaDirectives] : []),
    'SHORT-VIDEO RETENTION & PACING DIRECTIVES:',
    ...retentionDirectives,
  ].join('\n');

  const sceneDirectives = blueprint.scenes
    .map(
      (s) =>
        `- Scene ${s.sceneIndex + 1} (${s.name}, ${s.startSec}s-${s.endSec}s): ${s.pacingDesc}. Overlay text recommendation: "${s.overlayText || ''}".`,
    )
    .join('\n');

  const hybridUserDirectives = hybridFormat
    ? [
        'Format: Hybrid 20/80 9:16 SaaS UI Proof Video (0-3.5s A-Roll Hook -> 3.5-48s SaaS UI Proof Cuts every 2.5-3.5s with PiP Avatar -> 48-60s Before/After Payoff & KOL Toolkit Hub CTA).',
        persona?.contrarianThesis?.trim()
          ? `Contrarian Thesis to prove on screen: ${persona.contrarianThesis.trim()}.`
          : '',
      ].filter(Boolean)
    : [];

  const userPrompt = [
    `Create a high-converting 60-second video script for "${productName}".`,
    `Niche: SaaS Global (Target: ${targetAudience}).`,
    platform ? `Target Platform: ${formatShortVideoPlatformLabel(platform)}.` : '',
    `Blueprint: ${blueprint.name} (${blueprint.hookArchetype}).`,
    `Core Benefit: ${coreBenefit}.`,
    blueprint.id === 'saas_tool_battle_vs' ? `Primary Competitor: ${competitorName}.` : '',
    `Offer Details: ${trialOffer}.`,
    vanityCoupon ? `Promo Code: ${vanityCoupon}.` : '',
    ...hybridUserDirectives,
    '',
    'SCENE STRUCTURE REQUIRED BY BLUEPRINT:',
    sceneDirectives,
    '',
    'Return your response in clean JSON format with keys:',
    '- hookLine: The exact opening 0-3s spoken words.',
    '- scriptNarration: Full narration text divided scene by scene.',
    '- pinnedCommentText: The high-converting pinned comment with call-to-action.',
    '- estimatedDurationSec: Number of seconds (must be 60).',
  ]
    .filter(Boolean)
    .join('\n');

  return { systemPrompt, userPrompt };
}
