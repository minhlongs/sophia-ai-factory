/**
 * Post-Publish 6-Window Multi-Platform Flywheel & Canary Patrol Evaluator (OPC3).
 *
 * Clean-room TypeScript implementation with MIT attribution to `garrytan/gstack`
 * (post-ship canary patrol discipline). Pure `tree`-layer module (zero `@/forest`
 * or `@/land` imports, zero DB writes, zero secrets).
 *
 * @module tree/publishing/viral-distribution/post-publish-flywheel-evaluator
 */

export type PostPublishWindowId =
  | 'T+1h'
  | 'T+6h'
  | 'T+24h'
  | 'T+72h'
  | 'T+7d'
  | 'T+14d'
  | 'T+28d'
  | 'T+84d';

export type PostPublishPlatform = 'youtube_long' | 'youtube_shorts' | 'tiktok' | 'instagram_reels';

export interface PlatformPostSnapshot {
  readonly platform: PostPublishPlatform;
  readonly elapsedHours: number;
  readonly impressions: number;
  readonly views: number;
  readonly ctrPct?: number;
  readonly retention3sPct: number;
  readonly bodyWatchTimeSharePct?: number;
  readonly pinnedLinkAlive?: boolean;
  readonly bridgeClicks: number;
  readonly topComments?: readonly string[];
}

export type PostPublishPrescriptionCode =
  | 'PACKAGING_RESCUE_SWAP_B'
  | 'PINNED_BRIDGE_GHOSTED_ALERT'
  | 'COMMENT_OBJECTION_TO_SHORT_SPINOFF'
  | 'CROSS_PLATFORM_WINNER_AMPLIFY'
  | 'GEO_SEARCH_COMPOUND_REFRESH';

export interface PostPublishPrescription {
  readonly code: PostPublishPrescriptionCode;
  readonly severity: 'critical' | 'high' | 'medium' | 'info';
  readonly platform: PostPublishPlatform;
  readonly summary: string;
  readonly action: string;
  readonly spinoffBrief?: {
    readonly category: 'comparison' | 'pricing_tco' | 'setup_proof';
    readonly competitorSlug: string | null;
    readonly suggestedGeoCompareSlug: string | null;
    readonly sourceCommentExcerpt: string;
  };
}

export interface PostPublishFlywheelEvaluation {
  readonly activeWindow: PostPublishWindowId;
  readonly maxElapsedHours: number;
  readonly evaluatedPlatforms: number;
  readonly winningPlatform: PostPublishPlatform | null;
  readonly winningCompositeScore: number | null;
  readonly prescriptions: readonly PostPublishPrescription[];
}

const COMPARISON_COMMENT_RE =
  /\b(?:vs\.?|versus|compare|better than|hay hơn|so với)\s+([a-z0-9.-]{2,30})/i;
const PRICING_TCO_COMMENT_RE = /\b(?:price|cost|expensive|worth|tco|giá|đắt)\b/i;
const SETUP_PROOF_COMMENT_RE = /\b(?:how to|setup|config|proof|cài đặt)\b/i;

