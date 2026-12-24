/**
 * FCPXML 1.10 Vertical Multi-Lane Exporter (`1080x1920`, `30p`)
 *
 * Standards-compliant FCPXML 1.10 DTD output for DaVinci Resolve, Final Cut Pro,
 * and Adobe Premiere Pro:
 * - `<asset>` uses child `<media-rep kind="original-media" src="..."/>` (FCPXML 1.9+)
 * - `<resources>` registers Basic Title `<effect>` for `<title ref="r_title">`
 * - `<spine>` contains primary storyline only; connected PiP, audio & title lanes
 *   are nested inside the primary storyline `<gap>` anchor with `<text-style-def>`
 * - Strict XML 1.0 control-char stripping + entity escaping + HTTPS media validation
 *
 * Layer: tree (imports sibling types & SSRF media URL validator only)
 * @module tree/video/cn-cinema-director/fcpxml-110-exporter
 */

import { assertHttpsMediaUrl } from '@/tree/video/realism/fal-queue-ssrf-client';
import type { CinemaTimelineInput } from './jianying-draft-types';

const BASIC_TITLE_EFFECT_ID = 'r_title';
const BASIC_TITLE_UID = '.../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti';

function sanitizeMs(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

function sanitizeFps(fps?: number): number {
  return typeof fps === 'number' && Number.isFinite(fps) && fps > 0 ? Math.round(fps) : 30;
}

function computeSafeTotalDurationMs(input: CinemaTimelineInput): number {
  let maxEnd = 0;
  for (const clip of input.videoTracks) {
    maxEnd = Math.max(maxEnd, sanitizeMs(clip.startMs) + sanitizeMs(clip.durationMs));
  }
  for (const clip of input.audioTracks) {
    maxEnd = Math.max(maxEnd, sanitizeMs(clip.startMs) + sanitizeMs(clip.durationMs));
  }
  for (const cue of input.subtitleCues) {
    maxEnd = Math.max(maxEnd, sanitizeMs(cue.startMs) + sanitizeMs(cue.durationMs));
  }
  return maxEnd;
}

function escapeXml(value: string): string {
  // Strip XML 1.0 illegal control characters before entity escaping
  const stripped = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return stripped
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function msToFcpxmlTime(ms: number, fps: number): string {
  const safeMs = sanitizeMs(ms);
  const timebase = fps * 100;
  const frames = Math.round((safeMs / 1000) * fps);
  return `${frames * 100}/${timebase}s`;
}

function sanitizePositiveInt(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.round(val) : fallback;
}

/** Serialize a multi-track cinema timeline into DTD-valid FCPXML 1.10 (`1080x1920`, `30p`). */
export function exportFcpxml110(input: CinemaTimelineInput): string {
  const width = sanitizePositiveInt(input.width, 1080);
  const height = sanitizePositiveInt(input.height, 1920);
  const fps = sanitizeFps(input.fps);
  const totalDuration = msToFcpxmlTime(computeSafeTotalDurationMs(input), fps);
  const frameDuration = `100/${fps * 100}s`;

  const assetLines: string[] = [];
  const videoRefIds: string[] = [];
  const audioRefIds: string[] = [];
  let resourceCounter = 2;

  for (const [idx, clip] of input.videoTracks.entries()) {
    const safeSrc = assertHttpsMediaUrl(clip.sourceUri, `videoTracks[${idx}].sourceUri`);
    const refId = `r${resourceCounter++}`;
    videoRefIds.push(refId);
    assetLines.push(
      `    <asset id="${refId}" name="${escapeXml(clip.name)}" start="0s" duration="${msToFcpxmlTime(clip.durationMs, fps)}" hasVideo="1" format="r1">`,
      `      <media-rep kind="original-media" src="${escapeXml(safeSrc)}"/>`,
      '    </asset>',
    );
  }

  for (const [idx, clip] of input.audioTracks.entries()) {
    const safeSrc = assertHttpsMediaUrl(clip.sourceUri, `audioTracks[${idx}].sourceUri`);
    const refId = `r${resourceCounter++}`;
    audioRefIds.push(refId);
    assetLines.push(
      `    <asset id="${refId}" name="${escapeXml(clip.name)}" start="0s" duration="${msToFcpxmlTime(clip.durationMs, fps)}" hasAudio="1">`,
      `      <media-rep kind="original-media" src="${escapeXml(safeSrc)}"/>`,
      '    </asset>',
    );
  }

  if (input.subtitleCues.length > 0) {
    assetLines.push(`    <effect id="${BASIC_TITLE_EFFECT_ID}" name="Basic Title" uid="${BASIC_TITLE_UID}"/>`);
  }

  const connectedLines: string[] = [];
  for (const [idx, clip] of input.videoTracks.entries()) {
    const refId = videoRefIds[idx]!;
    const lane = clip.lane && clip.lane !== 0 ? clip.lane : 1;
    connectedLines.push(
      `              <asset-clip ref="${refId}" name="${escapeXml(clip.name)}" lane="${lane}" offset="${msToFcpxmlTime(clip.startMs, fps)}" start="${msToFcpxmlTime(clip.sourceOffsetMs ?? 0, fps)}" duration="${msToFcpxmlTime(clip.durationMs, fps)}"/>`,
    );
  }
  for (const [idx, clip] of input.audioTracks.entries()) {
    const refId = audioRefIds[idx]!;
    const lane = clip.lane !== undefined && clip.lane !== 0 ? clip.lane : -1;
    connectedLines.push(
      `              <asset-clip ref="${refId}" name="${escapeXml(clip.name)}" lane="${lane}" offset="${msToFcpxmlTime(clip.startMs, fps)}" start="${msToFcpxmlTime(clip.sourceOffsetMs ?? 0, fps)}" duration="${msToFcpxmlTime(clip.durationMs, fps)}" role="dialogue"/>`,
    );
  }
  for (const [idx, cue] of input.subtitleCues.entries()) {
    const styleId = `ts_${idx}_${escapeXml(cue.id)}`;
    connectedLines.push(
      `              <title ref="${BASIC_TITLE_EFFECT_ID}" name="${escapeXml(cue.id)}" lane="2" offset="${msToFcpxmlTime(cue.startMs, fps)}" duration="${msToFcpxmlTime(cue.durationMs, fps)}">`,
      `                <text><text-style ref="${styleId}">${escapeXml(cue.text)}</text-style></text>`,
      `                <text-style-def id="${styleId}"><text-style font="Google Sans Flex" fontSize="64" alignment="center"/></text-style-def>`,
      '              </title>',
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE fcpxml>',
    '<fcpxml version="1.10">',
    '  <resources>',
    `    <format id="r1" name="FFVideoFormat${width}x${height}p${fps}" frameDuration="${frameDuration}" width="${width}" height="${height}"/>`,
    ...assetLines,
    '  </resources>',
    '  <library>',
    `    <event name="${escapeXml(input.projectId)}">`,
    `      <project name="${escapeXml(input.title)}">`,
    `        <sequence format="r1" duration="${totalDuration}" tcStart="0s" tcFormat="NDF">`,
    '          <spine>',
    `            <gap name="Timeline Base" offset="0s" duration="${totalDuration}">`,
    ...connectedLines,
    '            </gap>',
    '          </spine>',
    '        </sequence>',
    '      </project>',
    '    </event>',
    '  </library>',
    '</fcpxml>',
  ].join('\n');
}
