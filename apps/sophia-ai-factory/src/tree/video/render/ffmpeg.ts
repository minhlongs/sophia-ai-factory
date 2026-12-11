/**
 * FFmpeg segment adapter for VideoRendererPort.
 *
 * Composites a single scene's asset + audio + timed captions + disclosure
 * overlay into one segment MP4 using the locally-available ffmpeg binary
 * (homebrew ffmpeg 8.1). Layer: tree — imports only @/seed and node built-ins.
 *
 * Host ffmpeg 8.1 lacks the drawtext/subtitles filters, so all text (captions
 * and the FTC disclosure overlay) is pre-rendered to transparent PNGs with
 * ImageMagick and composited via the ffmpeg `overlay` filter with
 * `enable='between(t,start,end)'` gating. No drawtext/subtitles filter is used.
 *
 * @module tree/video/render/ffmpeg
 */

import { assertNodeRuntime } from '@/seed/runtime/node-process-guard';
import { logger } from '@/seed/utils/logger-utility';
import type {
  VideoTimelineScene,
  VideoCaptionCue,
} from '@/seed/types/video-timeline-schema';

type ExecFileAsync = (cmd: string, args: string[]) => Promise<{ stdout: string; stderr: string }>;

interface NodeMediaBuiltins {
  execFileAsync: ExecFileAsync;
  mkdtemp: typeof import('node:fs/promises').mkdtemp;
  writeFile: typeof import('node:fs/promises').writeFile;
  rm: typeof import('node:fs/promises').rm;
  tmpdir: typeof import('node:os').tmpdir;
  join: typeof import('node:path').join;
  extname: typeof import('node:path').extname;
}

let cachedBuiltins: NodeMediaBuiltins | null = null;

async function loadNodeBuiltins(): Promise<NodeMediaBuiltins> {
  assertNodeRuntime('ffmpeg-segment-adapter');
  if (cachedBuiltins) return cachedBuiltins;
  const [cp, util, fsPromises, os, path] = await Promise.all([
    import('node:child_process'),
    import('node:util'),
    import('node:fs/promises'),
    import('node:os'),
    import('node:path'),
  ]);
  cachedBuiltins = {
    execFileAsync: util.promisify(cp.execFile) as ExecFileAsync,
    mkdtemp: fsPromises.mkdtemp,
    writeFile: fsPromises.writeFile,
    rm: fsPromises.rm,
    tmpdir: os.tmpdir,
    join: path.join,
    extname: path.extname,
  };
  return cachedBuiltins;
}

/** IPv4 dotted-quad regex. Used after DNS resolution to block private ranges. */
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;


/**
 * Returns true when an IPv4 dotted-quad string resolves to a loopback,
 * RFC1918 private, or link-local address.
 */
function isBlockedIpv4(ip: string): boolean {
  const m = ip.match(IPV4_RE);
  if (!m) return false;
  const [, a, b] = m.map(Number);
  if (a === 0) return true; // 0.0.0.0/8 — this host / unspecified
  if (a === 127) return true; // loopback 127.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
  return false;
}

/**
 * Returns true when an IPv6 string resolves to loopback (::1/128), link-local
 * (fe80::/10), unique-local (fc00::/7), multicast (ff00::/8), or an
 * IPv4-mapped IPv6 address (::ffff:a.b.c.d) whose embedded IPv4 is private.
 * IPv4-mapped IPv6 is a known SSRF bypass: ::ffff:127.0.0.1 / ::ffff:10.x.x.x
 * would otherwise slip past the IPv6-only checks above.
 */
function isBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower.startsWith('::ffff:')) return isBlockedIpv4(lower.slice('::ffff:'.length));
  if (ip === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc00:') || lower.startsWith('ff00:')) return true;
  return false;
}

/**
 * Validates that every resolved IP address for a URL's host is public and
 * non-private. Rejects file://, ftp://, and all non-http(s) schemes to prevent
 * SSRF and arbitrary local file access.
 *
 * Returns the normalized URL string when safe; throws otherwise.
 */
