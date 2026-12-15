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
    const jobId = params.heygenJobId;

    const pollOnce = async () => {
      try {
        const res = await fetch(`/api/heygen/status/${encodeURIComponent(jobId)}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as HeygenStatusResponse;
        if (cancelled) return;
        if (data.status) callbacksRef.current.onStatusUpdate(data.status);
        if (data.status === 'completed') {
          callbacksRef.current.onCompleted();
        } else if (data.status === 'failed') {
          callbacksRef.current.onFailed(data.error || callbacksRef.current.fallbackError);
        }
      } catch {
        // Retry on next interval tick
      }
    };

    const timer = setInterval(() => {
      void pollOnce();
    }, HEYGEN_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [params.phase, params.heygenJobId]);
}
