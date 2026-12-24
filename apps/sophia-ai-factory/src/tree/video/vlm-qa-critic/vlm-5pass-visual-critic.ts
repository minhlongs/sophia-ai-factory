/**
 * @module tree/video/vlm-qa-critic/vlm-5pass-visual-critic
 * 5-Pass Independent Post-Render VLM Visual QA Critic.
 *
 * Runs 5 strictly isolated single-responsibility passes concurrently via Promise.all
 * (BYOK OpenRouter / Gemini Flash adapter with SSRF + redirect guards, or deterministic
 * offline telemetry mode) and outputs targeted scene-only reroll IDs.
 *
 * Security invariant: deterministic FTC 16 CFR Part 465 and explicit ad-disclosure
 * hard blockers ALWAYS run as a mandatory gate on `ad_and_ftc465_compliance` even in
 * BYOK VLM mode so prompt injection cannot override regulatory compliance blocks.
 */

import { evaluateFtcPart465AvatarScript } from '@/seed/config/compliance-lexical-rules';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { buildIsolatedPassPrompt, VLM_FIVE_PASS_PROMPT_PACK } from './vlm-5pass-prompt-pack';
import {
  VLM_CRITIC_PASS_ORDER,
  type FivePassVlmCriticInput,
  type FivePassVlmCriticReport,
  type VlmByokConfig,
  type VlmCriticMode,
  type VlmCriticPassId,
  type VlmPassFinding,
  type VlmPassResult,
  type VlmSceneFrameInput,
} from './vlm-5pass-critic-types';

const DEFAULT_PASS_THRESHOLD = 80;
const DEFAULT_OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_TIMEOUT_MS = 25_000;

const ALLOWED_BYOK_HOSTS: Readonly<Record<VlmByokConfig['provider'], string>> = {
  openrouter: 'openrouter.ai',
  gemini: 'generativelanguage.googleapis.com',
};

interface RawVlmPassJson {
  score?: unknown;
  hardBlockers?: unknown;
  warnings?: unknown;
  failedSceneIds?: unknown;
}