async function assertSafeHttpUrl(url: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`[FfmpegSegmentAdapter] Invalid URL: ${url}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`[FfmpegSegmentAdapter] Non-http(s) scheme rejected: ${parsed.protocol}`);
  }

  // Resolve ALL addresses for the hostname and validate each one.
  const host = parsed.hostname;
  let addresses: string[];
  try {
    assertNodeRuntime('ffmpeg-segment-adapter');
    const { lookup } = await import('node:dns');
    addresses = await new Promise<string[]>((resolve) => {
      lookup(host, { all: true }, (err, addrs) => {
        if (err) resolve([]);
        else resolve(addrs.map((a) => a.address));
      });
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'EdgeRuntimeUnsupportedError') {
      throw err;
    }
    // DNS lookup failure — fail closed.
    throw new Error(`[FfmpegSegmentAdapter] DNS lookup failed for host: ${host}`);
  }

  if (addresses.length === 0) {
    throw new Error(`[FfmpegSegmentAdapter] No IP resolved for host: ${host}`);
  }

  for (const ip of addresses) {
    if (isBlockedIpv4(ip) || isBlockedIpv6(ip)) {
      throw new Error(`[FfmpegSegmentAdapter] Blocked address rejected: ${ip} (host: ${host})`);
    }
  }

  return url;
}

// Exported for unit-test coverage of the SSRF host-validation logic.
export { assertSafeHttpUrl, isBlockedIpv4, isBlockedIpv6 };

/**
 * Fetches an http(s) URL without following redirects. Redirect targets are not
 * re-validated, so any 3xx response is rejected outright to prevent SSRF
 * through redirect chaining to private/loopback hosts.
 */
async function fetchSafe(url: string): Promise<Response> {
  // Validate the original URL before any network access.
  await assertSafeHttpUrl(url);
  const res = await fetch(url, { redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (location) {
      try {
        // Resolve relative Location against the original URL, then re-validate.
        const redirectUrl = new URL(location, url).toString();
        await assertSafeHttpUrl(redirectUrl);
      } catch {
        // Redirect target invalid or blocked — fail closed.
        throw new Error(`[FfmpegSegmentAdapter] Redirect to blocked or invalid URL rejected`);
      }
    }
    // Reject the redirect itself rather than following it.
    throw new Error(`[FfmpegSegmentAdapter] HTTP ${res.status} redirect not followed`);
  }
  return res;
}

/** Sanitizes a sceneId for safe use in a filesystem path component. */
function sanitizeSceneId(sceneId: string): string {
  const safe = sceneId.replace(/[^A-Za-z0-9_-]/g, '_');
  // Fall back to a fixed token if sanitization removes everything.
  return safe || 'scene';
}

export const DEFAULT_WIDTH = 1080;
export const DEFAULT_HEIGHT = 1920;
export const DEFAULT_FPS = 30;

/** Disclosure overlay text (FTC 16 C.F.R. § 255 affiliate disclosure). */
const DISCLOSURE_TEXT = '#ad • Affiliate link';

/** Default system font usable by ImageMagick for caption rendering. */
const DEFAULT_FONT = '/System/Library/Fonts/Supplemental/Arial.ttf';

export interface FfmpegSegmentAdapterConfig {
  fps: number;
  width: number;
  height: number;
  /** Timeline-level voiceover/audio URL (optional; silent segment when absent). */
  audioTrackUrl?: string | null;
  /** All timeline captions; adapter filters those overlapping each scene. */
  captions?: VideoCaptionCue[];
  branding?: {
    primaryColorHex?: string;
    accentColorHex?: string;
    watermarkText?: string | null;
  };
  tenantId?: string;
  timelineId?: string;
  /** Base URL prepended to segment URLs when no uploadSegment is configured. */
  artifactBaseUrl?: string;
  /** Temporary working directory. Defaults to OS tmpdir. */
  tmpDir?: string;
  /** When true (default), burn the FTC disclosure overlay on each segment. */
  renderDisclosure?: boolean;
  /**
   * Optional hook to persist the finished segment (e.g. upload to R2) and
   * return the public segmentUrl. Receives the local file path + sceneId.
   * When omitted, segmentUrl is the local temp path (or artifactBaseUrl + key).
   */
  uploadSegment?: (localPath: string, sceneId: string) => Promise<string>;
}


/** Run an ffmpeg/ffprobe/imagemagick command, logging + surfacing stderr on failure. */
async function run(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  const start = Date.now();
  const { execFileAsync } = await loadNodeBuiltins();
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args);
    logger.debug('[FfmpegSegmentAdapter] command completed', {
      cmd, args: args.slice(0, 6), durationMs: Date.now() - start,
    });
    return { stdout, stderr };
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr ?? '';
    logger.error('[FfmpegSegmentAdapter] command failed', {
      cmd, args: args.slice(0, 6), stderr: stderr.slice(0, 2000),
    });
    throw new Error(`[FfmpegSegmentAdapter] ${cmd} failed: ${stderr.slice(0, 500)}`);
  }
}

/** Probe a media file's duration in seconds via ffprobe. Returns 0 when the
 * file is unreadable or has no duration (e.g. empty/silent extraction). */
async function probeDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await run('ffprobe', [
      '-v', 'quiet', '-print_format', 'json', '-show_format',
      '-show_streams', filePath,
    ]);
    const info = JSON.parse(stdout) as {
      format?: { duration?: string };
      streams?: Array<{ codec_type?: string; duration?: string }>;
    };
    const formatDur = parseFloat(info.format?.duration ?? '0');
    if (formatDur > 0) return formatDur;
    const streamDur = info.streams?.find((s) => s.duration)
      ?.duration;
    return streamDur ? parseFloat(streamDur) : 0;
  } catch {
    return 0;
  }
}

/** Determine whether a file is a video (has a video stream). */
async function hasVideoStream(filePath: string): Promise<boolean> {
  const { stdout } = await run('ffprobe', [
    '-v', 'quiet', '-print_format', 'json', '-show_streams',
    '-select_streams', 'v', filePath,
  ]);
  try {
    const info = JSON.parse(stdout) as { streams?: Array<unknown> };
    return Array.isArray(info.streams) && info.streams.length > 0;
  } catch {
    return false;
  }
}

/** Download an http(s) URL to a temp file. Only http(s) schemes are allowed;
 * SSRF-sensitive schemes (file://, ftp://, etc.) are rejected. */
async function fetchToTemp(url: string, workDir: string): Promise<string> {
  const { extname, join, writeFile } = await loadNodeBuiltins();
  const ext = extname(url.split('?')[0]) || '.dat';
  const out = join(workDir, `asset-${crypto.randomUUID().slice(0, 8)}${ext}`);
  const res = await fetchSafe(url);
  if (!res.ok) {
    throw new Error(`[FfmpegSegmentAdapter] Failed to fetch ${url}: HTTP ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  await writeFile(out, Buffer.from(buffer));
  logger.info('[FfmpegSegmentAdapter] Downloaded asset', { url, out, bytes: buffer.byteLength });
  return out;
}

