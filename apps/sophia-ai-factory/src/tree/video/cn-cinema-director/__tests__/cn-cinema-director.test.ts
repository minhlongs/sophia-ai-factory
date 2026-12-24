import { describe, expect, it } from 'vitest';
import {
  CN_CINEMA_MODELS,
  compileMicroDramaBlueprint,
  deriveAudioEmotionPerformanceCue,
  exportFcpxml110,
  exportJianYingDraftJson,
  formatHailuoBracketPrompt,
  type CinemaTimelineInput,
} from '../index';

describe('hailuo-camera-choreographer', () => {
  it('enforces 1..3 simultaneous commands per bracket and supports chronological then [...] transitions', () => {
    const prompt = formatHailuoBracketPrompt({
      subjectAction: 'Creator reacts to broken spreadsheet workflow',
      shotScale: 'ECU',
      primaryCommands: ['Push in', 'Pan right', 'Tilt up', 'Zoom in'],
      transitionCommands: ['Pull out', 'Static shot'],
      lensFocalLength: '85mm',
      lightingMood: 'moody neon studio rim',
    });

    expect(prompt.startsWith('[Push in, Pan right, Tilt up] then [Pull out, Static shot]')).toBe(true);
    expect(prompt).not.toContain('Zoom in');
    expect(prompt).toContain('85mm cinema anamorphic lens');
    expect(prompt).toContain('zero garbled UI text');
  });

  it('falls back to [Static shot] on empty primaryCommands and allows disabling anti-garbled UI directive', () => {
    const prompt = formatHailuoBracketPrompt({
      subjectAction: 'Calm studio outro',
      shotScale: 'MCU',
      primaryCommands: [],
      forbidGarbledUiText: false,
    });
    expect(prompt.startsWith('[Static shot]')).toBe(true);
    expect(prompt).not.toContain('zero garbled UI text');
  });

  it('derives decoupled audio emotion performance cues across intensity bands and clamps invalid inputs', () => {
    const highHook = deriveAudioEmotionPerformanceCue('conflict_hook', 1.4);
    expect(highHook.intensity).toBe(1);
    expect(highHook.facialExpression).toContain('tense furrowed brow');
    expect(highHook.postureMotion).toContain('urgent lean-in');

    const lowRescue = deriveAudioEmotionPerformanceCue('aha_rescue', -0.5);
    expect(lowRescue.intensity).toBe(0);
    expect(lowRescue.facialExpression).toContain('quiet relief');

    const nanCue = deriveAudioEmotionPerformanceCue('urgency_cta', Number.NaN);
    expect(nanCue.intensity).toBe(0.5);
    expect(nanCue.promptFragment).toContain('urgency_cta');
  });
});

describe('movie-agent-crew-planner', () => {
  it('compiles a contiguous 21.5s 4-act micro-drama affiliate blueprint with multi-ref Vidu lock', () => {
    const bp = compileMicroDramaBlueprint({
      productName: 'Sophia AI Factory',
      targetPainPoint: 'manual video editing bottlenecks',
      rescueFeatureSteps: ['Paste product URL', 'Select 9:16 cinema template', 'Publish with affiliate link'],
      kolIngredientUrl: 'https://cdn.example.com/kol.png',
      studioIngredientUrl: 'https://cdn.example.com/studio.png',
      propIngredientUrl: 'https://cdn.example.com/prop.png',
      locale: 'en',
    });

    expect(bp.totalDurationMs).toBe(21500);
    expect(bp.width).toBe(1080);
    expect(bp.height).toBe(1920);
    expect(bp.fps).toBe(30);
    expect(bp.crewStages.assetContinuityLock.identityLockMode).toBe('vidu_multi_ref');
    expect(bp.crewStages.screenwriter.couponCode).toBe('SOPHIA30');

    const [act1, act2, act3, act4] = bp.acts;
    expect([act1.startMs, act1.durationMs]).toEqual([0, 3000]);
    expect(act1.cameraBracketPrompt).toContain('[Push in]');
    expect([act2.startMs, act2.durationMs]).toEqual([3000, 3500]);
    expect(act2.shotScale).toBe('OTS');
    expect(act2.cameraBracketPrompt).toContain('[Truck right, Tilt down]');
    expect(act2.preferredModel).toBe(CN_CINEMA_MODELS.VIDU_Q2_REF2V);
    expect(act2.lockedReferenceUrls).toHaveLength(3);
    expect([act3.startMs, act3.durationMs]).toEqual([6500, 9000]);
    expect(act3.uiOverlay?.cursorZoomFactor).toBe(1.85);
    expect(act3.uiOverlay?.pipReactionEnabled).toBe(true);
    expect([act4.startMs, act4.durationMs]).toEqual([15500, 6000]);
    expect(act4.cameraBracketPrompt).toContain('[Static shot]');
    expect(act4.uiOverlay?.couponCode).toBe('SOPHIA30');
  });

  it('supports Vietnamese bilingual copy and single-KOL fallback to Seedance in Act 2', () => {
    const bp = compileMicroDramaBlueprint({
      productName: 'Sophia',
      targetPainPoint: 'dựng video thủ công',
      rescueFeatureSteps: ['Dán link', 'Chọn mẫu', 'Xuất bản'],
      kolIngredientUrl: 'https://cdn.example.com/kol.png',
      couponCode: 'VIP50',
      locale: 'vi',
    });

    expect(bp.crewStages.assetContinuityLock.identityLockMode).toBe('single_kol_anchor');
    expect(bp.acts[1].preferredModel).toBe(CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V);
    expect(bp.acts[3].uiOverlay?.toastCopy).toContain('VIP50');
    expect(bp.acts[0].spokenHookCopy).toContain('dựng video thủ công');
  });
});

