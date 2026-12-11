/**
 * Unit tests for createFfmpegSegmentAdapter render pipeline and fetchSafe guards.
 *
 * Mocks node:child_process, node:fs/promises, node:dns, and global fetch so
 * the segment compositing pipeline runs deterministically without spawning
 * external binaries or making network calls.
 *
 * @module tree/video/render/__tests__/ffmpeg-segment-render.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockExecFile = vi.hoisted(() => vi.fn());
const mockLookup = vi.hoisted(() => vi.fn());
const mockMkdtemp = vi.hoisted(() => vi.fn());
const mockWriteFile = vi.hoisted(() => vi.fn());
const mockRm = vi.hoisted(() => vi.fn());

vi.mock('node:child_process', () => ({
  default: { execFile: mockExecFile },
  execFile: mockExecFile,
}));

vi.mock('node:dns', () => ({
  default: { lookup: mockLookup },
  lookup: mockLookup,
}));

vi.mock('node:fs/promises', () => ({
  default: { mkdtemp: mockMkdtemp, writeFile: mockWriteFile, rm: mockRm },
  mkdtemp: mockMkdtemp,
  writeFile: mockWriteFile,
  rm: mockRm,
}));

import { createFfmpegSegmentAdapter } from '../ffmpeg';
import {
  EdgeRuntimeUnsupportedError,
  _setForceEdgeRuntimeForTest,
} from '@/seed/runtime/node-process-guard';
import type { VideoTimelineScene } from '@/seed/types/video-timeline-schema';

function makeScene(overrides: Partial<VideoTimelineScene> = {}): VideoTimelineScene {
  return {
    sceneId: 'scene-1',
    startFrame: 0,
    durationInFrames: 90,
    assetUrl: null,
    backgroundHex: '#090A10',
    ...overrides,
  } as VideoTimelineScene;
}

describe('createFfmpegSegmentAdapter', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', mockFetch);
    mockMkdtemp.mockResolvedValue('/tmp/sophia-seg-test');
    mockWriteFile.mockResolvedValue(undefined);
    mockRm.mockResolvedValue(undefined);
    mockLookup.mockImplementation(
      (
        _host: string,
        _opts: unknown,
        cb: (err: Error | null, addrs: Array<{ address: string }>) => void,
      ) => {
        cb(null, [{ address: '93.184.216.34' }]);
      },
    );
    mockExecFile.mockImplementation(
      (
        cmd: string,
        args: string[],
        cb: (err: Error | null, result?: { stdout: string; stderr: string }) => void,
      ) => {
        if (cmd === 'ffprobe' && args.includes('-select_streams')) {
          cb(null, { stdout: JSON.stringify({ streams: [] }), stderr: '' });
          return;
        }
        if (cmd === 'ffprobe') {
          cb(null, { stdout: JSON.stringify({ format: { duration: '3.0' } }), stderr: '' });
          return;
        }
        cb(null, { stdout: '', stderr: '' });
      },
    );
  });

  it('renders solid-color segment with captions, disclosure, and uploadSegment', async () => {
    const uploadSegment = vi.fn().mockResolvedValue('https://cdn.example.com/seg-1.mp4');
    const adapter = createFfmpegSegmentAdapter({
      fps: 30,
      width: 1080,
      height: 1920,
      captions: [
        { id: 'c1', text: '@leading-at caption', startSec: 0, endSec: 2.5 },
        { id: 'c2', text: 'out of range', startSec: 10, endSec: 12 },
      ],
      branding: {
        primaryColorHex: '#FFFFFF',
        accentColorHex: '#000000',
        watermarkText: 'brand',
      },
      renderDisclosure: true,
      uploadSegment,
    });

    const result = await adapter.renderSceneSegment!(makeScene(), 'abcdef1234567890', 'hyperframes');

    expect(result.segmentUrl).toBe('https://cdn.example.com/seg-1.mp4');
    expect(uploadSegment).toHaveBeenCalledTimes(1);
    expect(mockRm).toHaveBeenCalledWith('/tmp/sophia-seg-test', { recursive: true, force: true });
  });

  it('downloads image asset and formats artifactBaseUrl when uploadSegment is omitted', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    });

    const adapter = createFfmpegSegmentAdapter({
      fps: 30,
      width: 1080,
      height: 1920,
      artifactBaseUrl: 'https://artifacts.example.com/',
      renderDisclosure: false,
    });

    const result = await adapter.renderSceneSegment!(
      makeScene({ assetUrl: 'https://cdn.example.com/photo.png' }),
      'abcdef1234567890',
      'remotion',
    );

    expect(result.segmentUrl).toContain('https://artifacts.example.com/orgs/default/segments/scene-1-abcdef123456.mp4');
    expect(mockWriteFile).toHaveBeenCalledTimes(1);
  });

  it('handles video asset looping and audio extraction + muxing', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      arrayBuffer: async () => new Uint8Array([4, 5, 6]).buffer,
    });
    mockExecFile.mockImplementation(
      (
        cmd: string,
        args: string[],
        cb: (err: Error | null, result?: { stdout: string; stderr: string }) => void,
      ) => {
        if (cmd === 'ffprobe' && args.includes('-select_streams')) {
          cb(null, { stdout: JSON.stringify({ streams: [{ codec_type: 'video' }] }), stderr: '' });
          return;
        }
        if (cmd === 'ffprobe') {
          cb(null, { stdout: JSON.stringify({ format: { duration: '1.5' } }), stderr: '' });
          return;
        }
        cb(null, { stdout: '', stderr: '' });
      },
    );

    const adapter = createFfmpegSegmentAdapter({
      fps: 30,
      width: 1080,
      height: 1920,
      audioTrackUrl: 'https://cdn.example.com/voice.mp3',
      renderDisclosure: false,
    });

    const result = await adapter.renderSceneSegment!(
      makeScene({ assetUrl: 'https://cdn.example.com/clip.mp4' }),
      'fedcba9876543210',
      'hyperframes',
    );

    expect(result.segmentUrl).toContain('/tmp/sophia-seg-test/');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('rejects HTTP redirect responses without following them', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 302,
      headers: new Headers({ location: 'https://cdn.example.com/other.png' }),
    });

    const adapter = createFfmpegSegmentAdapter({
      fps: 30,
      width: 1080,
      height: 1920,
      renderDisclosure: false,
    });

    await expect(
      adapter.renderSceneSegment!(
        makeScene({ assetUrl: 'https://cdn.example.com/redirect.png' }),
        '1234567890abcdef',
        'hyperframes',
      ),
    ).rejects.toThrow(/redirect not followed/i);
  });

  it('rejects redirect to blocked/invalid URL and non-ok HTTP responses', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: new Headers({ location: 'file:///etc/passwd' }),
    });

    const adapter = createFfmpegSegmentAdapter({
      fps: 30,
      width: 1080,
      height: 1920,
      renderDisclosure: false,
    });

    await expect(
      adapter.renderSceneSegment!(
        makeScene({ assetUrl: 'https://cdn.example.com/evil-redirect.png' }),
        '1234567890abcdef',
        'hyperframes',
      ),
    ).rejects.toThrow(/blocked or invalid URL rejected/i);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      headers: new Headers(),
    });

    await expect(
      adapter.renderSceneSegment!(
        makeScene({ assetUrl: 'https://cdn.example.com/missing.png' }),
        '1234567890abcdef',
        'hyperframes',
      ),
    ).rejects.toThrow(/HTTP 404/);
  });

  it('fails closed with EdgeRuntimeUnsupportedError on Cloudflare Workers runtime', async () => {
    _setForceEdgeRuntimeForTest(true);
    try {
      const adapter = createFfmpegSegmentAdapter({
        fps: 30,
        width: 1080,
        height: 1920,
        renderDisclosure: false,
      });
      await expect(
        adapter.renderSceneSegment!(makeScene(), '1234567890abcdef', 'hyperframes'),
      ).rejects.toBeInstanceOf(EdgeRuntimeUnsupportedError);
    } finally {
      _setForceEdgeRuntimeForTest(null);
    }
  });
});
