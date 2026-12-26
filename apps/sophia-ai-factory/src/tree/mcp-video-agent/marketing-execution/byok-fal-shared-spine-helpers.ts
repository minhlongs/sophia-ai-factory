/**
 * Shared-Spine Viral Pack Helpers (kol_hook_2, kol_hook_3, longChapters TTS)
 *
 * Extracted helper module to keep `byok-fal-viral-pack-queue.ts` within ESLint
 * max-lines and complexity budgets while running Shared-Spine 1-Long + 3-Short
 * TTS synthesis and talking-head queue dispatch concurrently in Worker RAM.
 *
 * Layer: tree (imports sibling types only)
 * @module tree/mcp-video-agent/marketing-execution/byok-fal-shared-spine-helpers
 */

import type {
  ViralPackJobDescriptor,
  ViralPackTtsSegmentResult,
} from './byok-fal-viral-pack-queue';

export interface SharedSpineTtsResults {
  readonly hook2?: ViralPackTtsSegmentResult;
  readonly hook3?: ViralPackTtsSegmentResult;
  readonly longChapters?: readonly ViralPackTtsSegmentResult[];
}

export async function synthesizeSharedSpineTts(params: {
  readonly hook2Text?: string;
  readonly hook3Text?: string;
  readonly longChaptersText?: readonly string[];
  readonly synthesize: (text: string) => Promise<ViralPackTtsSegmentResult>;
}): Promise<SharedSpineTtsResults> {
  const cleanHook2 = params.hook2Text?.trim() || undefined;
  const cleanHook3 = params.hook3Text?.trim() || undefined;
  const cleanChapters = (params.longChaptersText ?? [])
    .map((chapter) => chapter.trim())
    .filter((chapter) => chapter.length > 0);

  const [hook2, hook3, longChapters] = await Promise.all([
    cleanHook2 ? params.synthesize(cleanHook2) : Promise.resolve(undefined),
    cleanHook3 ? params.synthesize(cleanHook3) : Promise.resolve(undefined),
    cleanChapters.length > 0
      ? Promise.all(cleanChapters.map((chapter) => params.synthesize(chapter)))
      : Promise.resolve(undefined),
  ]);

  return {
    ...(hook2 ? { hook2 } : {}),
    ...(hook3 ? { hook3 } : {}),
    ...(longChapters && longChapters.length > 0 ? { longChapters } : {}),
  };
}

export function buildSharedSpineTalkingHeadJobs(params: {
  readonly hook2Text?: string;
  readonly hook3Text?: string;
  readonly spine: SharedSpineTtsResults;
  readonly submit: (
    jobKey: 'kol_hook_2' | 'kol_hook_3',
    tts: ViralPackTtsSegmentResult,
    spokenText: string,
  ) => Promise<ViralPackJobDescriptor>;
}): Array<Promise<ViralPackJobDescriptor>> {
  const jobs: Array<Promise<ViralPackJobDescriptor>> = [];
  const cleanHook2 = params.hook2Text?.trim();
  const cleanHook3 = params.hook3Text?.trim();

  if (params.spine.hook2 && cleanHook2) {
    jobs.push(params.submit('kol_hook_2', params.spine.hook2, cleanHook2));
  }
  if (params.spine.hook3 && cleanHook3) {
    jobs.push(params.submit('kol_hook_3', params.spine.hook3, cleanHook3));
  }
  return jobs;
}

export function hasSharedSpineTtsSuccess(spine: SharedSpineTtsResults): boolean {
  return (
    Boolean(spine.hook2?.ok) ||
    Boolean(spine.hook3?.ok) ||
    Boolean(spine.longChapters?.some((chapter) => chapter.ok))
  );
}
