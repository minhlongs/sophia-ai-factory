/**
 * Pure TypeScript MPEG Audio (MP3) duration parser.
 * Supports ID3v2 skipping, Xing/Info/VBRI headers, and frame-by-frame
 * CBR/VBR walking with zero external dependencies (Cloudflare Workers safe).
 *
 * Layer: seed (pure primitive)
 * @module seed/audio/mp3-duration
 */

// Bitrate tables in kbps (indexed by bitrateIndex 0..15)
const MPEG1_L1_BITRATES = [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 0];
const MPEG1_L2_BITRATES = [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 0];
const MPEG1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MPEG2_L1_BITRATES = [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256, 0];
const MPEG2_L23_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];

// Sample rate tables in Hz (indexed by versionId: 0=MPEG2.5, 2=MPEG2, 3=MPEG1)
const SAMPLE_RATES: Readonly<Record<number, readonly number[]>> = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};

interface ParsedFrame {
  readonly frameLength: number;
  readonly samplesPerFrame: number;
  readonly sampleRate: number;
  readonly bitrateKbps: number;
  readonly versionId: number;
  readonly layerId: number;
  readonly channelMode: number;
}

function skipId3v2Tag(buf: Uint8Array): number {
  if (buf.length < 10) return 0;
  if (buf[0] !== 0x49 || buf[1] !== 0x44 || buf[2] !== 0x33) return 0; // "ID3"
  const flags = buf[5] ?? 0;
  const size =
    (((buf[6] ?? 0) & 0x7f) << 21) |
    (((buf[7] ?? 0) & 0x7f) << 14) |
    (((buf[8] ?? 0) & 0x7f) << 7) |
    ((buf[9] ?? 0) & 0x7f);
  const footerSize = (flags & 0x10) !== 0 ? 10 : 0;
  return Math.min(buf.length, 10 + size + footerSize);
}

function getBitrateKbps(versionId: number, layerId: number, bitrateIndex: number): number {
  if (bitrateIndex <= 0 || bitrateIndex >= 15) return 0;
  if (versionId === 3) {
    if (layerId === 3) return MPEG1_L1_BITRATES[bitrateIndex] ?? 0;
    if (layerId === 2) return MPEG1_L2_BITRATES[bitrateIndex] ?? 0;
    if (layerId === 1) return MPEG1_L3_BITRATES[bitrateIndex] ?? 0;
    return 0;
  }
  if (layerId === 3) return MPEG2_L1_BITRATES[bitrateIndex] ?? 0;
  if (layerId === 2 || layerId === 1) return MPEG2_L23_BITRATES[bitrateIndex] ?? 0;
  return 0;
}

function getSamplesPerFrame(versionId: number, layerId: number): number {
  if (layerId === 3) return 384; // Layer I
  if (layerId === 2) return 1152; // Layer II
  if (layerId === 1) return versionId === 3 ? 1152 : 576; // Layer III
  return 0;
}

function parseFrameHeader(buf: Uint8Array, offset: number): ParsedFrame | null {
  if (offset + 4 > buf.length) return null;
  const b0 = buf[offset] ?? 0;
  const b1 = buf[offset + 1] ?? 0;
  const b2 = buf[offset + 2] ?? 0;
  const b3 = buf[offset + 3] ?? 0;

  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;

  const versionId = (b1 >> 3) & 0x03;
  const layerId = (b1 >> 1) & 0x03;
  if (versionId === 1 || layerId === 0) return null;

  const bitrateIndex = (b2 >> 4) & 0x0f;
  const sampleRateIndex = (b2 >> 2) & 0x03;
  const padding = (b2 >> 1) & 0x01;
  const channelMode = (b3 >> 6) & 0x03;

  const bitrateKbps = getBitrateKbps(versionId, layerId, bitrateIndex);
  const sampleRate = SAMPLE_RATES[versionId]?.[sampleRateIndex] ?? 0;
  const samplesPerFrame = getSamplesPerFrame(versionId, layerId);
  if (!bitrateKbps || !sampleRate || !samplesPerFrame) return null;

  const frameLength =
    layerId === 3
      ? Math.floor((12 * bitrateKbps * 1000) / sampleRate + padding) * 4
      : Math.floor(((samplesPerFrame / 8) * bitrateKbps * 1000) / sampleRate + padding);

  if (frameLength < 4) return null;
  return {
    frameLength,
    samplesPerFrame,
    sampleRate,
    bitrateKbps,
    versionId,
    layerId,
    channelMode,
  };
}

