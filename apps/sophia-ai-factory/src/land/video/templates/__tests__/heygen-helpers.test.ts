/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createHeyGenVideo,
  HEYGEN_API_URL,
  HEYGEN_STATUS_URL,
  pollHeyGenStatus,
  resolveHeyGenBreakerRef,
  shouldRecordHeyGenHttpFailure,
} from '../heygen-helpers';
import { getState, reset } from '@/seed/security/circuit-breaker';
import { CircuitState } from '@/seed/types/failure-kind';

describe('heygen-helpers breaker scoping & status classification', () => {
  it('scopes breaker ref by userId or deterministic apiKey hash without leaking key', () => {
    expect(resolveHeyGenBreakerRef('user-123', 'secret-key')).toBe('byok:user-123');
    expect(resolveHeyGenBreakerRef('  user-123  ', 'secret-key')).toBe('byok:user-123');

    const refA = resolveHeyGenBreakerRef(undefined, 'heygen-secret-key-alpha');
    const refA2 = resolveHeyGenBreakerRef('   ', 'heygen-secret-key-alpha');
    const refB = resolveHeyGenBreakerRef(undefined, 'heygen-secret-key-beta');

    expect(refA).toMatch(/^byok:key_[0-9a-f]{16}$/);
    expect(refA).toBe(refA2);
    expect(refA).not.toBe(refB);
    expect(refA).not.toContain('heygen-secret-key-alpha');
  });

  it('only records circuit breaker failures for 429 and 5xx HTTP statuses', () => {
    expect(shouldRecordHeyGenHttpFailure(401)).toBe(false);
    expect(shouldRecordHeyGenHttpFailure(402)).toBe(false);
    expect(shouldRecordHeyGenHttpFailure(403)).toBe(false);
    expect(shouldRecordHeyGenHttpFailure(400)).toBe(false);
    expect(shouldRecordHeyGenHttpFailure(404)).toBe(false);
    expect(shouldRecordHeyGenHttpFailure(429)).toBe(true);
    expect(shouldRecordHeyGenHttpFailure(500)).toBe(true);
    expect(shouldRecordHeyGenHttpFailure(503)).toBe(true);
  });
});