function sanitizeUntrustedComment(raw: string): string {
  return raw
    .replace(/[\x00-\x1F\x7F-\x9F‪-‮⁦-⁩]+/g, ' ')
    .replace(/\b(?:sk-|sk_live_|whsec_|ghp_|github_pat_|AIza|AKIA|xox[baprs]-)[A-Za-z0-9_-]{6,}/g, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function classifyPostPublishWindow(maxElapsedHours: number): PostPublishWindowId {
  if (maxElapsedHours <= 2) return 'T+1h';
  if (maxElapsedHours <= 12) return 'T+6h';
  if (maxElapsedHours <= 48) return 'T+24h';
  if (maxElapsedHours <= 120) return 'T+72h';
  if (maxElapsedHours <= 240) return 'T+7d';
  if (maxElapsedHours < 672) return 'T+14d';
  if (maxElapsedHours < 2016) return 'T+28d';
  return 'T+84d';
}

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function evaluateCommentSpinoffs(
  snapshot: PlatformPostSnapshot,
  brandSlug: string,
): PostPublishPrescription[] {
  const results: PostPublishPrescription[] = [];
  const comments = snapshot.topComments ?? [];
  for (const rawComment of comments.slice(0, 12)) {
    const clean = sanitizeUntrustedComment(rawComment);
    if (!clean) continue;
    const compMatch = COMPARISON_COMMENT_RE.exec(clean);
    if (compMatch?.[1]) {
      const compSlug = toSlug(compMatch[1]);
      results.push({
        code: 'COMMENT_OBJECTION_TO_SHORT_SPINOFF',
        severity: 'medium',
        platform: snapshot.platform,
        summary: `Viewer asked comparison vs "${compSlug}" on ${snapshot.platform}.`,
        action: `Compile next Short spinoff & Dual-Read GEO /compare/${brandSlug}-vs-${compSlug} page.`,
        spinoffBrief: {
          category: 'comparison',
          competitorSlug: compSlug || null,
          suggestedGeoCompareSlug: compSlug ? `/compare/${brandSlug}-vs-${compSlug}` : null,
          sourceCommentExcerpt: clean,
        },
      });
      continue;
    }
    if (PRICING_TCO_COMMENT_RE.test(clean)) {
      results.push({
        code: 'COMMENT_OBJECTION_TO_SHORT_SPINOFF',
        severity: 'medium',
        platform: snapshot.platform,
        summary: `Pricing/TCO objection detected in ${snapshot.platform} comments.`,
        action: `Ship a 30s TCO breakdown Short and link /compare/${brandSlug}-pricing-tco.`,
        spinoffBrief: {
          category: 'pricing_tco',
          competitorSlug: null,
          suggestedGeoCompareSlug: `/compare/${brandSlug}-pricing-tco`,
          sourceCommentExcerpt: clean,
        },
      });
      continue;
    }
    if (SETUP_PROOF_COMMENT_RE.test(clean)) {
      results.push({
        code: 'COMMENT_OBJECTION_TO_SHORT_SPINOFF',
        severity: 'medium',
        platform: snapshot.platform,
        summary: `Setup/proof question detected in ${snapshot.platform} comments.`,
        action: `Ship a 25s live-UI setup proof Short answering viewer question.`,
        spinoffBrief: {
          category: 'setup_proof',
          competitorSlug: null,
          suggestedGeoCompareSlug: null,
          sourceCommentExcerpt: clean,
        },
      });
    }
  }
  return results;
}

function evaluateSingleSnapshot(
  snapshot: PlatformPostSnapshot,
  brandSlug: string,
): PostPublishPrescription[] {
  const prescriptions: PostPublishPrescription[] = [];
  const bodyRetention = snapshot.bodyWatchTimeSharePct ?? 50;
  const isPackagingLeak =
    snapshot.impressions >= 500 &&
    bodyRetention >= 45 &&
    ((snapshot.platform === 'youtube_long' && (snapshot.ctrPct ?? 100) < 4.0) ||
      (snapshot.platform !== 'youtube_long' && snapshot.retention3sPct < 55));

  if (isPackagingLeak) {
    prescriptions.push({
      code: 'PACKAGING_RESCUE_SWAP_B',
      severity: 'high',
      platform: snapshot.platform,
      summary: `Strong body watch-time (${bodyRetention}%) on ${snapshot.platform} bottlenecked by packaging/opening.`,
      action:
        snapshot.platform === 'youtube_long'
          ? 'Swap Title/Thumbnail Variant B without re-rendering video body ($0.00).'
          : 'Remux 3s opening hook from cached stems ($0.00) while preserving winning body.',
    });
  }

  if (snapshot.pinnedLinkAlive === false || (snapshot.views >= 1000 && snapshot.bridgeClicks === 0)) {
    prescriptions.push({
      code: 'PINNED_BRIDGE_GHOSTED_ALERT',
      severity: 'critical',
      platform: snapshot.platform,
      summary: `Pinned Micro-Bridge link appears ghosted or unclicked (${snapshot.views} views, ${snapshot.bridgeClicks} bridge clicks) on ${snapshot.platform}.`,
      action: 'Verify pinned comment / bio link visibility immediately and re-pin clean bridge URL.',
    });
  }

  prescriptions.push(...evaluateCommentSpinoffs(snapshot, brandSlug));
  return prescriptions;
}

export function evaluatePostPublishMultiPlatformFlywheel(input: {
  readonly brandName: string;
  readonly snapshots: readonly PlatformPostSnapshot[];
}): PostPublishFlywheelEvaluation {
  const brandSlug = toSlug(input.brandName) || 'saas';
  const maxElapsedHours =
    input.snapshots.length > 0
      ? Math.max(...input.snapshots.map((s) => Math.max(0, s.elapsedHours)))
      : 0;
  const activeWindow = classifyPostPublishWindow(maxElapsedHours);
  const prescriptions: PostPublishPrescription[] = [];

  for (const snapshot of input.snapshots) {
    prescriptions.push(...evaluateSingleSnapshot(snapshot, brandSlug));
  }

  let winningPlatform: PostPublishPlatform | null = null;
  let winningCompositeScore: number | null = null;

  if (maxElapsedHours >= 48 && input.snapshots.length > 0) {
    for (const snapshot of input.snapshots) {
      const score = Number(
        ((snapshot.bridgeClicks / Math.max(1, snapshot.views)) * (snapshot.retention3sPct / 100)).toFixed(6),
      );
      if (winningCompositeScore === null || score > winningCompositeScore) {
        winningCompositeScore = score;
        winningPlatform = snapshot.platform;
      }
    }
    if (winningPlatform !== null && winningCompositeScore !== null && winningCompositeScore > 0) {
      prescriptions.push({
        code: 'CROSS_PLATFORM_WINNER_AMPLIFY',
        severity: 'info',
        platform: winningPlatform,
        summary: `${winningPlatform} leads cross-platform bridge conversion efficiency (score=${winningCompositeScore}) at ${activeWindow}.`,
        action: `Amplify ${winningPlatform} winning hook & expand across 12-locale prime schedule.`,
      });
    }
  }

  if ((activeWindow === 'T+28d' || activeWindow === 'T+84d') && input.snapshots.length > 0) {
    const leadPlatform = winningPlatform ?? input.snapshots[0]!.platform;
    prescriptions.push({
      code: 'GEO_SEARCH_COMPOUND_REFRESH',
      severity: 'info',
      platform: leadPlatform,
      summary: `Long-tail Dual-Read GEO compounding window (${activeWindow}) reached for ${brandSlug}.`,
      action: `Refresh verifiedAtIso pricing proof & embed verified 4K video pack on /review/${brandSlug} and /compare/${brandSlug} for AI search and Google organic compounding.`,
    });
  }

  return {
    activeWindow,
    maxElapsedHours,
    evaluatedPlatforms: input.snapshots.length,
    winningPlatform,
    winningCompositeScore,
    prescriptions,
  };
}