describe('jianying-fcpxml-draft-exporter', () => {
  const sampleTimeline: CinemaTimelineInput = {
    projectId: 'proj_cn_01',
    title: 'Micro-Drama <Act 1 & 2> "Live"\u0007',
    videoTracks: [
      { id: 'v1', name: 'Act 1 Hook', sourceUri: 'https://cdn.example.com/a1.mp4', startMs: 0, durationMs: 3000, lane: 0 },
      { id: 'v2', name: 'KOL PiP', sourceUri: 'https://cdn.example.com/pip.mp4', startMs: 6500, durationMs: 9000, lane: 1 },
    ],
    audioTracks: [
      { id: 'a1', name: 'VO & Music', sourceUri: 'https://cdn.example.com/vo.mp3', startMs: 0, durationMs: 21500, volumeDb: -6 },
    ],
    subtitleCues: [
      { id: 's1', text: 'Use <SOPHIA30> & save "30%" today\'s deal', startMs: 15500, durationMs: 6000, stylePreset: 'coupon_toast' },
    ],
  };

  it('exports CapCut / JianYing draft_content.json with separate lane tracks and microsecond timeranges', () => {
    const draft = exportJianYingDraftJson(sampleTimeline);

    expect(draft.canvas_config).toEqual({ width: 1080, height: 1920, ratio: '9:16' });
    expect(draft.fps).toBe(30);
    expect(draft.duration).toBe(21_500_000);
    expect(draft.materials.videos).toHaveLength(2);
    expect(draft.tracks.map((t) => t.id)).toEqual([
      'track_video_lane_0',
      'track_video_lane_1',
      'track_audio_lane_-1',
      'track_text_subtitles',
    ]);
    expect(draft.tracks[1].segments[0].target_timerange).toEqual({ start: 6_500_000, duration: 9_000_000 });
    expect(draft.tracks[2].segments[0].volume).toBeCloseTo(0.501, 2);
  });

  it('exports DTD-valid FCPXML 1.10 with <media-rep>, <effect>, <gap> anchor, <text-style-def>, and XML escaping', () => {
    const xml = exportFcpxml110(sampleTimeline);

    expect(xml).toContain('<!DOCTYPE fcpxml>');
    expect(xml).toContain('<fcpxml version="1.10">');
    expect(xml).toContain('<media-rep kind="original-media" src="https://cdn.example.com/a1.mp4"/>');
    expect(xml).toContain('<effect id="r_title" name="Basic Title"');
    expect(xml).toContain('<gap name="Timeline Base" offset="0s"');
    expect(xml).toContain('<title ref="r_title" name="s1" lane="2"');
    expect(xml).toContain('<text-style-def id="ts_0_s1">');
    expect(xml).toContain('Micro-Drama &lt;Act 1 &amp; 2&gt; &quot;Live&quot;');
    expect(xml).not.toContain('\u0007');
    expect(xml).toContain('Use &lt;SOPHIA30&gt; &amp; save &quot;30%&quot; today&apos;s deal');
  });

  it('rejects non-https or private sourceUri in both JianYing and FCPXML exporters', () => {
    const badTimeline: CinemaTimelineInput = {
      ...sampleTimeline,
      videoTracks: [{ id: 'v_bad', name: 'Bad', sourceUri: 'file:///etc/passwd', startMs: 0, durationMs: 1000 }],
    };
    expect(() => exportJianYingDraftJson(badTimeline)).toThrow(/INVALID_MEDIA_URL/);
    expect(() => exportFcpxml110(badTimeline)).toThrow(/INVALID_MEDIA_URL/);
  });
});