describe('createHeyGenVideo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits v3/videos with optional callbackUrl and returns videoId', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe(`${HEYGEN_API_URL}/videos`);
      expect(init?.method).toBe('POST');
      const parsed = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(parsed.callback_url).toBe('https://example.com/hook');
      return Response.json({ data: { video_id: 'vid_created_1' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await createHeyGenVideo({
      script: 'Hello world',
      title: 'Intro',
      apiKey: 'key-create-ok',
      userId: 'u-create-ok',
      callbackUrl: 'https://example.com/hook',
    });

    expect(result).toEqual({ videoId: 'vid_created_1' });
    reset('heygen', resolveHeyGenBreakerRef('u-create-ok', 'key-create-ok'));
  });

  it('throws when video_id is missing in response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: {} })));
    await expect(
      createHeyGenVideo({
        script: 'Hello',
        apiKey: 'key-missing-id',
        userId: 'u-missing-id',
      }),
    ).rejects.toThrow('HeyGen: missing video_id in response');
    reset('heygen', resolveHeyGenBreakerRef('u-missing-id', 'key-missing-id'));
  });

  it('does NOT trip circuit breaker on HTTP 401, 402, or 403', async () => {
    const userId = 'u-create-auth-err';
    const apiKey = 'key-create-auth-err';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    for (const status of [401, 402, 403]) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('customer error', { status })),
      );
      for (let i = 0; i < 6; i += 1) {
        await expect(
          createHeyGenVideo({ script: 'Test', apiKey, userId }),
        ).rejects.toThrow(`HeyGen createVideo ${status}`);
      }
      const state = getState('heygen', ref);
      expect(state.state).toBe(CircuitState.CLOSED);
      expect(state.failureCount).toBe(0);
    }
    reset('heygen', ref);
  });

  it('isolates 5xx circuit breaker per user and per apiKey', async () => {
    const refA = resolveHeyGenBreakerRef('u-create-iso-a', 'key-iso-a');
    const refB = resolveHeyGenBreakerRef('u-create-iso-b', 'key-iso-b');
    reset('heygen', refA);
    reset('heygen', refB);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream down', { status: 503 })));
    for (let i = 0; i < 6; i += 1) {
      await expect(
        createHeyGenVideo({ script: 'Test', apiKey: 'key-iso-a', userId: 'u-create-iso-a' }),
      ).rejects.toThrow();
    }
    expect(getState('heygen', refA).state).toBe(CircuitState.OPEN);
    await expect(
      createHeyGenVideo({ script: 'Test', apiKey: 'key-iso-a', userId: 'u-create-iso-a' }),
    ).rejects.toThrow('Circuit breaker open for HeyGen');

    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { video_id: 'vid_user_b' } })));
    const resB = await createHeyGenVideo({
      script: 'Test',
      apiKey: 'key-iso-b',
      userId: 'u-create-iso-b',
    });
    expect(resB).toEqual({ videoId: 'vid_user_b' });

    reset('heygen', refA);
    reset('heygen', refB);
  });

  it('records network errors on scoped breaker and handles unreadable error body', async () => {
    const userId = 'u-create-net';
    const apiKey = 'key-create-net';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('fetch failed');
    }));
    await expect(createHeyGenVideo({ script: 'Test', apiKey, userId })).rejects.toThrow('fetch failed');
    expect(getState('heygen', ref).failureCount).toBe(1);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 429,
        text: async () => {
          throw new Error('stream closed');
        },
      }) as unknown as Response),
    );
    await expect(createHeyGenVideo({ script: 'Test', apiKey, userId })).rejects.toThrow(
      'HeyGen createVideo 429:',
    );
    expect(getState('heygen', ref).failureCount).toBe(2);
    reset('heygen', ref);
  });

  it('sends audio-driven lip-sync payload (audio_url + voice.type=audio, omits voice_id) when audioUrl is provided', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe(`${HEYGEN_API_URL}/videos`);
      const parsed = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(parsed.audio_url).toBe('https://aff.mekongmind.com/api/media/render-asset?token=abc');
      expect(parsed.voice).toEqual({
        type: 'audio',
        audio_url: 'https://aff.mekongmind.com/api/media/render-asset?token=abc',
      });
      expect(parsed.voice_id).toBeUndefined();
      expect(parsed.script).toBeUndefined();
      return Response.json({ data: { video_id: 'vid_audio_lipsync_1' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await createHeyGenVideo({
      script: 'Hook narration',
      apiKey: 'key-audio-ok',
      userId: 'u-audio-ok',
      audioUrl: 'https://aff.mekongmind.com/api/media/render-asset?token=abc',
      voiceId: 'should-not-be-sent',
    });

    expect(result).toEqual({ videoId: 'vid_audio_lipsync_1' });
    reset('heygen', resolveHeyGenBreakerRef('u-audio-ok', 'key-audio-ok'));
  });

  it('rejects data: URIs and non-https audioUrl fail-closed before calling HeyGen', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createHeyGenVideo({
        script: 'Hook',
        apiKey: 'key-audio-bad',
        userId: 'u-audio-bad',
        audioUrl: 'data:audio/mpeg;base64,SUQz',
      }),
    ).rejects.toThrow('HEYGEN_AUDIO_URL_INVALID');

    await expect(
      createHeyGenVideo({
        script: 'Hook',
        apiKey: 'key-audio-bad',
        userId: 'u-audio-bad',
        audioUrl: 'http://cdn.example.com/voice.mp3',
      }),
    ).rejects.toThrow('HEYGEN_AUDIO_URL_INVALID');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('honors explicit strictCustomAvatar: false even when personaId is set (staging persona)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ data: { video_id: 'vid_staging_persona_1' } })),
    );

    const result = await createHeyGenVideo({
      script: 'Hook',
      apiKey: 'key-staging-persona',
      userId: 'u-staging-persona',
      personaId: 'persona_sophia_ai_stack',
      strictCustomAvatar: false,
    });

    expect(result).toEqual({ videoId: 'vid_staging_persona_1' });
    reset('heygen', resolveHeyGenBreakerRef('u-staging-persona', 'key-staging-persona'));
  });
});

