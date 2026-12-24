/**
 * Pure-TypeScript 16-bit PCM RIFF/WAVE Encoder & In-Place Attenuator.
 *
 * Layer: seed/video/flow-nle (zero dependencies, zero DOM/Node globals)
 * @module seed/video/flow-nle/flow-wav-pcm-codec
 */

import { dbToLinear } from './flow-audio-mixer';

export const WAV_HEADER_BYTES = 44;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

/**
 * Encodes mono Float32 PCM samples into a 16-bit PCM RIFF/WAVE `Uint8Array`,
 * hard-clamping samples to `[-peakCeilingLinear, +peakCeilingLinear]`.
 */
export function encodeMono16PcmWav(
  samples: Float32Array,
  sampleRate: number,
  peakCeilingLinear: number,
): Uint8Array {
  const dataBytes = samples.length * 2;
  const out = new Uint8Array(WAV_HEADER_BYTES + dataBytes);
  const view = new DataView(out.buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-peakCeilingLinear, Math.min(peakCeilingLinear, samples[i]));
    const pcm16 = Math.max(-32_768, Math.min(32_767, Math.round(clamped * 32_767)));
    view.setInt16(WAV_HEADER_BYTES + i * 2, pcm16, true);
  }
  return out;
}

/**
 * Physically attenuates (or scales) all 16-bit PCM samples inside an
 * uncompressed RIFF/WAVE buffer in place by `gainDb`.
 */
export function attenuateWavBytesInPlace(wavBytes: Uint8Array, gainDb: number): Uint8Array {
  if (!Number.isFinite(gainDb)) {
    throw new Error('[FlowCloudDuckedWav] gainDb must be a finite number');
  }
  if (
    wavBytes.byteLength < WAV_HEADER_BYTES ||
    readAscii(wavBytes, 0, 4) !== 'RIFF' ||
    readAscii(wavBytes, 8, 4) !== 'WAVE'
  ) {
    throw new Error('[FlowCloudDuckedWav] Input buffer is not a valid RIFF/WAVE file');
  }

  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  let offset = 12;
  let audioFormat = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= wavBytes.byteLength) {
    const chunkId = readAscii(wavBytes, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyOffset = offset + 8;

    if (chunkId === 'fmt ' && chunkSize >= 16 && bodyOffset + 16 <= wavBytes.byteLength) {
      audioFormat = view.getUint16(bodyOffset, true);
      bitsPerSample = view.getUint16(bodyOffset + 14, true);
    } else if (chunkId === 'data' && dataOffset < 0) {
      dataOffset = bodyOffset;
      dataSize = Math.min(chunkSize, wavBytes.byteLength - bodyOffset);
    }

    if (audioFormat === 1 && bitsPerSample === 16 && dataOffset >= 0) break;
    offset = bodyOffset + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || dataOffset < 0) {
    throw new Error('[FlowCloudDuckedWav] Only 16-bit PCM RIFF/WAVE buffers are supported');
  }

  const linear = dbToLinear(gainDb);
  const sampleCount = Math.floor(dataSize / 2);
  for (let i = 0; i < sampleCount; i++) {
    const pos = dataOffset + i * 2;
    const scaled = Math.round(view.getInt16(pos, true) * linear);
    view.setInt16(pos, Math.max(-32_768, Math.min(32_767, scaled)), true);
  }
  return wavBytes;
}
