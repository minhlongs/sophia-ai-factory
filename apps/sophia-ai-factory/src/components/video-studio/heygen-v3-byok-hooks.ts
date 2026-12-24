'use client';

/**
 * React hooks for loading HeyGen v3 avatars and polling render status.
 *
 * @module components/video-studio/heygen-v3-byok-hooks
 */

import { useEffect, useRef, useState } from 'react';
import {
  fetchHeygenAvatars,
  HEYGEN_POLL_INTERVAL_MS,
  type HeygenAvatarOption,
  type HeygenStatusResponse,
  type StudioPhase,
} from './heygen-v3-byok-helpers';

export const MAX_CONSECUTIVE_POLL_ERRORS = 5;
export const MAX_POLL_ATTEMPTS = 120;
const TERMINAL_HTTP_STATUSES = new Set([401, 403, 404]);

type PollTickOutcome =
  | { kind: 'completed' }
  | { kind: 'failed'; message: string }
  | { kind: 'transient_error' }
  | { kind: 'continue'; status?: string };

async function executeStatusPoll(jobId: string, fallbackError: string): Promise<PollTickOutcome> {
  try {
    const res = await fetch(`/api/heygen/status/${encodeURIComponent(jobId)}`, {
      cache: 'no-store',
    });
    if (TERMINAL_HTTP_STATUSES.has(res.status)) {
      return { kind: 'failed', message: `${fallbackError} (HTTP ${res.status})` };
    }
    if (!res.ok) {
      return { kind: 'transient_error' };
    }
    const data = (await res.json()) as HeygenStatusResponse;
    if (data.status === 'completed') {
      return { kind: 'completed' };
    }
    if (data.status === 'failed') {
      return { kind: 'failed', message: data.error || fallbackError };
    }
    return { kind: 'continue', status: data.status };
  } catch {
    return { kind: 'transient_error' };
  }
}

export function useHeygenAvatars() {
  const [avatars, setAvatars] = useState<HeygenAvatarOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchHeygenAvatars().then((result) => {
      if (cancelled) return;
      setAvatars(result.avatars);
      setUnavailable(result.unavailable);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { avatars, loading, unavailable };
}

export function useHeygenStatusPolling(params: {
  phase: StudioPhase;
  heygenJobId: string | null;
  fallbackError: string;
  onStatusUpdate: (status: string) => void;
  onCompleted: () => void;
  onFailed: (message: string) => void;
}) {
  const callbacksRef = useRef(params);

  useEffect(() => {
    callbacksRef.current = params;
  });

  useEffect(() => {
    if (params.phase !== 'rendering' || !params.heygenJobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let consecutiveErrors = 0;
    let attempts = 0;
    const jobId = params.heygenJobId;

    const scheduleNext = () => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void pollOnce();
      }, HEYGEN_POLL_INTERVAL_MS);
    };

    const pollOnce = async () => {
      let done = false;
      attempts += 1;
      try {
        const outcome = await executeStatusPoll(jobId, callbacksRef.current.fallbackError);
        if (cancelled) return;

        if (outcome.kind === 'completed') {
          callbacksRef.current.onStatusUpdate('completed');
          callbacksRef.current.onCompleted();
          done = true;
        } else if (outcome.kind === 'failed') {
          callbacksRef.current.onFailed(outcome.message);
          done = true;
        } else if (outcome.kind === 'transient_error') {
          consecutiveErrors += 1;
          if (consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
            callbacksRef.current.onFailed(callbacksRef.current.fallbackError);
            done = true;
          }
        } else {
          consecutiveErrors = 0;
          if (outcome.status) callbacksRef.current.onStatusUpdate(outcome.status);
        }

        if (!done && attempts >= MAX_POLL_ATTEMPTS) {
          callbacksRef.current.onFailed(callbacksRef.current.fallbackError);
          done = true;
        }
      } finally {
        if (!cancelled && !done) {
          scheduleNext();
        }
      }
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [params.phase, params.heygenJobId]);
}