function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    (((buf[offset] ?? 0) << 24) |
      ((buf[offset + 1] ?? 0) << 16) |
      ((buf[offset + 2] ?? 0) << 8) |
      (buf[offset + 3] ?? 0)) >>>
    0
  );
}

function matchesAscii(buf: Uint8Array, offset: number, tag: string): boolean {
  if (offset + tag.length > buf.length) return false;
  for (let i = 0; i < tag.length; i++) {
    if (buf[offset + i] !== tag.charCodeAt(i)) return false;
  }
  return true;
}

function readXingFrames(buf: Uint8Array, frameOffset: number, frame: ParsedFrame): number | null {
  const isMono = frame.channelMode === 3;
  const sideInfoSize = frame.versionId === 3 ? (isMono ? 17 : 32) : isMono ? 9 : 17;
  const xingOffset = frameOffset + 4 + sideInfoSize;
  const hasTag =
    xingOffset + 12 <= buf.length &&
    (matchesAscii(buf, xingOffset, 'Xing') || matchesAscii(buf, xingOffset, 'Info'));
  if (!hasTag) return null;
  const flags = readUint32BE(buf, xingOffset + 4);
  if ((flags & 0x01) === 0) return null;
  const frames = readUint32BE(buf, xingOffset + 8);
  return frames > 0 ? frames : null;
}

function readVbriFrames(buf: Uint8Array, frameOffset: number): number | null {
  const vbriOffset = frameOffset + 4 + 32;
  if (vbriOffset + 18 > buf.length || !matchesAscii(buf, vbriOffset, 'VBRI')) return null;
  const frames = readUint32BE(buf, vbriOffset + 14);
  return frames > 0 ? frames : null;
}

function findFirstValidFrame(
  buf: Uint8Array,
  startOffset: number,
): { frame: ParsedFrame; offset: number } | null {
  const scanLimit = Math.min(buf.length - 4, startOffset + 65_536);
  for (let pos = startOffset; pos <= scanLimit; pos++) {
    const candidate = parseFrameHeader(buf, pos);
    if (!candidate) continue;
    const nextPos = pos + candidate.frameLength;
    if (nextPos >= buf.length || parseFrameHeader(buf, nextPos) !== null) {
      return { frame: candidate, offset: pos };
    }
  }
  return null;
}

function roundPositiveSeconds(sec: number): number | null {
  return Number.isFinite(sec) && sec > 0 ? Math.round(sec * 100) / 100 : null;
}

/**
 * Parses the exact duration of an MP3 buffer in seconds (rounded to 2 decimals).
 * Returns `null` if the buffer does not contain valid MPEG audio frames.
 */
export function parseMp3DurationSeconds(input: ArrayBuffer | Uint8Array): number | null {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (buf.length < 4) return null;

  const first = findFirstValidFrame(buf, skipId3v2Tag(buf));
  if (!first) return null;

  const vbrFrames =
    readXingFrames(buf, first.offset, first.frame) ?? readVbriFrames(buf, first.offset);
  if (vbrFrames !== null) {
    return roundPositiveSeconds((vbrFrames * first.frame.samplesPerFrame) / first.frame.sampleRate);
  }

  let totalSec = 0;
  let offset = first.offset;
  while (offset + 4 <= buf.length) {
    const frame = parseFrameHeader(buf, offset);
    if (!frame) break;
    totalSec += frame.samplesPerFrame / frame.sampleRate;
    offset += frame.frameLength;
  }

  const walked = roundPositiveSeconds(totalSec);
  if (walked !== null) return walked;

  const audioBytes = Math.max(0, buf.length - first.offset);
  return roundPositiveSeconds((audioBytes * 8) / (first.frame.bitrateKbps * 1000));
}
