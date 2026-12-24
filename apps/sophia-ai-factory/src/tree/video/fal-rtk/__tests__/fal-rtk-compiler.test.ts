/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import {
  classifyFalModelModality,
  compressPromptForFalModality,
  compressTtsTextRtk,
  buildRtkLlmRequestBudget,
  snapVeoDurationRtk,
  snapKlingDurationRtk,
  snapSeedanceDurationRtk,
  optimizeFalVideoBillingParams,
  compileFalRtkQueuePayload,
  computeFalRtkHash,
  isAllowedRtkCachedFalMediaUrl,
  FalRtkDedupCache,
  RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
  RTK_TALKING_HEAD_DEFAULT_DIRECTIVE,
  RTK_TALKING_HEAD_MAX_WORDS,
  RTK_VISUAL_MAX_WORDS,
} from '../index';
import {
  extractHybridARollScript,
  extractRtkHookOnlyARollScript,
  RTK_HOOK_ONLY_AROLL_MAX_WORDS,
} from '@/tree/video/render/hybrid-aroll-extractor';
import { RTK_UGC_LLM_BUDGET } from '@/tree/video/ugc-authenticity/llm-ugc-prompt-builder';
import { buildCnCinemaFalPayload, CN_CINEMA_MODELS } from '@/tree/video/cn-cinema-director/cn-cinema-payload-builder';
import { formatVeo31NativeDialoguePrompt } from '@/tree/video/commercial-spine/veo31-native-dialogue-client';

function createMockD1TenantSettings(): {
  db: D1Database;
  store: Map<string, string>;
  queries: string[];
} {
  const store = new Map<string, string>();
  const queries: string[] = [];

  const db = {
    prepare(sql: string) {
      queries.push(sql);
      return {
        bind(...args: unknown[]) {
          return {
            async first<T>() {
              if (sql.includes('SELECT value FROM tenant_settings')) {
                const key = `${String(args[0])}::${String(args[1])}`;
                const val = store.get(key);
                return (val !== undefined ? { value: val } : null) as T | null;
              }
              return null;
            },
            async run() {
              if (sql.includes('INSERT INTO tenant_settings')) {
                const key = `${String(args[1])}::${String(args[2])}`;
                store.set(key, String(args[3]));
              } else if (sql.includes('DELETE FROM tenant_settings')) {
                const key = `${String(args[0])}::${String(args[1])}`;
                store.delete(key);
              }
              return { success: true, meta: { changes: 1 } };
            },
          };
        },
      };
    },
  } as unknown as D1Database;

  return { db, store, queries };
}