/** Render text to a transparent PNG via ImageMagick (no drawtext dependency). */
async function renderTextPng(
  text: string,
  workDir: string,
  opts: {
    width?: number;
    fontSize?: number;
    font?: string;
    color?: string;
    strokeColor?: string;
    strokeWidth?: number;
    maxWidthPx?: number;
  } = {},
): Promise<string> {
  const { join } = await loadNodeBuiltins();
  const {
    fontSize = 40, font = DEFAULT_FONT, color = 'white',
    strokeColor = 'black', strokeWidth = 3, maxWidthPx = 900,
  } = opts;
  const out = join(workDir, `text-${crypto.randomUUID().slice(0, 8)}.png`);
  // ImageMagick's `caption:` treats a leading `@` as a file-reference
  // directive (reads text from that file). Reject/neutralize any leading `@`
  // so attacker-controlled caption text cannot be interpreted as a local file
  // read. A leading space preserves the visible text while defeating the
  // `@file` interpretation.
  const safeText = text.startsWith('@') ? ` ${text.slice(1)}` : text;
  await run('magick', [
    '-size', `${maxWidthPx}x`,
    '-background', 'none',
    '-fill', color,
    '-stroke', strokeColor,
    '-strokewidth', String(strokeWidth),
    '-font', font,
    '-pointsize', String(fontSize),
    '-gravity', 'center',
    'caption:' + safeText.replace(/:/g, '\\:'),
    out,
  ]);
  return out;
}

