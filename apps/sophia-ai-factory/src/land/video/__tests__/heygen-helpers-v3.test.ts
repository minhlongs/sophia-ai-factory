import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHeyGenVideo } from '../heygen-helpers';
import {
  createHeyGenVideo as createTemplateHeyGenVideo,
  resetDefaultHeyGenLookCache,
  HEYGEN_LOOKS_URL,
  isPortraitHeyGenLook,
  resolveDefaultHeyGenLook,
} from '../templates/heygen-helpers';
import { submitPilotHeyGenByokVideo } from '@/land/first-value/pilot-heygen-byok-client';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('land/video/heygen-helpers (v3 + look_id self-healing)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('heygen');
    resetDefaultHeyGenLookCache();
  });

  it('submits v3 /v3/videos payload and returns videoId', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { video_id: 'v3_job_1' } }), { status: 200 }),
    );

    const result = await createHeyGenVideo({
      apiKey: 'hg-v3-key',
      script: 'Short affiliate pitch',
      title: 'Test v3',
    });

    expect(result.videoId).toBe('v3_job_1');
    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe('https://api.heygen.com/v3/videos');
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.type).toBe('avatar');
    expect(body.resolution).toBe('1080p');
    expect(body.aspect_ratio).toBe('16:9');
  });

  it('self-heals on 404 avatar_not_found by resolving a public look_id and caching it', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'avatar_not_found' } }), { status: 404 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 'lk_live_public_1', default_voice_id: 'voice_live_1', supported_api_engines: ['heygen-avatar-6'] }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'v3_healed_1' } }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'v3_cached_2' } }), { status: 200 }),
      );

    const first = await createTemplateHeyGenVideo({
      apiKey: 'hg-heal-key',
      script: 'Hello healed world',
      userId: 'u-heal-1',
    });
    expect(first.videoId).toBe('v3_healed_1');
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(HEYGEN_LOOKS_URL);
    const retryBody = JSON.parse(String(fetchSpy.mock.calls[2]?.[1]?.body)) as Record<string, unknown>;
    expect(retryBody.avatar_id).toBe('lk_live_public_1');
    expect(retryBody.voice_id).toBe('voice_live_1');
    expect(retryBody.engine).toEqual({ type: 'heygen-avatar-6' });

    // Second call reuses cached look_id + engine without hitting /v3/avatars/looks again
    const second = await createTemplateHeyGenVideo({
      apiKey: 'hg-heal-key',
      script: 'Second video',
      userId: 'u-heal-1',
    });
    expect(second.videoId).toBe('v3_cached_2');
    const cachedBody = JSON.parse(String(fetchSpy.mock.calls[3]?.[1]?.body)) as Record<string, unknown>;
    expect(cachedBody.avatar_id).toBe('lk_live_public_1');
    expect(cachedBody.engine).toEqual({ type: 'heygen-avatar-6' });
  });

  it('self-heals on 404 in land/video/heygen-helpers and pilot-heygen-byok-client', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ id: 'lk_video_heal', default_voice_id: 'v_heal' }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'vid_heal_ok' } }), { status: 200 }),
      );

    const res = await createHeyGenVideo({
      apiKey: 'hg-v3-heal',
      script: 'Healed video helper',
      title: 'Healed',
    });
    expect(res.videoId).toBe('vid_heal_ok');

    resetDefaultHeyGenLookCache();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ id: 'lk_pilot_heal', default_voice_id: 'v_pilot' }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'pilot_heal_ok' } }), { status: 200 }),
      );

    const pilot = await submitPilotHeyGenByokVideo({
      userId: 'u-pilot-heal',
      apiKey: 'hg-pilot-heal',
      script: 'Pilot healed script',
      title: 'Pilot Healed',
    });
    expect(pilot.videoId).toBe('pilot_heal_ok');
  });

  it('retries resolveDefaultHeyGenLook once on transient 503 before succeeding', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'avatar_not_found' } }), { status: 404 }),
      )
      .mockResolvedValueOnce(new Response('upstream error', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 'lk_retry_ok', default_voice_id: 'voice_retry_ok' }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'v3_retry_ok' } }), { status: 200 }),
      );

    const res = await createTemplateHeyGenVideo({
      apiKey: 'hg-retry-key',
      script: 'Retry look lookup',
      userId: 'u-retry-1',
    });
    expect(res.videoId).toBe('v3_retry_ok');
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(HEYGEN_LOOKS_URL);
    expect(fetchSpy.mock.calls[2]?.[0]).toBe(HEYGEN_LOOKS_URL);
  });

  it('throws retryable 503 when look lookup exhausts all attempts on network errors', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'avatar_not_found' } }), { status: 404 }),
      )
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockRejectedValueOnce('string rejection');

    await expect(
      createTemplateHeyGenVideo({
        apiKey: 'hg-fail-key',
        script: 'Should throw 503',
        userId: 'u-fail-1',
      }),
    ).rejects.toThrow(/temporarily unavailable \(503\)/);
  });

  it('skips empty looks payload and picks look without default_voice_id on retry', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'avatar_not_found' } }), { status: 404 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: null }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ id: 'lk_no_voice_only', default_voice_id: null }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'v3_no_voice_ok' } }), { status: 200 }),
      );

    const res = await createTemplateHeyGenVideo({
      apiKey: 'hg-novoice-key',
      script: 'No default voice look',
      userId: 'u-novoice-1',
    });
    expect(res.videoId).toBe('v3_no_voice_ok');
  });

  it('strictly filters for portrait 9:16 looks and rejects horizontal 16:9 looks', async () => {
    expect(isPortraitHeyGenLook({ image_width: 1920, image_height: 1080 })).toBe(false);
    expect(isPortraitHeyGenLook({ image_width: 1080, image_height: 1920 })).toBe(true);
    expect(isPortraitHeyGenLook({ preferred_orientation: 'vertical' })).toBe(true);
    expect(isPortraitHeyGenLook({ preferred_orientation: 'horizontal' })).toBe(false);
    expect(isPortraitHeyGenLook({ aspect_ratio: '9:16' })).toBe(true);
    expect(isPortraitHeyGenLook({ id: 'lk_unknown' })).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            { id: 'lk_horiz_1', image_width: 1920, image_height: 1080, default_voice_id: 'v1' },
            {
              id: 'lk_vert_1',
              image_width: 1080,
              image_height: 1920,
              default_voice_id: 'v2',
              preview_image_url: 'https://files.heygen.ai/portrait.png',
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const picked = await resolveDefaultHeyGenLook('hg-vert-key', '9:16');
    expect(picked?.avatarId).toBe('lk_vert_1');
    expect(picked?.previewImageUrl).toBe('https://files.heygen.ai/portrait.png');
  });

  it('returns null on 9:16 when HeyGen only has horizontal 16:9 public looks', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [
            { id: 'lk_horiz_only', image_width: 1920, image_height: 1080, default_voice_id: 'v1' },
          ],
        }),
        { status: 200 },
      ),
    );
    const picked = await resolveDefaultHeyGenLook('hg-horiz-only-key', '9:16');
    expect(picked).toBeNull();
  });

  it('overrides pre-populated avatar_iv engine with cached portrait look engine (e.g. heygen-avatar-6)', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: 'lk_avatar6_portrait',
                image_width: 1080,
                image_height: 1920,
                default_voice_id: 'v_port',
                supported_api_engines: ['heygen-avatar-6'],
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { video_id: 'vid_avatar6_ok' } }), { status: 200 }),
      );

    await resolveDefaultHeyGenLook('hg-avatar6-key', '9:16');
    const created = await createTemplateHeyGenVideo({
      script: 'Short hook',
      apiKey: 'hg-avatar6-key',
      aspectRatio: '9:16',
      useAvatarIv: true,
      avatarIvPreset: 'ugc_hook',
    });

    expect(created.videoId).toBe('vid_avatar6_ok');
    const submitInit = fetchSpy.mock.calls[1]?.[1] as RequestInit;
    const body = JSON.parse(String(submitInit.body)) as Record<string, unknown>;
    expect(body.avatar_id).toBe('lk_avatar6_portrait');
    expect(body.engine).toEqual({ type: 'heygen-avatar-6' });
    expect(body.motion_prompt).toBeUndefined();
    expect(body.expressiveness).toBeUndefined();
  });
});