describe('Sophia FAL-RTK 5-Modality Prompt, Duration & Dedup Cost/ROI Compiler', () => {
  it('classifies fal.ai and openrouter model slugs into all 7 deterministic modalities', () => {
    expect(classifyFalModelModality('fal-ai/kling-video/ai-avatar/v2/standard')).toBe('talking_head');
    expect(classifyFalModelModality('fal-ai/bytedance/omnihuman/v1.5')).toBe('talking_head');
    expect(classifyFalModelModality('fal-ai/veo3.1/fast/image-to-video')).toBe('cinema_video');
    expect(classifyFalModelModality('fal-ai/minimax/hailuo-02/pro/image-to-video')).toBe('cinema_video');
    expect(classifyFalModelModality('fal-ai/flux/schnell')).toBe('image_portrait');
    expect(classifyFalModelModality('fal-ai/elevenlabs/tts/multilingual-v2')).toBe('tts_audio');
    expect(classifyFalModelModality('fal-ai/minimax/speech-02-hd')).toBe('tts_audio');
    expect(classifyFalModelModality('fal-ai/mmaudio-v2')).toBe('foley_audio');
    expect(classifyFalModelModality('openrouter/router/claude-sonnet')).toBe('llm_text');
    expect(classifyFalModelModality('fal-ai/ffmpeg-api/compose')).toBe('ffmpeg_compose');
  });

  it('1) strips AI-slop & fake-UI gibberish tokens across Cinema/Flux/Veo (<= 52 words) and injects Anti-Gibberish Negative Shield', async () => {
    const bloatedPrompt =
      '[Push in] **Masterpiece**, 8k, 4k ultra HD, trending on artstation, octane render, unreal engine 5, hyperrealistic, futuristic hologram, floating holographic UI, cyberpunk neon, floating text, infographic labels, holographic dashboard, authentic founder demonstrating real laptop desk workspace in warm natural daylight, authentic founder demonstrating real laptop desk workspace in warm natural daylight, https://evil.example/link ' +
      'additional crisp documentary detail '.repeat(20);

    const compressed = compressPromptForFalModality(bloatedPrompt, 'cinema_video');
    expect(compressed.wordCount).toBeLessThanOrEqual(RTK_VISUAL_MAX_WORDS);
    expect(compressed.prompt.startsWith('[Push in]')).toBe(true);
    expect(compressed.prompt.toLowerCase()).not.toContain('8k');
    expect(compressed.prompt.toLowerCase()).not.toContain('masterpiece');
    expect(compressed.prompt.toLowerCase()).not.toContain('artstation');
    expect(compressed.prompt.toLowerCase()).not.toContain('floating text');
    expect(compressed.prompt.toLowerCase()).not.toContain('hologram');
    expect(compressed.prompt).not.toContain('https://');
    expect(compressed.strippedSlopTokens.length).toBeGreaterThanOrEqual(8);
    expect(compressed.savedChars).toBeGreaterThan(100);

    const compiledFlux = await compileFalRtkQueuePayload('fal-ai/flux/schnell', {
      prompt: '8k masterpiece portrait of SaaS founder in sunlit studio, floating UI',
    });
    expect(compiledFlux.payload.negative_prompt).toBe(RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT);
    expect(compiledFlux.receipt.modality).toBe('image_portrait');
    expect(compiledFlux.receipt.strippedSlopTokens).toContain('8k');
    expect(compiledFlux.receipt.rtkHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('2) strips camera-shake/pan verbs and clamps Talking-Head prompts to <= 18 words', async () => {
    const chaoticAvatarPrompt =
      'Dramatic drone shot whip pan orbit zoom in panning left across studio while creator speaks passionately about SaaS analytics with rapid camera movement and extra long rambling scene description that ruins lip sync';

    const compressed = compressPromptForFalModality(chaoticAvatarPrompt, 'talking_head');
    expect(compressed.wordCount).toBeLessThanOrEqual(RTK_TALKING_HEAD_MAX_WORDS);
    expect(compressed.prompt.toLowerCase()).not.toMatch(/\b(drone|whip|orbit|zoom|pan)\b/);
    expect(compressed.strippedCameraVerbs.length).toBeGreaterThanOrEqual(4);

    // Falls back to clean micro-acting directive when prompt was 100% camera verbs/slop
    const emptyAfterStrip = compressPromptForFalModality('8k masterpiece drone orbit zoom in whip pan', 'talking_head');
    expect(emptyAfterStrip.prompt).toBe(RTK_TALKING_HEAD_DEFAULT_DIRECTIVE);

    const compiledAvatar = await compileFalRtkQueuePayload('fal-ai/kling-video/ai-avatar/v2/standard', {
      image_url: 'https://cdn.example.com/kol.jpg',
      audio_url: 'https://cdn.example.com/vo.mp3',
      prompt: chaoticAvatarPrompt,
    });
    expect(compiledAvatar.receipt.modality).toBe('talking_head');
    expect(String(compiledAvatar.payload.prompt).split(/\s+/).length).toBeLessThanOrEqual(RTK_TALKING_HEAD_MAX_WORDS);
  });

  it('3) compresses per-character TTS text (>= 12% savings on noisy scripts) and strips [emotion] tags on MiniMax/v2', async () => {
    const noisyScript =
      '[curious]  **Wait**... ... \u200B\uFEFFCheck out https://aff.mekongmind.com/api/track/abc123 right now!!!  [excited]   _Seriously_,   #wow   it saves hours... ...';

    const minimaxTts = compressTtsTextRtk(noisyScript, { supportsEmotionTags: false });
    expect(minimaxTts.text).not.toContain('[curious]');
    expect(minimaxTts.text).not.toContain('[excited]');
    expect(minimaxTts.text).not.toContain('https://');
    expect(minimaxTts.text).not.toContain('**');
    expect(minimaxTts.text).not.toContain('\u200B');
    expect(minimaxTts.text).not.toContain('... ...');
    expect(minimaxTts.strippedTags).toEqual(['[curious]', '[excited]']);
    expect(minimaxTts.savedChars / minimaxTts.originalChars).toBeGreaterThanOrEqual(0.12);

    // ElevenLabs v3 preserves [emotion] tags while still stripping URLs/markdown/zero-width
    const v3Tts = compressTtsTextRtk(noisyScript, { supportsEmotionTags: true });
    expect(v3Tts.text).toContain('[curious]');
    expect(v3Tts.text).not.toContain('https://');
    expect(v3Tts.strippedTags).toEqual([]);

    // Payload compiler auto-detects MiniMax speech and strips emotion tags
    const compiledMinimax = await compileFalRtkQueuePayload('fal-ai/minimax/speech-02-hd', {
      text: noisyScript,
    });
    expect(compiledMinimax.receipt.modality).toBe('tts_audio');
    expect(String(compiledMinimax.payload.text)).not.toContain('[curious]');
  });

  it('4) clamps fractional duration step-cliffs (4.4s->4s Veo, 5.5s->5s Seedance, 7.3s->5s Kling) while preserving exact integers & blocking audio tax', () => {
    // Veo grace band: fractional 4.4s -> 4s (-33%), 6.3s -> 6s (-25%), exact integers untouched
    expect(snapVeoDurationRtk(4.4)).toBe(4);
    expect(snapVeoDurationRtk(4.8)).toBe(4);
    expect(snapVeoDurationRtk(6.3)).toBe(6);
    expect(snapVeoDurationRtk(4)).toBe(4);
    expect(snapVeoDurationRtk(5)).toBe(6);
    expect(snapVeoDurationRtk(6)).toBe(6);
    expect(snapVeoDurationRtk(8)).toBe(8);

    // Kling & Seedance step-cliffs
    expect(snapKlingDurationRtk(5)).toBe(5);
    expect(snapKlingDurationRtk(7.3, { preferRetentionCut: true })).toBe(5);
    expect(snapKlingDurationRtk(9)).toBe(10);
    expect(snapKlingDurationRtk(10)).toBe(10);
    expect(snapSeedanceDurationRtk(5.5)).toBe(5);
    expect(snapSeedanceDurationRtk(6)).toBe(6);

    // Veo billing optimizer blocks accidental +50% generate_audio tax & clamps 4.4s -> 4s
    const veoOpt = optimizeFalVideoBillingParams('fal-ai/veo3.1/fast/image-to-video', {
      prompt: 'Clean SaaS desk shot',
      duration: '4.4s',
      generate_audio: true,
    });
    expect(veoOpt.payload.duration).toBe('4s');
    expect(veoOpt.payload.generate_audio).toBe(false);
    expect(veoOpt.durationClamped).toBe(true);
    expect(veoOpt.audioTaxBlocked).toBe(true);

    // Hailuo documentary lock injects [Static shot] and forces prompt_optimizer: false
    const hailuoBuilt = buildCnCinemaFalPayload(CN_CINEMA_MODELS.HAILUO_02_PRO_I2V, {
      prompt: 'Authentic creator typing on laptop in daylight',
      imageUrl: 'https://cdn.example.com/kol.png',
    });
    expect(hailuoBuilt.ok).toBe(true);
    if (hailuoBuilt.ok) {
      expect(String(hailuoBuilt.value.prompt).startsWith('[Static shot]')).toBe(true);
      expect(hailuoBuilt.value.prompt_optimizer).toBe(false);
    }
  });

  it('5) extracts RTK hook-only A-Roll (<= 14 words / ~4.5s, saving ~60% vs 30-word dual segment) and compacts LLM prompt budget', () => {
    const fullScript =
      'Stop burning three hours every week editing product videos manually when one link automates everything. ' +
      'Look at how the dashboard imports pricing tiers, proof bullets, and live UI captures automatically in under thirty seconds. ' +
      'Every creator on our team cut production spend in half while doubling watch-through rates across TikTok and Shorts. ' +
      'Grab the pinned link below and enter code SOPHIA30 before Friday to lock thirty percent off.';

    const dual = extractHybridARollScript(fullScript);
    const hookOnly = extractRtkHookOnlyARollScript(fullScript);
    const viaOption = extractHybridARollScript(fullScript, { hookOnlyMode: true });

    expect(hookOnly).toEqual(viaOption);
    expect(hookOnly.aRollWordCount).toBeLessThanOrEqual(RTK_HOOK_ONLY_AROLL_MAX_WORDS);
    expect(hookOnly.ctaSegment).toBe('');
    expect(hookOnly.aRollWordCount).toBeLessThan(dual.aRollWordCount);
    expect(hookOnly.estimatedARollDurationSec).toBeLessThanOrEqual(5.6);
    expect(hookOnly.creditSavingsRatio).toBeGreaterThan(0.75);

    const llmBudget = buildRtkLlmRequestBudget('Line 1   with   spaces  \n\n\n  Line 2\u200B  ');
    expect(llmBudget.prompt).toBe('Line 1 with spaces\nLine 2');
    expect(llmBudget.maxTokens).toBe(320);
    expect(llmBudget.temperature).toBe(0.55);
    expect(RTK_UGC_LLM_BUDGET).toEqual({ maxTokens: 320, temperature: 0.55 });
  });

  it('6) deduplicates identical payloads via SHA-256 cache ($0.00 on Bandit Arms #2/#3), enforces *.fal.media SSRF guard, and emits zero CREATE TABLE SQL', async () => {
    const hashA = await computeFalRtkHash('fal-ai/flux/schnell', {
      prompt: 'Founder portrait',
      seed: 42,
      image_size: 'portrait_16_9',
    });
    const hashB = await computeFalRtkHash('fal-ai/flux/schnell', {
      image_size: 'portrait_16_9',
      seed: 42,
      prompt: 'Founder portrait',
    });
    expect(hashA).toBe(hashB);
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);

    // Strict *.fal.media allowlist
    expect(isAllowedRtkCachedFalMediaUrl('https://v3.fal.media/files/portrait.png')).toBe(true);
    expect(isAllowedRtkCachedFalMediaUrl('https://evil.example.com/portrait.png')).toBe(false);
    expect(isAllowedRtkCachedFalMediaUrl('https://queue.fal.run/fal-ai/flux')).toBe(false);
    expect(isAllowedRtkCachedFalMediaUrl('http://v3.fal.media/files/portrait.png')).toBe(false);

    const { db, queries } = createMockD1TenantSettings();
    const cache = new FalRtkDedupCache(2);

    // Rejects non-fal.media URL
    const rejected = await cache.set(
      { rtkHash: hashA, modelId: 'fal-ai/flux/schnell', mediaUrl: 'https://evil.example.com/x.png' },
      { db, tenantId: 'org_bandit' },
    );
    expect(rejected).toBe(false);

    // Arm #1 writes verified *.fal.media URL to LRU + D1 tenant_settings
    const stored = await cache.set(
      { rtkHash: hashA, modelId: 'fal-ai/flux/schnell', mediaUrl: 'https://v3.fal.media/files/arm1.png' },
      { db, tenantId: 'org_bandit', nowMs: 1_000_000 },
    );
    expect(stored).toBe(true);

    // Arm #2 hits in-memory LRU at $0.00
    const memHit = await cache.get(hashB, { db, tenantId: 'org_bandit', nowMs: 1_001_000 });
    expect(memHit?.mediaUrl).toBe('https://v3.fal.media/files/arm1.png');

    // Arm #3 (cold Worker instance with empty LRU) hits D1 tenant_settings at $0.00
    const coldWorkerCache = new FalRtkDedupCache(2);
    const d1Hit = await coldWorkerCache.get(hashB, { db, tenantId: 'org_bandit', nowMs: 1_002_000 });
    expect(d1Hit?.mediaUrl).toBe('https://v3.fal.media/files/arm1.png');

    // Tenant isolation: different tenant does not read org_bandit's cache
    const otherTenantMiss = await coldWorkerCache.get(hashB, { db, tenantId: 'org_other', nowMs: 1_002_000 });
    expect(otherTenantMiss).toBeNull();

    // Zero CREATE TABLE SQL ever executed
    expect(queries.some((q) => /CREATE\s+TABLE/i.test(q))).toBe(false);

    // Expired D1 cache row is cleaned up on read
    const expiredMiss = await coldWorkerCache.get(hashB, {
      db,
      tenantId: 'org_bandit',
      nowMs: 1_000_000 + 24 * 60 * 60 * 1000,
    });
    expect(expiredMiss).toBeNull();
    expect(queries.some((q) => q.includes('DELETE FROM tenant_settings'))).toBe(true);
    vi.restoreAllMocks();
  });

  it('7) preserves 20-word Veo 3.1 native spoken dialogue without mid-quote truncation, keeps generate_audio: true, and guards formatted numbers/NaN', async () => {
    const formatted = formatVeo31NativeDialoguePrompt({
      productName: 'Sophia AI Factory',
      shotStyle: 'podcast_desk_ugc',
      spokenLine:
        'Stop wasting three hours every single week editing affiliate videos manually when one link builds and publishes the whole campaign.',
    });

    const compiled = await compileFalRtkQueuePayload('fal-ai/veo3.1/fast', {
      prompt: formatted.prompt,
      duration: '8s',
      generate_audio: true,
    });
    expect(compiled.payload.generate_audio).toBe(true);
    expect(compiled.receipt.audioTaxBlocked).toBe(false);
    expect(String(compiled.payload.prompt)).toContain(formatted.sanitizedLine);

    // Formatted numbers and #1 rankings are not corrupted by comma/markdown stripping
    const numPrompt = compressPromptForFalModality('#1 SaaS saved $1,500 on v2_pro workflow', 'cinema_video');
    expect(numPrompt.prompt).toContain('#1');
    expect(numPrompt.prompt).toContain('$1,500');
    expect(numPrompt.prompt).toContain('v2_pro');

    // NaN maxHookWords falls back safely to default cap
    const nanHook = extractRtkHookOnlyARollScript('One two three four five six seven eight.', Number.NaN);
    expect(nanHook.aRollWordCount).toBe(8);
  });
});
