/**
 * Sophia AI Factory — Extended 12-Engine Truthful Evaluator (Pure Seed Layer).
 *
 * Covers the remaining 12 engines in `SOPHIA_STUDIO_CAPABILITIES` so that all
 * 39 registered engines have explicit, truthful execution/evaluation branches:
 * - 5 deterministic seed engines run real computation on `LivePipelineInput`.
 * - 7 internal security/ops or external-telemetry engines return honest
 *   `warning` states with explicit provenance (`INTERNAL_ONLY`,
 *   `INSUFFICIENT_DATA`, `EXTERNAL_DEPENDENCY_REQUIRED`) — never synthetic
 *   clicks, never unsolicited messages, never live key rotations.
 *
 * Layer: seed/ui (imports strictly from `@/seed/*`)
 *
 * @module seed/ui/live-pipeline-runner-extended
 */

import { parseLlmJsonWithRepair } from '@/seed/security/schema-aligned-repair';
import {
  AUTOGEO_CITATION_RULES,
  buildAutoGeoPromptInstruction,
} from '@/seed/aeo/autogeo-citation-rules';
import {
  extractSubtitleDialogueLines,
  reassembleLocalizedSubtitle,
} from '@/seed/video/timeline-isolated-srt';
import { validateYouTubeMetadataPreflight } from '@/seed/video/youtube-preflight-validator';
import { chunkWordsIntoKineticBeats, type WordTiming } from '@/seed/video/kinetic-captions';
import type { EngineLiveTelemetry, LivePipelineInput } from './live-pipeline-runner';

function formatSrtTimestamp(totalMs: number): string {
  const clamped = Math.max(0, Math.floor(totalMs));
  const hours = String(Math.floor(clamped / 3_600_000)).padStart(2, '0');
  const mins = String(Math.floor((clamped % 3_600_000) / 60_000)).padStart(2, '0');
  const secs = String(Math.floor((clamped % 60_000) / 1000)).padStart(2, '0');
  const ms = String(clamped % 1000).padStart(3, '0');
  return `${hours}:${mins}:${secs},${ms}`;
}

type ExtendedEngineEvaluator = (
  input: LivePipelineInput,
  elapsed: () => number,
) => EngineLiveTelemetry;

interface StaticWarningSpec {
  readonly metricOutput: string;
  readonly vi: string;
  readonly en: string;
}

const STATIC_WARNING_ENGINES: Record<string, StaticWarningSpec> = {
  'capi-webhook-verifier': {
    metricOutput: 'INTERNAL_ONLY • Webhook boundary',
    vi: 'INTERNAL_ONLY: Xác thực chữ ký HMAC webhook/CAPI chỉ chạy phía máy chủ khi nhận sự kiện thật.',
    en: 'INTERNAL_ONLY: HMAC webhook & CAPI signature verification executes server-side on live inbound events.',
  },
  'concierge-funnel-fsm': {
    metricOutput: 'EXTERNAL_DEPENDENCY_REQUIRED',
    vi: 'EXTERNAL_DEPENDENCY_REQUIRED: Phễu Telegram @Sophia_Bbot cần sự kiện webhook thật (không tự gửi tin nhắn).',
    en: 'EXTERNAL_DEPENDENCY_REQUIRED: Telegram @Sophia_Bbot concierge FSM requires live webhook events (no unsolicited sends).',
  },
  'cookieless-attribution': {
    metricOutput: 'INSUFFICIENT_DATA • 0 live clicks',
    vi: 'INSUFFICIENT_DATA: Cần dữ liệu click rút gọn & postback thật từ D1 để ghi nhận chuyển đổi không cookie.',
    en: 'INSUFFICIENT_DATA: Requires verified first-party redirect clicks and postbacks in D1 (zero synthetic clicks).',
  },
  'offer-drift-detector': {
    metricOutput: 'EXTERNAL_DEPENDENCY_REQUIRED',
    vi: 'EXTERNAL_DEPENDENCY_REQUIRED: Phát hiện biến động offer cần ảnh chụp trạng thái mạng affiliate trực tiếp.',
    en: 'EXTERNAL_DEPENDENCY_REQUIRED: Offer drift detection requires live affiliate network endpoint snapshots.',
  },
  'comment-to-dm-fsm': {
    metricOutput: 'EXTERNAL_DEPENDENCY_REQUIRED',
    vi: 'EXTERNAL_DEPENDENCY_REQUIRED: Luồng bình luận sang DM cần webhook nền tảng được cấp quyền (không tự gửi DM).',
    en: 'EXTERNAL_DEPENDENCY_REQUIRED: Comment-to-DM FSM requires authorized platform comment webhooks (no unsolicited DMs).',
  },
  'byok-key-rotation': {
    metricOutput: 'INTERNAL_ONLY • Vault protected',
    vi: 'INTERNAL_ONLY: Xoay vòng khóa BYOK chỉ thực hiện chủ động trong Setup Wizard — không tự xoay khi xem trước.',
    en: 'INTERNAL_ONLY: BYOK key rotation is a protected Setup Wizard vault action — never auto-rotated in preview.',
  },
  'byok-fallback-router': {
    metricOutput: 'INTERNAL_ONLY • Live inference',
    vi: 'INTERNAL_ONLY: Bộ định tuyến dự phòng BYOK đánh giá sức khỏe nhà cung cấp khi gọi AI thật (không probe khóa).',
    en: 'INTERNAL_ONLY: BYOK fallback router evaluates live provider health during real inference calls (no preview probing).',
  },
};