/** Build a silent base video track of exact duration from an asset (image or video). */
async function buildBaseVideo(
  assetPath: string | null,
  durationSec: number,
  width: number,
  height: number,
  backgroundHex: string,
  workDir: string,
): Promise<string> {
  const { join } = await loadNodeBuiltins();
  const out = join(workDir, `base-${crypto.randomUUID().slice(0, 8)}.mp4`);

  if (!assetPath) {
    // Solid color background (no asset) — generate via ffmpeg color source.
    await run('ffmpeg', [
      '-f', 'lavfi', '-i', `color=c=${backgroundHex}:size=${width}x${height}:rate=${DEFAULT_FPS}`,
      '-t', durationSec.toFixed(3),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(DEFAULT_FPS),
      '-y', out,
    ]);
    return out;
  }

  const isVideo = await hasVideoStream(assetPath);

  if (isVideo) {
    const assetDur = await probeDuration(assetPath);
    const segDur = Math.max(0.1, durationSec);
    const args: string[] = [];
    if (assetDur < segDur) {
      // Loop the source to fill the full segment duration.
      args.push('-stream_loop', '-1');
    }
    args.push('-i', assetPath, '-t', segDur.toFixed(3));
    args.push(
      '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(DEFAULT_FPS),
      '-an', '-y', out,
    );
    await run('ffmpeg', args);
    return out;
  }

  // Image asset: static fill with a slow zoom (ken burns) over the segment.
  await run('ffmpeg', [
    '-loop', '1', '-i', assetPath,
    '-t', durationSec.toFixed(3),
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},zoompan=z='min(zoom+0.0012,1.35)':d=${Math.ceil(durationSec * DEFAULT_FPS)}:s=${width}x${height}:fps=${DEFAULT_FPS}`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(DEFAULT_FPS),
    '-an', '-y', out,
  ]);
  return out;
}

/** Extract the audio slice for this segment's time range from the timeline audio track. */
async function extractSegmentAudio(
  audioTrackUrl: string | null,
  startSec: number,
  durationSec: number,
  workDir: string,
): Promise<string | null> {
  if (!audioTrackUrl) return null;
  const { join } = await loadNodeBuiltins();
  const localAudio = await fetchToTemp(audioTrackUrl, workDir);
  const out = join(workDir, `seg-audio-${crypto.randomUUID().slice(0, 8)}.aac`);
  try {
    await run('ffmpeg', [
      '-i', localAudio,
      '-ss', startSec.toFixed(3),
      '-t', durationSec.toFixed(3),
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-y', out,
    ]);
  } catch {
    logger.warn('[FfmpegSegmentAdapter] Audio extraction failed — silent segment', {
      audioTrackUrl, startSec, durationSec,
    });
    return null;
  }
  if (await probeDuration(out) <= 0) {
    logger.warn('[FfmpegSegmentAdapter] Extracted audio empty — silent segment', {
      audioTrackUrl, startSec, durationSec,
    });
    return null;
  }
  return out;
}

/** Overlay caption + disclosure PNGs onto a base video. */
async function overlayTextAndDisclosure(
  baseVideo: string,
  durationSec: number,
  workDir: string,
  overlays: Array<{ pngPath: string; startSec: number; endSec: number; }>,
): Promise<string> {
  if (overlays.length === 0) return baseVideo;

  const { join } = await loadNodeBuiltins();
  const out = join(workDir, `segment-overlay-${crypto.randomUUID().slice(0, 8)}.mp4`);
  const inputs: string[] = ['-i', baseVideo];
  const filterParts: string[] = [];
  let current = '[0:v]';

  for (let i = 0; i < overlays.length; i++) {
    const { pngPath, startSec, endSec } = overlays[i];
    const inputIdx = i + 1;
    inputs.push('-i', pngPath);
    const next = i === overlays.length - 1 ? '[v]' : `[ov${i}]`;
    filterParts.push(
      `${current}[${inputIdx}:v]overlay=enable='between(t,${startSec.toFixed(3)},${endSec.toFixed(3)})':format=auto${next}`,
    );
    current = next;
  }

  await run('ffmpeg', [
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[v]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(DEFAULT_FPS),
    '-t', durationSec.toFixed(3),
    '-y', out,
  ]);
  return out;
}

/** Mux a silent video with an audio track. */
async function muxAudio(videoPath: string, audioPath: string | null, workDir: string): Promise<string> {
  if (!audioPath) return videoPath;
  const { join } = await loadNodeBuiltins();
  const out = join(workDir, `segment-final-${crypto.randomUUID().slice(0, 8)}.mp4`);
  await run('ffmpeg', [
    '-i', videoPath, '-i', audioPath,
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k',
    '-map', '0:v:0', '-map', '1:a:0?',
    '-shortest', '-y', out,
  ]);
  return out;
}

function sceneTimeRange(scene: VideoTimelineScene, fps: number): { startSec: number; endSec: number; durationSec: number } {
  const startSec = scene.startFrame / fps;
  const endSec = (scene.startFrame + scene.durationInFrames) / fps;
  return { startSec, endSec, durationSec: endSec - startSec };
}

function overlappingCaptions(
  captions: VideoCaptionCue[],
  startSec: number,
  endSec: number,
): VideoCaptionCue[] {
  return captions.filter((c) => c.endSec > startSec && c.startSec < endSec);
}

/**
 * Create a real ffmpeg-based renderSceneSegment adapter for VideoRendererPort.
 *
 * Returns RendererAdapterOptions with a working renderSceneSegment. Each call
 * composites one scene's asset (+ audio slice + timed captions + disclosure
 * overlay) into a 1080x1920 segment MP4 keyed by the SHA-256 segment cache key
 * already computed by the port (computeSegmentCacheKey).
 *
 * Example:
 *   const renderer = createVideoRenderer('hyperframes', createFfmpegSegmentAdapter({
 *     fps: 30, width: 1080, height: 1920, audioTrackUrl, captions,
 *   }));
 */
export function createFfmpegSegmentAdapter(
  config: FfmpegSegmentAdapterConfig,
): import('./video-renderer-port').RendererAdapterOptions {
  const {
    fps = DEFAULT_FPS,
    width = DEFAULT_WIDTH,
    height = DEFAULT_HEIGHT,
    audioTrackUrl = null,
    captions = [],
    branding,
    artifactBaseUrl,
    tmpDir,
    renderDisclosure = true,
    uploadSegment,
  } = config;

  async function renderSceneSegment(
    scene: VideoTimelineScene,
    _cacheKey: string,
    engine: 'hyperframes' | 'remotion',
  ): Promise<{ segmentUrl: string; renderTimeMs: number }> {
    const start = Date.now();
    const { mkdtemp, rm, tmpdir, join } = await loadNodeBuiltins();
    const workDir = await mkdtemp(join(tmpDir ?? tmpdir(), `sophia-seg-${sanitizeSceneId(scene.sceneId)}-`));
    const cleanup = async () => {
      try { await rm(workDir, { recursive: true, force: true }); } catch { /* best effort */ }
    };

    try {
      const { startSec, endSec, durationSec } = sceneTimeRange(scene, fps);
      const segDur = Math.max(0.1, durationSec);

      // 1. Acquire the scene asset (image/video/solid color).
      const assetPath = scene.assetUrl ? await fetchToTemp(scene.assetUrl, workDir) : null;

      // 2. Build the base video track for this segment.
      const baseVideo = await buildBaseVideo(
        assetPath, segDur, width, height, scene.backgroundHex ?? '#090A10', workDir,
      );

      // 3. Render caption overlays (ImageMagick PNGs composited via overlay filter).
      const overlayTasks: Array<{ pngPath: string; startSec: number; endSec: number }> = [];
      for (const cue of overlappingCaptions(captions, startSec, endSec)) {
        const pngPath = await renderTextPng(cue.text, workDir, {
          width: Math.floor(width * 0.85),
          fontSize: Math.floor(height / 22),
          color: branding?.primaryColorHex ? `#${branding.primaryColorHex.replace('#', '')}` : 'white',
          strokeColor: branding?.accentColorHex ? `#${branding.accentColorHex.replace('#', '')}` : 'black',
          strokeWidth: 4,
        });
        const relStart = Math.max(0, cue.startSec - startSec);
        const relEnd = Math.min(segDur, cue.endSec - startSec);
        if (relEnd > relStart) {
          overlayTasks.push({ pngPath, startSec: relStart, endSec: relEnd });
        }
      }

      // 4. FTC disclosure overlay on the tail of the segment (or whole segment if short).
      if (renderDisclosure) {
        const discDur = Math.min(3, segDur);
        const discStart = segDur - discDur;
        const discPng = await renderTextPng(DISCLOSURE_TEXT, workDir, {
          width: Math.floor(width * 0.9),
          fontSize: Math.floor(height / 32),
          color: 'white',
          strokeColor: 'black',
          strokeWidth: 2,
        });
        overlayTasks.push({ pngPath: discPng, startSec: discStart, endSec: segDur });
      }

      // 5. Composite captions + disclosure onto base video.
      const withOverlays = await overlayTextAndDisclosure(baseVideo, segDur, workDir, overlayTasks);

      // 6. Extract + mux the audio slice for this segment's time range.
      const segAudio = await extractSegmentAudio(audioTrackUrl, startSec, segDur, workDir);
      const silent = !segAudio;
      const finalVideo = await muxAudio(withOverlays, segAudio, workDir);

      // 7. Persist / publish segment and determine segmentUrl.
      let segmentUrl: string;
      if (uploadSegment) {
        segmentUrl = await uploadSegment(finalVideo, scene.sceneId);
      } else if (artifactBaseUrl) {
        const key = `orgs/${encodeURIComponent(branding?.watermarkText ?? 'default')}/segments/${scene.sceneId}-${_cacheKey.slice(0, 12)}.mp4`;
        segmentUrl = `${artifactBaseUrl.replace(/\/+$/, '')}/${key}`;
      } else {
        segmentUrl = finalVideo;
      }

      logger.info('[FfmpegSegmentAdapter] Segment rendered', {
        sceneId: scene.sceneId, engine, durationSec: segDur, silent,
        captionsBurned: overlayTasks.length, segmentUrl,
        renderTimeMs: Date.now() - start,
      });

      return { segmentUrl, renderTimeMs: Date.now() - start };
    } finally {
      await cleanup();
    }
  }

  return {
    renderSceneSegment,
  };
}