describe('pollHeyGenStatus', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('calls v3/videos/{id} (never /v2/video/...) and returns video_url', async () => {
    const calledUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calledUrls.push(url);
        expect((init?.headers as Record<string, string>)['X-Api-Key']).toBe('key-poll-v1');
        return Response.json({
          data: { status: 'completed', video_url: 'https://cdn.heygen.ai/out.mp4' },
        });
      }),
    );

    const url = await pollHeyGenStatus({
      videoId: 'vid/special 123',
      apiKey: 'key-poll-v1',
      userId: 'u-poll-v1',
    });

    expect(url).toBe('https://cdn.heygen.ai/out.mp4');
    expect(calledUrls).toEqual([`${HEYGEN_STATUS_URL}/vid%2Fspecial%20123`]);
    expect(calledUrls[0]).not.toContain('/v2/video/');
    reset('heygen', resolveHeyGenBreakerRef('u-poll-v1', 'key-poll-v1'));
  });

  it('polls across processing -> completed and throws on failed status without tripping breaker', async () => {
    vi.useFakeTimers();
    const userId = 'u-poll-loop';
    const apiKey = 'key-poll-loop';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { status: 'processing' } }))
      .mockResolvedValueOnce(
        Response.json({
          data: { status: 'completed', video_url: 'https://cdn.heygen.ai/done.mp4' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const promise = pollHeyGenStatus({ videoId: 'vid_loop', apiKey, userId, maxWaitMs: 60_000 });
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(promise).resolves.toBe('https://cdn.heygen.ai/done.mp4');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ data: { status: 'failed', error: { message: 'bad script' } } })),
    );
    await expect(
      pollHeyGenStatus({ videoId: 'vid_fail', apiKey, userId, maxWaitMs: 60_000 }),
    ).rejects.toThrow('HeyGen video failed: bad script');
    expect(getState('heygen', ref).failureCount).toBe(0);

    reset('heygen', ref);
  });

  it('throws timeout error when maxWaitMs is exceeded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { status: 'processing' } })));
    await expect(
      pollHeyGenStatus({ videoId: 'vid_timeout', apiKey: 'key-timeout', maxWaitMs: 0 }),
    ).rejects.toThrow('HeyGen video timed out after 0ms');
  });

  it('does NOT trip circuit breaker on HTTP 401, 402, or 403', async () => {
    const userId = 'u-poll-auth';
    const apiKey = 'key-poll-auth';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    for (const status of [401, 402, 403]) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('denied', { status })));
      for (let i = 0; i < 6; i += 1) {
        await expect(
          pollHeyGenStatus({ videoId: 'vid_auth', apiKey, userId }),
        ).rejects.toThrow(`HeyGen status ${status}`);
      }
      expect(getState('heygen', ref).state).toBe(CircuitState.CLOSED);
      expect(getState('heygen', ref).failureCount).toBe(0);
    }

    reset('heygen', ref);
  });

  it('isolates 5xx circuit breaker between two different apiKeys when userId is omitted', async () => {
    const keyA = 'byok-key-poll-A';
    const keyB = 'byok-key-poll-B';
    const refA = resolveHeyGenBreakerRef(undefined, keyA);
    const refB = resolveHeyGenBreakerRef(undefined, keyB);
    reset('heygen', refA);
    reset('heygen', refB);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })));
    for (let i = 0; i < 6; i += 1) {
      await expect(pollHeyGenStatus({ videoId: 'vid_a', apiKey: keyA })).rejects.toThrow();
    }
    expect(getState('heygen', refA).state).toBe(CircuitState.OPEN);
    await expect(pollHeyGenStatus({ videoId: 'vid_a', apiKey: keyA })).rejects.toThrow(
      'Circuit breaker open for HeyGen',
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: { status: 'completed', video_url: 'https://cdn.heygen.ai/key-b.mp4' },
        }),
      ),
    );
    await expect(pollHeyGenStatus({ videoId: 'vid_b', apiKey: keyB })).resolves.toBe(
      'https://cdn.heygen.ai/key-b.mp4',
    );

    reset('heygen', refA);
    reset('heygen', refB);
  });

  it('records network failure on scoped breaker', async () => {
    const userId = 'u-poll-net';
    const apiKey = 'key-poll-net';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    }));
    await expect(pollHeyGenStatus({ videoId: 'vid_net', apiKey, userId })).rejects.toThrow(
      'ECONNREFUSED',
    );
    expect(getState('heygen', ref).failureCount).toBe(1);

    reset('heygen', ref);
  });
});
