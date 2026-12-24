import { describe, expect, it } from 'vitest';

import {
  attenuateWavBytesInPlace,
  compileDefault21sAffiliateFlowIR,
  computeJCutVisualOffsets,
  dbToLinear,
  evaluateHandheldMicroSway,
  evaluateJumpCutPunchIn,
  parseSophiaFlowProjectIR,
  renderSophiaFlowFrame,
  synthesizePreDuckedCommercialBedWav,
  type FlowCanvas2DContext,
} from '../index';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += String.fromCharCode(bytes[offset + i]);
  return out;
}

function readPcm16Samples(wav: Uint8Array, dataOffset = 44): Int16Array {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const count = Math.floor((wav.byteLength - dataOffset) / 2);
  const samples = new Int16Array(count);
  for (let i = 0; i < count; i++) {
    samples[i] = view.getInt16(dataOffset + i * 2, true);
  }
  return samples;
}

function computeRmsDbfs(samples: Int16Array, start: number, end: number): number {
  let sumSq = 0;
  const len = Math.max(1, end - start);
  for (let i = start; i < end; i++) {
    const norm = samples[i] / 32_768;
    sumSq += norm * norm;
  }
  const rms = Math.sqrt(sumSq / len);
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

function computePeakDbfs(samples: Int16Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]) / 32_768;
    if (abs > peak) peak = abs;
  }
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

