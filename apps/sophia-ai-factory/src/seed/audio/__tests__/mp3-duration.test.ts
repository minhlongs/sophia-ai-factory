import { describe, it, expect } from 'vitest';
import { parseMp3DurationSeconds } from '../mp3-duration';

/**
 * Builds a valid synthetic MPEG-1 Layer III 128 kbps 44.1 kHz stereo MP3 buffer
 * (frame length = floor(144 * 128000 / 44100) = 417 bytes, 1152 samples/frame).
 */
function buildSyntheticMpeg1L3(frameCount: number, withId3v2 = false): Uint8Array {
  const frameSize = 417;
  const id3Size = withId3v2 ? 20 : 0; // 10-byte header + 10-byte payload
  const out = new Uint8Array(id3Size + frameCount * frameSize);

  if (withId3v2) {
    out[0] = 0x49; // 'I'
    out[1] = 0x44; // 'D'
    out[2] = 0x33; // '3'
    out[3] = 3; // ID3v2.3
    out[9] = 10; // syncsafe payload size = 10
  }

  for (let i = 0; i < frameCount; i++) {
    const offset = id3Size + i * frameSize;
    out[offset] = 0xff;
    out[offset + 1] = 0xfb; // MPEG1 (11), Layer III (01), no CRC (1)
    out[offset + 2] = 0x90; // 128 kbps (1001), 44100 Hz (00), no padding (0)
    out[offset + 3] = 0x00; // Stereo
  }
  return out;
}

describe('parseMp3DurationSeconds', () => {
  it('computes exact duration for CBR MPEG-1 Layer III frames', () => {
    // 1000 frames * 1152 / 44100 = 26.1224s -> 26.12
    const mp3 = buildSyntheticMpeg1L3(1000, false);
    expect(parseMp3DurationSeconds(mp3)).toBe(26.12);
  });

  it('skips leading ID3v2 tags before parsing MPEG frames', () => {
    // 500 frames * 1152 / 44100 = 13.0612s -> 13.06
    const mp3 = buildSyntheticMpeg1L3(500, true);
    const arrayBuffer = mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.byteLength) as ArrayBuffer;
    expect(parseMp3DurationSeconds(arrayBuffer)).toBe(13.06);
  });

  it('reads Xing VBR header frame count when present', () => {
    const mp3 = buildSyntheticMpeg1L3(2, false);
    // Stereo MPEG1 side info = 32 bytes -> Xing starts at offset 4 + 32 = 36
    const xingOffset = 36;
    mp3[xingOffset] = 0x58; // 'X'
    mp3[xingOffset + 1] = 0x69; // 'i'
    mp3[xingOffset + 2] = 0x6e; // 'n'
    mp3[xingOffset + 3] = 0x67; // 'g'
    mp3[xingOffset + 7] = 0x01; // frames flag
    // 1200 frames -> 1200 * 1152 / 44100 = 31.3469s -> 31.35
    mp3[xingOffset + 10] = (1200 >> 8) & 0xff;
    mp3[xingOffset + 11] = 1200 & 0xff;
    expect(parseMp3DurationSeconds(mp3)).toBe(31.35);
  });

  it('returns null for empty or non-MP3 buffers', () => {
    expect(parseMp3DurationSeconds(new Uint8Array(0))).toBeNull();
    expect(parseMp3DurationSeconds(new TextEncoder().encode('not-an-mp3-file'))).toBeNull();
  });
});
