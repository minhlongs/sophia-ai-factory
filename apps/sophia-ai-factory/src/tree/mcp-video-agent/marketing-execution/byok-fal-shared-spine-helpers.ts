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

export const DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY = 4;

/**
 * Executes async task thunks with a bounded concurrency pool (default 4) so
 * Cloudflare Workers never exceed the 6-simultaneous-subrequest connection cap.
 */
export async function runWithBoundedConcurrency<T>(
  tasks: ReadonlyArray<() => Promise<T>>,
  limit = DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
): Promise<T[]> {
  if (tasks.length === 0) return [];
  const safeLimit = Math.max(1, Math.min(tasks.length, Math.floor(limit) || 1));
  const results = new Array<T>(tasks.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < tasks.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await tasks[currentIndex]();
    }
  }

  await Promise.all(Array.from({ length: safeLimit }, () => worker()));
  return results;
}

export interface SharedSpineTtsResults {
  readonly hook2?: ViralPackTtsSegmentResult;
  readonly hook3?: ViralPackTtsSegmentResult;
  readonly short2Body?: ViralPackTtsSegmentResult;
  readonly short3Body?: ViralPackTtsSegmentResult;
  readonly longChapters?: readonly ViralPackTtsSegmentResult[];
}

export async function synthesizeSharedSpineTts(params: {
  readonly hook2Text?: string;
  readonly hook3Text?: string;
  readonly short2BodyText?: string;
  readonly short3BodyText?: string;
  readonly longChaptersText?: readonly string[];
  readonly synthesize: (text: string) => Promise<ViralPackTtsSegmentResult>;
  readonly concurrencyLimit?: number;
}): Promise<SharedSpineTtsResults> {
  const cleanHook2 = params.hook2Text?.trim() || undefined;
  const cleanHook3 = params.hook3Text?.trim() || undefined;
  const cleanShort2Body = params.short2BodyText?.trim() || undefined;
  const cleanShort3Body = params.short3BodyText?.trim() || undefined;
  const cleanChapters = (params.longChaptersText ?? [])
    .map((chapter) => chapter.trim())
    .filter((chapter) => chapter.length > 0);

  let hook2: ViralPackTtsSegmentResult | undefined;
  let hook3: ViralPackTtsSegmentResult | undefined;
  let short2Body: ViralPackTtsSegmentResult | undefined;
  let short3Body: ViralPackTtsSegmentResult | undefined;
  const longChapters =
    cleanChapters.length > 0
      ? new Array<ViralPackTtsSegmentResult>(cleanChapters.length)
      : undefined;

  const tasks: Array<() => Promise<void>> = [];
  if (cleanHook2) {
    tasks.push(async () => {
      hook2 = await params.synthesize(cleanHook2);
    });
  }
  if (cleanHook3) {
    tasks.push(async () => {
      hook3 = await params.synthesize(cleanHook3);
    });
  }
  if (cleanShort2Body) {
    tasks.push(async () => {
      short2Body = await params.synthesize(cleanShort2Body);
    });
  }
  if (cleanShort3Body) {
    tasks.push(async () => {
      short3Body = await params.synthesize(cleanShort3Body);
    });
  }
  if (longChapters) {
    for (let idx = 0; idx < cleanChapters.length; idx += 1) {
      const chapterText = cleanChapters[idx];
      tasks.push(async () => {
        longChapters[idx] = await params.synthesize(chapterText);
      });
    }
  }

  await runWithBoundedConcurrency(
    tasks,
    params.concurrencyLimit ?? DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
  );

  return {
    ...(hook2 ? { hook2 } : {}),
    ...(hook3 ? { hook3 } : {}),
    ...(short2Body ? { short2Body } : {}),
    ...(short3Body ? { short3Body } : {}),
    ...(longChapters && longChapters.length > 0 ? { longChapters } : {}),
  };
}

export function buildSharedSpineTalkingHeadJobTasks(params: {
  readonly hook2Text?: string;
  readonly hook3Text?: string;
  readonly spine: SharedSpineTtsResults;
  readonly submit: (
    jobKey: 'kol_hook_2' | 'kol_hook_3',
    tts: ViralPackTtsSegmentResult,
    spokenText: string,
  ) => Promise<ViralPackJobDescriptor>;
}): Array<() => Promise<ViralPackJobDescriptor>> {
  const tasks: Array<() => Promise<ViralPackJobDescriptor>> = [];
  const cleanHook2 = params.hook2Text?.trim();
  const cleanHook3 = params.hook3Text?.trim();

  if (params.spine.hook2 && cleanHook2) {
    const hook2 = params.spine.hook2;
    tasks.push(() => params.submit('kol_hook_2', hook2, cleanHook2));
  }
  if (params.spine.hook3 && cleanHook3) {
    const hook3 = params.spine.hook3;
    tasks.push(() => params.submit('kol_hook_3', hook3, cleanHook3));
  }
  return tasks;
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
  return buildSharedSpineTalkingHeadJobTasks(params).map((task) => task());
}

export function hasSharedSpineTtsSuccess(spine: SharedSpineTtsResults): boolean {
  return (
    Boolean(spine.hook2?.ok) ||
    Boolean(spine.hook3?.ok) ||
    Boolean(spine.short2Body?.ok) ||
    Boolean(spine.short3Body?.ok) ||
    Boolean(spine.longChapters?.some((chapter) => chapter.ok))
  );
}