describe('flow-handheld-authenticity: Handheld Micro-Sway, Jump-Cut Punch-In & J-Cut Lead', () => {
  it('evaluateHandheldMicroSway is deterministic and stays within strict smartphone bounds', () => {
    const sampleTimes = [0, 120, 450, 1_100, 3_333, 7_890, 14_250, 21_500];
    let hasNonZeroDx = false;
    let hasNonZeroDy = false;
    let hasNonZeroRoll = false;

    for (const ms of sampleTimes) {
      const a = evaluateHandheldMicroSway(ms, 1);
      const b = evaluateHandheldMicroSway(ms, 1);
      expect(a).toEqual(b);
      expect(a.dxPx).toBeGreaterThanOrEqual(-3.5);
      expect(a.dxPx).toBeLessThanOrEqual(3.5);
      expect(a.dyPx).toBeGreaterThanOrEqual(-2.8);
      expect(a.dyPx).toBeLessThanOrEqual(2.8);
      expect(a.rollRad).toBeGreaterThanOrEqual(-0.0035);
      expect(a.rollRad).toBeLessThanOrEqual(0.0035);
      if (Math.abs(a.dxPx) > 0.2) hasNonZeroDx = true;
      if (Math.abs(a.dyPx) > 0.2) hasNonZeroDy = true;
      if (Math.abs(a.rollRad) > 0.0002) hasNonZeroRoll = true;
    }

    expect(hasNonZeroDx).toBe(true);
    expect(hasNonZeroDy).toBe(true);
    expect(hasNonZeroRoll).toBe(true);
    expect(evaluateHandheldMicroSway(1_000, 0)).toEqual({ dxPx: 0, dyPx: 0, rollRad: 0 });
    expect(evaluateHandheldMicroSway(Number.NaN, 1)).toEqual({ dxPx: 0, dyPx: 0, rollRad: 0 });
  });

  it('evaluateJumpCutPunchIn alternates 1.0 <-> 1.08 across clause boundaries >= 2400ms apart', () => {
    const boundaries = [2_800, 3_900, 6_200, 9_300, 12_400];
    // 3_900 is only 1100ms after 2_800 so it must be ignored; accepted = [2_800, 6_200, 9_300, 12_400]
    expect(evaluateJumpCutPunchIn(0, boundaries)).toBe(1);
    expect(evaluateJumpCutPunchIn(2_799, boundaries)).toBe(1);
    expect(evaluateJumpCutPunchIn(2_800, boundaries)).toBe(1.08);
    expect(evaluateJumpCutPunchIn(4_500, boundaries)).toBe(1.08);
    expect(evaluateJumpCutPunchIn(6_200, boundaries)).toBe(1);
    expect(evaluateJumpCutPunchIn(9_300, boundaries)).toBe(1.08);
    expect(evaluateJumpCutPunchIn(12_400, boundaries)).toBe(1);
    expect(evaluateJumpCutPunchIn(5_000, [])).toBe(1);
  });

  it('computeJCutVisualOffsets shifts cuts 240ms earlier and clamps to >= 0 monotonically', () => {
    expect(computeJCutVisualOffsets([100, 2_800, 6_200, 15_500])).toEqual([
      0, 2_560, 5_960, 15_260,
    ]);
    expect(computeJCutVisualOffsets([5_000, 2_000], 300)).toEqual([1_700, 4_700]);
  });

  it('wires optional handheldAuthenticity cleanly into IR schema & Canvas2D renderer without breaking v1.0 IR', () => {
    const baseIr = compileDefault21sAffiliateFlowIR({
      ingredients: {
        personaId: 'persona-deai3',
        kolPortraitHttpsUrl: 'https://cdn.example.com/kol.png',
        productDemoSource: {
          kind: 'interactive_steps',
          screenshots: ['https://cdn.example.com/ui.png'],
          steps: ['Paste link', 'Generate', 'Publish'],
          domain: 'aff.mekongmind.com',
          productName: 'Sophia',
        },
      },
      kolVideoUrl: 'https://cdn.example.com/kol.mp4',
      voiceoverUrl: 'https://cdn.example.com/vo.mp3',
      handheldAuthenticity: {
        enabled: true,
        intensity: 1,
        punchInBoundariesMs: [2_800, 6_200],
        jCutLeadMs: 240,
      },
    });
    expect(parseSophiaFlowProjectIR(baseIr).handheldAuthenticity?.enabled).toBe(true);

    const rotations: number[] = [];
    const scales: number[] = [];
    const ctx: FlowCanvas2DContext = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '800 50px sans-serif',
      textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1, shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
      save: () => undefined, restore: () => undefined,
      translate: () => undefined,
      scale: (x) => { scales.push(x); },
      rotate: (angle) => { rotations.push(angle); },
      beginPath: () => undefined, closePath: () => undefined, moveTo: () => undefined, lineTo: () => undefined,
      arc: () => undefined, quadraticCurveTo: () => undefined, rect: () => undefined, clip: () => undefined,
      fill: () => undefined, stroke: () => undefined, fillRect: () => undefined,
      measureText: (text) => ({ width: text.length * 24 }),
      fillText: () => undefined, drawImage: () => undefined,
    };

    const telemetry = renderSophiaFlowFrame(ctx, baseIr, 3_000, {
      kolFrame: { width: 1080, height: 1920 },
    });
    expect(telemetry.handheld?.punchInScale).toBe(1.08);
    expect(rotations.length).toBeGreaterThanOrEqual(1);
    expect(scales.some((s) => Math.abs(s - 1.08) < 0.001)).toBe(true);
  });
});

