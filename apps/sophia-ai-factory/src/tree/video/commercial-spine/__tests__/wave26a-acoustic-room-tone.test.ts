/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  ALL_SPEECH_ENHANCE_PROFILE_IDS,
  ORGANIC_IPHONE_UGC_ROOM_PROFILE_ID,
  SPEECH_ENHANCE_PROFILES,
  buildFfmpegEnhanceSpeechFilterGraph,
  masterSpeechPcmFloat32,
} from '@/tree/video/ai-producer/enhance-speech-mastering';
import {
  DEFAULT_ROOM_TONE_DBFS,
  ROOM_TONE_ENVIRONMENTS,
  ROOM_TONE_MAX_LOOP_DURATION_SEC,
  buildElevenLabsRoomToneSfxPayload,
  buildFfmpegRoomToneAmixFilter,
  generateAcousticRoomTonePcmFloat32,
  mixAcousticRoomToneIntoVoicePcm,
} from '../acoustic-room-tone-bed';
import { buildFalMultiAudioComposeTracks } from '../commercial-soundscape-planner';

describe('Wave-26A Organic iPhone MEMS Speech Profile & -36 dBFS Acoustic Room-Tone Bed', () => {
  it('registers organic_iphone_ugc_room without sterile afftdn studio denoising', () => {
    expect(ALL_SPEECH_ENHANCE_PROFILE_IDS).toContain(ORGANIC_IPHONE_UGC_ROOM_PROFILE_ID);

    const spec = SPEECH_ENHANCE_PROFILES.organic_iphone_ugc_room;
    expect(spec.highpassHz).toBe(110);
    expect(spec.gateThresholdDbfs).toBe(-50);
    expect(spec.gateFloorGain).toBe(0.25);
    expect(spec.presenceAmount).toBe(0.12);
    expect(spec.targetLufs).toBe(-14.0);
    expect(spec.ceilingDbtp).toBe(-1.0);

    const graph = buildFfmpegEnhanceSpeechFilterGraph('organic_iphone_ugc_room');
    expect(graph).toBe(
      'highpass=f=110,lowpass=f=11500,acompressor=threshold=-19dB:ratio=2.2:attack=10:release=130,loudnorm=I=-14:TP=-1.0:LRA=9',
    );
    expect(graph).not.toContain('afftdn');

    const sampleRate = 48000;
    const pcm = new Float32Array(sampleRate);
    for (let i = 0; i < pcm.length; i += 1) {
      pcm[i] = 0.08 * Math.sin((2 * Math.PI * 240 * i) / sampleRate);
    }
    const mastered = masterSpeechPcmFloat32(pcm, sampleRate, 'organic_iphone_ugc_room');
    expect(mastered.peakDbfs).toBeLessThanOrEqual(-0.99);
    expect(mastered.outputApproxLufs).toBeGreaterThan(-16.5);
    expect(mastered.outputApproxLufs).toBeLessThan(-11.5);
  });

  it('builds ElevenLabs Sound Effects <= 30s 48kHz commercial-free room-tone payloads for all 4 environments', () => {
    expect(ROOM_TONE_ENVIRONMENTS).toEqual([
      'sunlit_home_office',
      'quiet_hvac_studio',
      'parked_car_cabin',
      'minimal_cafe_corner',
    ]);

    for (const env of ROOM_TONE_ENVIRONMENTS) {
      const payload = buildElevenLabsRoomToneSfxPayload({ environment: env, durationSec: 45 });
      expect(payload.duration_seconds).toBe(ROOM_TONE_MAX_LOOP_DURATION_SEC);
      expect(payload.output_format).toBe('pcm_48000');
      expect(payload.text.toLowerCase()).toContain('room tone');
    }
  });

  it('deterministically generates and mixes a -36 dBFS room-tone bed into voice PCM with -1.0 dBTP ceiling', () => {
    const sampleRate = 48000;
    const bedA = generateAcousticRoomTonePcmFloat32(sampleRate, sampleRate, {
      environment: 'sunlit_home_office',
      roomToneDbfs: DEFAULT_ROOM_TONE_DBFS,
    });
    const bedB = generateAcousticRoomTonePcmFloat32(sampleRate, sampleRate, {
      environment: 'sunlit_home_office',
      roomToneDbfs: DEFAULT_ROOM_TONE_DBFS,
    });
    expect(bedA).toEqual(bedB);

    const voice = new Float32Array(sampleRate);
    for (let i = 0; i < sampleRate / 2; i += 1) {
      voice[i] = 0.2 * Math.sin((2 * Math.PI * 260 * i) / sampleRate);
    }
    const mixed = mixAcousticRoomToneIntoVoicePcm(voice, sampleRate, {
      environment: 'parked_car_cabin',
      roomToneDbfs: -36,
    });
    expect(mixed.appliedRoomToneDbfs).toBe(-36);
    expect(mixed.roomToneRmsDbfs).toBeGreaterThan(-36.5);
    expect(mixed.roomToneRmsDbfs).toBeLessThan(-35.5);
    expect(mixed.peakDbfs).toBeLessThanOrEqual(-0.99);

    // Silent tail of voice now carries subtle organic room floor instead of dead zero vacuum
    let tailEnergy = 0;
    for (let i = sampleRate / 2; i < sampleRate; i += 1) {
      tailEnergy += Math.abs(mixed.samples[i] ?? 0);
    }
    expect(tailEnergy).toBeGreaterThan(0);

    const amix = buildFfmpegRoomToneAmixFilter({ roomToneDbfs: -36 });
    expect(amix).toContain('volume=-36dB');
    expect(amix).toContain('amix=inputs=2:duration=first');

    const safeAmix = buildFfmpegRoomToneAmixFilter({
      voiceInputIndex: -1,
      roomToneInputIndex: Number.NaN,
      outputLabel: 'aout];exec=bad[x',
    });
    expect(safeAmix).toContain('[1:a]aloop=');
    expect(safeAmix).toContain('[0:a][rt_bed]amix=');
    expect(safeAmix.endsWith('[aout]')).toBe(true);
  });

  it('appends SSRF-validated room_tone_bed track in buildFalMultiAudioComposeTracks only when roomToneUrl is supplied', () => {
    const withoutRoomTone = buildFalMultiAudioComposeTracks({
      visualSegments: [{ url: 'https://v3.fal.media/clip.mp4', timestampMs: 0, durationMs: 5000 }],
      voiceoverUrl: 'https://v3.fal.media/vo.mp3',
      totalDurationMs: 5000,
    });
    expect(withoutRoomTone.tracks.map((t) => t.id)).toEqual(['primary_video', 'voiceover']);

    const withRoomTone = buildFalMultiAudioComposeTracks({
      visualSegments: [{ url: 'https://v3.fal.media/clip.mp4', timestampMs: 0, durationMs: 5000 }],
      voiceoverUrl: 'https://v3.fal.media/vo.mp3',
      bgmUrl: 'https://v3.fal.media/bgm.wav',
      roomToneUrl: 'https://v3.fal.media/room-tone-36db.wav',
      totalDurationMs: 5000,
    });
    expect(withRoomTone.tracks.map((t) => `${t.id}:${t.type}`)).toEqual([
      'primary_video:video',
      'voiceover:audio',
      'bgm_bed:audio',
      'room_tone_bed:audio',
    ]);
    expect(withRoomTone.tracks[3]?.keyframes).toEqual([
      { url: 'https://v3.fal.media/room-tone-36db.wav', timestamp: 0, duration: 5000 },
    ]);

    expect(() =>
      buildFalMultiAudioComposeTracks({
        visualSegments: [{ url: 'https://v3.fal.media/clip.mp4', timestampMs: 0, durationMs: 5000 }],
        voiceoverUrl: 'https://v3.fal.media/vo.mp3',
        roomToneUrl: 'http://127.0.0.1/internal-room-tone.wav',
        totalDurationMs: 5000,
      }),
    ).toThrow(/INVALID_MEDIA_URL/);
  });
});