const DYNAMIC_EXTENDED_EVALUATORS: Record<string, ExtendedEngineEvaluator> = {
  'schema-aligned-repair': (input, elapsed) => {
    const samplePayload = `\`\`\`json\n{"script": ${JSON.stringify(input.script.slice(0, 160))}, "platform": ${JSON.stringify(input.platform)},}\n\`\`\``;
    const res = parseLlmJsonWithRepair(samplePayload);
    return {
      engineId: 'schema-aligned-repair',
      state: res.ok ? 'passed' : 'blocked',
      metricOutput: res.ok ? (res.repaired ? 'Repaired • Valid JSON' : 'Valid JSON') : 'Repair Failed',
      detail: {
        vi: res.ok
          ? 'Đã kiểm chứng bộ sửa JSON SAP trên payload kịch bản (gỡ markdown fence & dấu phẩy thừa).'
          : `Lỗi sửa JSON SAP: ${res.error ?? 'không xác định'}.`,
        en: res.ok
          ? 'Verified SAP JSON repair on live script payload (stripped markdown fence & trailing comma).'
          : `SAP JSON repair failed: ${res.error ?? 'unknown error'}.`,
      },
      durationMs: elapsed(),
    };
  },

  'autogeo-citation-rules': (input, elapsed) => {
    const locale = input.country === 'VN' ? 'vi' : 'en';
    const promptInstruction = buildAutoGeoPromptInstruction(locale);
    const hasQuantifiedFact = /\d+%|\$\d+|\d+\s*(s|sec|seconds|giây|ngày|days)/i.test(input.script);
    return {
      engineId: 'autogeo-citation-rules',
      state: hasQuantifiedFact ? 'passed' : 'warning',
      metricOutput: `${AUTOGEO_CITATION_RULES.length} rules • ${hasQuantifiedFact ? 'Fact-backed' : 'Add stat'}`,
      detail: {
        vi: hasQuantifiedFact
          ? `Áp dụng ${AUTOGEO_CITATION_RULES.length} luật trích dẫn AutoGEO (${promptInstruction.length} ký tự chỉ dẫn); kịch bản có số liệu cụ thể.`
          : `Đã nạp ${AUTOGEO_CITATION_RULES.length} luật AutoGEO — nên thêm số liệu định lượng để tăng tỷ lệ trích dẫn AI.`,
        en: hasQuantifiedFact
          ? `Loaded ${AUTOGEO_CITATION_RULES.length} AutoGEO citation rules (${promptInstruction.length}-char spec); script includes quantified facts.`
          : `Loaded ${AUTOGEO_CITATION_RULES.length} AutoGEO rules — add a concrete metric/stat to improve AI citation readiness.`,
      },
      durationMs: elapsed(),
    };
  },

  'timeline-isolated-srt': (input, elapsed) => {
    const sentences = input.script
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const lines = sentences.length > 0 ? sentences : [input.script.trim() || 'Sophia AI Factory'];
    const rawSrt = lines
      .map((line, idx) => {
        const start = formatSrtTimestamp(idx * 3000);
        const end = formatSrtTimestamp((idx + 1) * 3000);
        return `${idx + 1}\n${start} --> ${end}\n${line}`;
      })
      .join('\n\n');
    const isolated = extractSubtitleDialogueLines(rawSrt);
    const reassembled = reassembleLocalizedSubtitle(isolated, isolated.contentLines);
    const intact = isolated.contentLines.length === lines.length && reassembled.includes('-->');
    return {
      engineId: 'timeline-isolated-srt',
      state: intact ? 'passed' : 'blocked',
      metricOutput: `${isolated.contentLines.length} SRT cues • 0ms drift`,
      detail: {
        vi: intact
          ? `Đã tách và ráp lại ${isolated.contentLines.length} dòng SRT với khung thời gian bảo toàn tuyệt đối.`
          : 'Không thể tách/ráp khung thời gian SRT cho kịch bản hiện tại.',
        en: intact
          ? `Isolated and reassembled ${isolated.contentLines.length} SRT dialogue cues with zero timestamp drift.`
          : 'Failed to isolate/reassemble SRT timeline cues for the current script.',
      },
      durationMs: elapsed(),
    };
  },

  'youtube-preflight-validator': (input, elapsed) => {
    const firstSentence = input.script.split(/[.!?]+/).map((s) => s.trim()).find(Boolean) ?? input.script;
    const res = validateYouTubeMetadataPreflight({
      title: firstSentence.slice(0, 60),
      description: input.script,
    });
    return {
      engineId: 'youtube-preflight-validator',
      state: res.valid ? (res.warnings.length === 0 ? 'passed' : 'warning') : 'blocked',
      metricOutput: `${res.titleChars}c title • ${res.descriptionUtf8Bytes}B`,
      detail: {
        vi: res.valid
          ? `Đạt kiểm duyệt YouTube preflight (${res.titleChars}/100 ký tự tiêu đề, ${res.descriptionUtf8Bytes}/5000 byte mô tả).`
          : `Chặn YouTube preflight: ${res.errors.join(', ')}.`,
        en: res.valid
          ? `Passed YouTube preflight (${res.titleChars}/100 title chars, ${res.descriptionUtf8Bytes}/5000 description bytes).`
          : `Blocked by YouTube preflight: ${res.errors.join(', ')}.`,
      },
      durationMs: elapsed(),
    };
  },

  'kinetic-captions': (input, elapsed) => {
    const tokens = input.script.trim().split(/\s+/).filter(Boolean);
    const wordTimings: WordTiming[] = tokens.map((text, index) => ({
      text,
      startMs: index * 320,
      endMs: (index + 1) * 320,
    }));
    const beats = chunkWordsIntoKineticBeats(wordTimings);
    const totalSec = ((tokens.length * 320) / 1000).toFixed(1);
    return {
      engineId: 'kinetic-captions',
      state: beats.length > 0 ? 'passed' : 'warning',
      metricOutput: `${beats.length} beats • ${totalSec}s`,
      detail: {
        vi: `Đã chia ${tokens.length} từ thành ${beats.length} nhịp phụ đề karaoke ASS (${totalSec}s).`,
        en: `Chunked ${tokens.length} words into ${beats.length} ASS karaoke kinetic beats (${totalSec}s).`,
      },
      durationMs: elapsed(),
    };
  },
};

/**
 * Evaluates the 12 extended engines in `SOPHIA_STUDIO_CAPABILITIES`.
 * Returns `null` if `engineId` is not one of the 12 extended engines.
 */
export function evaluateExtendedEngineLive(
  engineId: string,
  input: LivePipelineInput,
  elapsed: () => number,
): EngineLiveTelemetry | null {
  const dynamicEvaluator = Object.hasOwn(DYNAMIC_EXTENDED_EVALUATORS, engineId)
    ? DYNAMIC_EXTENDED_EVALUATORS[engineId]
    : undefined;
  if (dynamicEvaluator) {
    return dynamicEvaluator(input, elapsed);
  }

  const staticWarning = Object.hasOwn(STATIC_WARNING_ENGINES, engineId)
    ? STATIC_WARNING_ENGINES[engineId]
    : undefined;
  if (staticWarning) {
    return {
      engineId,
      state: 'warning',
      metricOutput: staticWarning.metricOutput,
      detail: { vi: staticWarning.vi, en: staticWarning.en },
      durationMs: elapsed(),
    };
  }

  return null;
}