describe('flow-cloud-ducked-wav: Pure-TS RIFF WAV Pre-Ducked Bed, Room-Tone & Attenuator', () => {
  it('emits valid 16-bit mono 22050 Hz RIFF/WAVE bytes with exact length, <= -13 dBFS peak, sidechain ducking & room-tone floor', () => {
    const durationMs = 6_000;
    const wav = synthesizePreDuckedCommercialBedWav({
      durationMs,
      speechWindowsMs: [{ startMs: 2_500, endMs: 5_000 }],
      transitionCutMs: [2_260],
      uiClickMs: [1_000],
    });

    const expectedSamples = Math.round((durationMs / 1_000) * 22_050);
    expect(wav.byteLength).toBe(44 + expectedSamples * 2);
    expect(readAscii(wav, 0, 4)).toBe('RIFF');
    expect(readAscii(wav, 8, 4)).toBe('WAVE');
    expect(readAscii(wav, 12, 4)).toBe('fmt ');
    expect(readAscii(wav, 36, 4)).toBe('data');

    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(22_050);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(expectedSamples * 2);

    const samples = readPcm16Samples(wav);
    const peakDbfs = computePeakDbfs(samples);
    expect(peakDbfs).toBeLessThanOrEqual(-13);

    // Sidechain ducking proof: non-speech window [200ms..1800ms] vs ducked speech window [3000ms..4600ms]
    const unDuckedRmsDb = computeRmsDbfs(samples, Math.round(0.2 * 22_050), Math.round(1.8 * 22_050));
    const duckedRmsDb = computeRmsDbfs(samples, Math.round(3.0 * 22_050), Math.round(4.6 * 22_050));
    expect(duckedRmsDb).toBeLessThan(unDuckedRmsDb - 3.5);

    // Room-tone air floor proof (non-zero floor > -55 dBFS even when BGM is deeply muted)
    const roomOnlyWav = synthesizePreDuckedCommercialBedWav({
      durationMs: 1_500,
      baseBgmGainDb: -90,
      roomToneGainDb: -42,
    });
    const roomSamples = readPcm16Samples(roomOnlyWav);
    const roomRmsDb = computeRmsDbfs(roomSamples, 1_000, roomSamples.length);
    expect(roomRmsDb).toBeGreaterThan(-55);
    expect(roomRmsDb).toBeLessThan(-32);
  });

  it('attenuateWavBytesInPlace physically attenuates 16-bit PCM samples by -20 dB and rejects invalid buffers', () => {
    const wav = synthesizePreDuckedCommercialBedWav({ durationMs: 1_000 });
    const beforeSamples = readPcm16Samples(wav);
    const beforeRmsDb = computeRmsDbfs(beforeSamples, 0, beforeSamples.length);

    attenuateWavBytesInPlace(wav, -20);
    const afterSamples = readPcm16Samples(wav);
    const afterRmsDb = computeRmsDbfs(afterSamples, 0, afterSamples.length);

    expect(afterRmsDb).toBeCloseTo(beforeRmsDb - 20, 0);
    expect(dbToLinear(-20)).toBeCloseTo(0.1, 4);

    expect(() => attenuateWavBytesInPlace(new Uint8Array(16), -20)).toThrow(/valid RIFF\/WAVE/);
    expect(() => attenuateWavBytesInPlace(wav, Number.NaN)).toThrow(/finite number/);

    // Reject non-PCM WAV (audioFormat = 3 IEEE float)
    const nonPcm = new Uint8Array(wav);
    new DataView(nonPcm.buffer).setUint16(20, 3, true);
    expect(() => attenuateWavBytesInPlace(nonPcm, -6)).toThrow(/16-bit PCM/);

    // Handle subarray with byteOffset > 0 and an odd-sized JUNK metadata chunk before data
    const sampleData = wav.slice(44, 44 + 40);
    const junkBodyLen = 5; // odd length -> requires 1 pad byte
    const paddedChunkSize = 8 + junkBodyLen + 1;
    const rawBuf = new Uint8Array(8 + 36 + paddedChunkSize + 8 + sampleData.length);
    const sub = rawBuf.subarray(8);
    sub.set(wav.slice(0, 36), 0);
    sub.set([0x4a, 0x55, 0x4e, 0x4b], 36); // 'JUNK'
    new DataView(sub.buffer, sub.byteOffset).setUint32(40, junkBodyLen, true);
    const dataHeaderPos = 36 + paddedChunkSize;
    sub.set([0x64, 0x61, 0x74, 0x61], dataHeaderPos); // 'data'
    new DataView(sub.buffer, sub.byteOffset).setUint32(dataHeaderPos + 4, sampleData.length, true);
    sub.set(sampleData, dataHeaderPos + 8);
    expect(() => attenuateWavBytesInPlace(sub, -6)).not.toThrow();

    // Negative speech window must be ignored (never wrap-around Uint8Array.fill)
    const negWindowWav = synthesizePreDuckedCommercialBedWav({
      durationMs: 2_000,
      speechWindowsMs: [{ startMs: -500, endMs: -100 }],
    });
    const cleanWav = synthesizePreDuckedCommercialBedWav({ durationMs: 2_000 });
    expect(negWindowWav).toEqual(cleanWav);
  });
});