interface DeterministicPassAccumulator {
  score: number;
  hardBlockers: VlmPassFinding[];
  warnings: VlmPassFinding[];
  failedSceneSet: Set<string>;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function validateMediaUrls(input: FivePassVlmCriticInput): void {
  if (input.videoUrl) {
    assertSafePublicHttpsUrl(input.videoUrl);
  }
  for (const scene of input.scenes) {
    for (const frameUrl of scene.frameUrls) {
      assertSafePublicHttpsUrl(frameUrl);
    }
  }
}

function resolveAllowlistedByokEndpoint(config: VlmByokConfig): string {
  const expectedHost = ALLOWED_BYOK_HOSTS[config.provider];
  const candidateUrl =
    config.endpointUrl ??
    (config.provider === 'openrouter'
      ? DEFAULT_OPENROUTER_ENDPOINT
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          config.model ?? DEFAULT_GEMINI_MODEL,
        )}:generateContent`);

  const parsed = assertSafePublicHttpsUrl(candidateUrl);
  if (parsed.hostname.toLowerCase() !== expectedHost) {
    throw new Error(
      `VLM_ENDPOINT_NOT_ALLOWLISTED: provider "${config.provider}" requires host "${expectedHost}", got "${parsed.hostname}"`,
    );
  }
  return parsed.toString();
}

function readNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function normalizeSingleFinding(
  item: unknown,
  severity: 'hard_blocker' | 'warning',
): VlmPassFinding | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const timestampMs =
    typeof record.timestampMs === 'number' && Number.isFinite(record.timestampMs)
      ? record.timestampMs
      : undefined;
  return {
    sceneId: readNonEmptyString(record.sceneId, 'global'),
    severity,
    code: readNonEmptyString(record.code, 'VLM_DEFECT'),
    message: readNonEmptyString(record.message, 'Visual QA defect detected'),
    timestampMs,
  };
}

function normalizeFindings(
  raw: unknown,
  severity: 'hard_blocker' | 'warning',
): VlmPassFinding[] {
  if (!Array.isArray(raw)) return [];
  const findings: VlmPassFinding[] = [];
  for (const item of raw) {
    const normalized = normalizeSingleFinding(item, severity);
    if (normalized) findings.push(normalized);
  }
  return findings;
}

function parseVlmJsonPayload(rawText: string): RawVlmPassJson {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed: unknown = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('VLM_INVALID_JSON_OBJECT');
  }
  return parsed as RawVlmPassJson;
}

function evalLipsyncScene(scene: VlmSceneFrameInput, acc: DeterministicPassAccumulator): void {
  const drift = scene.audioLipSyncDeltaMs ?? 0;
  if (drift > 80) {
    acc.score -= 35;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'LIPSYNC_TAIL_DRIFT_EXCEEDED',
      message: `Audio-to-mouth drift ${drift}ms exceeds 80ms ceiling.`,
      timestampMs: scene.endMs,
    });
  } else if (drift > 55) {
    acc.score -= 10;
    acc.warnings.push({
      sceneId: scene.sceneId,
      severity: 'warning',
      code: 'LIPSYNC_NEAR_CEILING',
      message: `Audio-to-mouth drift ${drift}ms is close to 80ms ceiling.`,
      timestampMs: scene.endMs,
    });
  }
}

function evalAnatomyScene(scene: VlmSceneFrameInput, acc: DeterministicPassAccumulator): void {
  const anomaly = scene.handAnomalyScore ?? 0;
  if (anomaly >= 0.35) {
    acc.score -= 40;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'HAND_OR_FACE_ANATOMY_ARTIFACT',
      message: `Anatomy anomaly score ${anomaly.toFixed(2)} exceeded hard threshold (0.35).`,
      timestampMs: scene.startMs,
    });
  } else if (anomaly >= 0.2) {
    acc.score -= 12;
    acc.warnings.push({
      sceneId: scene.sceneId,
      severity: 'warning',
      code: 'MINOR_ANATOMY_JITTER',
      message: `Minor anatomy jitter detected (${anomaly.toFixed(2)}).`,
      timestampMs: scene.startMs,
    });
  }
}

function evalUiLegibilityScene(
  scene: VlmSceneFrameInput,
  passThreshold: number,
  acc: DeterministicPassAccumulator,
): void {
  const legibility = scene.uiTextLegibilityScore ?? 96;
  if (legibility < 65) {
    acc.score -= 40;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'WARPED_SAAS_UI_OR_LOGO_TEXT',
      message: `UI/logo legibility score ${legibility} is below minimum readable floor (65).`,
      timestampMs: scene.startMs,
    });
  } else if (legibility < passThreshold) {
    acc.score -= 22;
    acc.failedSceneSet.add(scene.sceneId);
    acc.warnings.push({
      sceneId: scene.sceneId,
      severity: 'warning',
      code: 'LOW_SAAS_UI_LEGIBILITY',
      message: `UI/logo legibility score ${legibility} is below pass threshold (${passThreshold}).`,
      timestampMs: scene.startMs,
    });
  }
}

function evalCaptionSafeZoneScene(scene: VlmSceneFrameInput, acc: DeterministicPassAccumulator): void {
  const bottomPct = scene.captionBottomMarginPct ?? 24;
  const rightPct = scene.captionRightMarginPct ?? 16;
  if (bottomPct < 15) {
    acc.score -= 35;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'CAPTION_BOTTOM_HUD_COLLISION',
      message: `Caption bottom margin ${bottomPct}% collides with 15% TikTok/Reels HUD floor.`,
      timestampMs: scene.startMs,
    });
  } else if (bottomPct < 22) {
    acc.score -= 10;
    acc.warnings.push({
      sceneId: scene.sceneId,
      severity: 'warning',
      code: 'CAPTION_BOTTOM_SAFE_ZONE_TIGHT',
      message: `Caption bottom margin ${bottomPct}% enters 15%-22% TikTok/Reels caution band.`,
      timestampMs: scene.startMs,
    });
  }
  if (rightPct < 12) {
    acc.score -= 30;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'CAPTION_RIGHT_ACTION_BUTTON_COLLISION',
      message: `Caption right margin ${rightPct}% overlaps right-side action buttons (< 12%).`,
      timestampMs: scene.startMs,
    });
  }
}

function evalComplianceScene(
  scene: VlmSceneFrameInput,
  input: FivePassVlmCriticInput,
  acc: DeterministicPassAccumulator,
): void {
  const mode = scene.presenterMode ?? input.presenterMode ?? 'ai_avatar';
  if (scene.scriptExcerpt) {
    const evalResult = evaluateFtcPart465AvatarScript({
      scriptText: scene.scriptExcerpt,
      presenterMode: mode,
    });
    if (!evalResult.isAllowed) {
      acc.score -= 50;
      acc.failedSceneSet.add(scene.sceneId);
      acc.hardBlockers.push({
        sceneId: scene.sceneId,
        severity: 'hard_blocker',
        code: 'FTC_PART_465_SYNTHETIC_TESTIMONIAL',
        message: evalResult.blockingReason ?? 'Fabricated 1st-person AI testimonial blocked.',
        timestampMs: scene.startMs,
      });
    }
  }
  if (scene.hasAdDisclosure === false) {
    acc.score -= 30;
    acc.failedSceneSet.add(scene.sceneId);
    acc.hardBlockers.push({
      sceneId: scene.sceneId,
      severity: 'hard_blocker',
      code: 'MISSING_AD_DISCLOSURE',
      message: 'Commercial affiliate scene is missing required ad/material-connection disclosure.',
      timestampMs: scene.startMs,
    });
  }
}

function evalFullScriptCompliance(
  input: FivePassVlmCriticInput,
  acc: DeterministicPassAccumulator,
): void {
  if (!input.fullScriptText) return;
  const fullEval = evaluateFtcPart465AvatarScript({
    scriptText: input.fullScriptText,
    presenterMode: input.presenterMode ?? 'ai_avatar',
  });
  if (fullEval.isAllowed) return;
  const alreadyFlagged = acc.hardBlockers.some((b) => b.code === 'FTC_PART_465_SYNTHETIC_TESTIMONIAL');
  if (alreadyFlagged) return;

  acc.score -= 50;
  const fallbackSceneId = input.scenes[0]?.sceneId ?? 'global';
  if (input.scenes[0]?.sceneId) acc.failedSceneSet.add(input.scenes[0].sceneId);
  acc.hardBlockers.push({
    sceneId: fallbackSceneId,
    severity: 'hard_blocker',
    code: 'FTC_PART_465_SYNTHETIC_TESTIMONIAL',
    message: fullEval.blockingReason ?? 'Fabricated 1st-person AI testimonial blocked in full script.',
  });
}

function evaluateDeterministicPass(
  passId: VlmCriticPassId,
  input: FivePassVlmCriticInput,
  passThreshold: number,
): VlmPassResult {
  const startedAt = Date.now();
  const acc: DeterministicPassAccumulator = {
    score: 100,
    hardBlockers: [],
    warnings: [],
    failedSceneSet: new Set<string>(),
  };

  for (const scene of input.scenes) {
    if (passId === 'lipsync_and_tail_drift') evalLipsyncScene(scene, acc);
    else if (passId === 'hand_and_face_anatomy') evalAnatomyScene(scene, acc);
    else if (passId === 'saas_ui_and_logo_legibility') evalUiLegibilityScene(scene, passThreshold, acc);
    else if (passId === 'caption_safe_zone_clearance') evalCaptionSafeZoneScene(scene, acc);
    else evalComplianceScene(scene, input, acc);
  }

  if (passId === 'ad_and_ftc465_compliance') {
    evalFullScriptCompliance(input, acc);
  }

  const finalScore = clampScore(acc.score);
  return {
    passId,
    score: finalScore,
    passed: finalScore >= passThreshold && acc.hardBlockers.length === 0,
    hardBlockers: acc.hardBlockers,
    warnings: acc.warnings,
    failedSceneIds: Array.from(acc.failedSceneSet),
    latencyMs: Math.max(0, Date.now() - startedAt),
    estimatedCostUsd: 0,
    providerUsed: 'deterministic_telemetry',
  };
}

function sendByokVlmRequest(
  endpointUrl: string,
  byokConfig: VlmByokConfig,
  systemPrompt: string,
  userPrompt: string,
  frameUrls: readonly string[],
  signal: AbortSignal,
  fetchFn: typeof fetchRejectRedirects,
): Promise<Response> {
  if (byokConfig.provider === 'openrouter') {
    const contentParts: Array<Record<string, unknown>> = [
      { type: 'text', text: userPrompt },
      ...frameUrls.map((url) => ({ type: 'image_url', image_url: { url } })),
    ];
    return fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${byokConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: byokConfig.model ?? DEFAULT_OPENROUTER_MODEL,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: contentParts },
        ],
      }),
      signal,
    });
  }

  return fetchFn(endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': byokConfig.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      contents: [
        {
          role: 'user',
          parts: [
            { text: userPrompt },
            ...frameUrls.map((url) => ({ text: `Frame URL: ${url}` })),
          ],
        },
      ],
    }),
    signal,
  });
}

function extractByokResponseText(
  provider: VlmByokConfig['provider'],
  rawBody: Record<string, unknown>,
): string {
  if (provider === 'openrouter') {
    const choices = rawBody.choices as Array<{ message?: { content?: string } }> | undefined;
    return choices?.[0]?.message?.content ?? '';
  }
  const candidates = rawBody.candidates as
    | Array<{ content?: { parts?: Array<{ text?: string }> } }>
    | undefined;
  return candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

function collectFailedSceneIds(
  rawFailedIds: unknown,
  hardBlockers: readonly VlmPassFinding[],
): string[] {
  const failedSet = new Set<string>();
  if (Array.isArray(rawFailedIds)) {
    for (const id of rawFailedIds) {
      if (typeof id === 'string' && id.trim()) failedSet.add(id.trim());
    }
  }
  for (const blocker of hardBlockers) {
    if (blocker.sceneId !== 'global') failedSet.add(blocker.sceneId);
  }
  return Array.from(failedSet);
}

function mergeMandatoryComplianceGate(
  byokResult: VlmPassResult,
  deterministicCompliance: VlmPassResult,
  passThreshold: number,
): VlmPassResult {
  if (deterministicCompliance.hardBlockers.length === 0) return byokResult;

  const mergedBlockers = [...byokResult.hardBlockers];
  for (const detBlocker of deterministicCompliance.hardBlockers) {
    const exists = mergedBlockers.some(
      (b) => b.sceneId === detBlocker.sceneId && b.code === detBlocker.code,
    );
    if (!exists) mergedBlockers.push(detBlocker);
  }

  const mergedFailedScenes = Array.from(
    new Set([...byokResult.failedSceneIds, ...deterministicCompliance.failedSceneIds]),
  );
  const mergedScore = Math.min(byokResult.score, deterministicCompliance.score);

  return {
    ...byokResult,
    score: mergedScore,
    passed: mergedScore >= passThreshold && mergedBlockers.length === 0,
    hardBlockers: mergedBlockers,
    failedSceneIds: mergedFailedScenes,
  };
}

async function executeByokVlmPass(
  passId: VlmCriticPassId,
  input: FivePassVlmCriticInput,
  byokConfig: VlmByokConfig,
  passThreshold: number,
  fetchFn: typeof fetchRejectRedirects,
): Promise<VlmPassResult> {
  const startedAt = Date.now();
  const endpointUrl = resolveAllowlistedByokEndpoint(byokConfig);
  const builtPrompt = buildIsolatedPassPrompt(passId, input);
  const frameUrls = input.scenes.flatMap((s) => s.frameUrls).slice(0, 12);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), byokConfig.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await sendByokVlmRequest(
      endpointUrl,
      byokConfig,
      builtPrompt.systemPrompt,
      builtPrompt.userPrompt,
      frameUrls,
      controller.signal,
      fetchFn,
    );
    if (!response.ok) {
      throw new Error(`VLM_PROVIDER_HTTP_${response.status}`);
    }

    const rawBody = (await response.json()) as Record<string, unknown>;
    const parsed = parseVlmJsonPayload(extractByokResponseText(byokConfig.provider, rawBody));
    const score = clampScore(typeof parsed.score === 'number' ? parsed.score : 0);
    const hardBlockers = normalizeFindings(parsed.hardBlockers, 'hard_blocker');
    const warnings = normalizeFindings(parsed.warnings, 'warning');
    const failedSceneIds = collectFailedSceneIds(parsed.failedSceneIds, hardBlockers);

    const baseResult: VlmPassResult = {
      passId,
      score,
      passed: score >= passThreshold && hardBlockers.length === 0,
      hardBlockers,
      warnings,
      failedSceneIds,
      latencyMs: Math.max(0, Date.now() - startedAt),
      estimatedCostUsd: VLM_FIVE_PASS_PROMPT_PACK[passId].estimatedPassCostUsd,
      providerUsed: byokConfig.provider === 'openrouter' ? 'byok_openrouter' : 'byok_gemini',
    };

    if (passId === 'ad_and_ftc465_compliance') {
      const deterministicGate = evaluateDeterministicPass(passId, input, passThreshold);
      return mergeMandatoryComplianceGate(baseResult, deterministicGate, passThreshold);
    }
    return baseResult;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Executes all 5 independent post-render visual QA passes concurrently via Promise.all
 * while keeping each pass prompt 100% isolated.
 */
export async function runFivePassPostRenderVlmCritic(
  input: FivePassVlmCriticInput,
): Promise<FivePassVlmCriticReport> {
  validateMediaUrls(input);

  const passThreshold = input.passThreshold ?? DEFAULT_PASS_THRESHOLD;
  const fetchFn = input.fetchImpl ?? fetchRejectRedirects;
  const byokConfig = input.byokConfig;

  const mode: VlmCriticMode = byokConfig
    ? byokConfig.provider === 'openrouter'
      ? 'byok_openrouter'
      : 'byok_gemini'
    : 'deterministic_telemetry';

  const passResults = await Promise.all(
    VLM_CRITIC_PASS_ORDER.map((passId) =>
      byokConfig
        ? executeByokVlmPass(passId, input, byokConfig, passThreshold, fetchFn)
        : Promise.resolve(evaluateDeterministicPass(passId, input, passThreshold)),
    ),
  );

  const passes = {} as Record<VlmCriticPassId, VlmPassResult>;
  const rerollSceneSet = new Set<string>();
  let totalScore = 0;
  let hardBlockerCount = 0;
  let estimatedInspectionCostUsd = 0;

  for (const result of passResults) {
    passes[result.passId] = result;
    totalScore += result.score;
    hardBlockerCount += result.hardBlockers.length;
    estimatedInspectionCostUsd += result.estimatedCostUsd;
    for (const sceneId of result.failedSceneIds) {
      rerollSceneSet.add(sceneId);
    }
  }

  const allPassesPassed = passResults.every((r) => r.passed) && hardBlockerCount === 0;
  const sceneIdsInOrder = input.scenes.map((s) => s.sceneId);
  const targetedRerollSceneIds = sceneIdsInOrder.filter((id) => rerollSceneSet.has(id));
  for (const extraId of rerollSceneSet) {
    if (!targetedRerollSceneIds.includes(extraId)) {
      targetedRerollSceneIds.push(extraId);
    }
  }
  const healthySceneIds = sceneIdsInOrder.filter((id) => !rerollSceneSet.has(id));

  return {
    passed: allPassesPassed,
    overallScore: clampScore(totalScore / VLM_CRITIC_PASS_ORDER.length),
    passThreshold,
    passes,
    hardBlockerCount,
    targetedRerollSceneIds,
    healthySceneIds,
    estimatedInspectionCostUsd: Number(estimatedInspectionCostUsd.toFixed(4)),
    mode,
    isolatedPromptCount: 5,
  };
}
