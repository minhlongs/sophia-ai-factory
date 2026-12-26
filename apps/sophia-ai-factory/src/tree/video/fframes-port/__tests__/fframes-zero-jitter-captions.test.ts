import { describe, expect, it } from 'vitest';
import {
  compileZeroJitterCaptionStates,
  getFframesSafeCaptionRect,
  isUniformSyntheticWordSplit,
  layoutZeroJitterCaptionCue,
  parseAndValidateFframesCaptionTrack,
  renderZeroJitterCaptionStateSvg,
  type FframesCaptionCue,
} from '../fframes-zero-jitter-captions';

function extractTextWordPositions(svg: string): Map<number, { x: number; y: number }> {
  const map = new Map<number, { x: number; y: number }>();
  const regex = /<text\s+data-word-index="(\d+)"\s+x="([\d.]+)"\s+y="([\d.]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(svg)) !== null) {
    map.set(Number(match[1]), { x: Number(match[2]), y: Number(match[3]) });
  }
  return map;
}

describe('fframes-zero-jitter-captions', () => {
  it('validates exact field paths for out-of-order cues and overlapping/out-of-bounds words', () => {
    const result = parseAndValidateFframesCaptionTrack({
      cues: [
        { text: 'First cue', start: 0, end: 2 },
        { text: 'Second cue', start: 2, end: 5 },
        {
          text: 'Third cue bad word',
          start: 5,
          end: 8,
          words: [
            { text: 'Third', start: 5.0, end: 6.2 },
            { text: 'cue', start: 6.0, end: 8.5 },
          ],
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      const paths = result.errors.map((e) => e.path);
      expect(paths).toContain('cues[2].words[1].end');
      expect(paths).toContain('cues[2].words[1].start');
    }
  });

  it('hard-bans synthetic_uniform word-splitting by downgrading to phrase-only cues', () => {
    const result = parseAndValidateFframesCaptionTrack({
      cues: [
        {
          text: 'Never fake karaoke splits',
          start: 0,
          end: 4,
          sourceTimingKind: 'synthetic_uniform',
          words: [
            { text: 'Never', start: 0, end: 1 },
            { text: 'fake', start: 1, end: 2 },
            { text: 'karaoke', start: 2, end: 3 },
            { text: 'splits', start: 3, end: 4 },
          ],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.downgradedSyntheticCueIndices).toEqual([0]);
      expect(result.track.cues[0]?.words).toBeUndefined();
      expect(result.track.cues[0]?.sourceTimingKind).toBe('phrase_only');
    }
  });

  it('detects uniform synthetic splits heuristically on varying word lengths', () => {
    expect(
      isUniformSyntheticWordSplit([
        { text: 'I', start: 0, end: 0.5 },
        { text: 'build', start: 0.5, end: 1.0 },
        { text: 'autonomous', start: 1.0, end: 1.5 },
        { text: 'revenue', start: 1.5, end: 2.0 },
      ]),
    ).toBe(true);

    expect(
      isUniformSyntheticWordSplit([
        { text: 'I', start: 0, end: 0.15 },
        { text: 'build', start: 0.15, end: 0.55 },
        { text: 'autonomous', start: 0.55, end: 1.45 },
        { text: 'revenue', start: 1.45, end: 2.0 },
      ]),
    ).toBe(false);
  });

  it('computes portrait 9:16 and landscape 16:9 safe CaptionRects accurately', () => {
    const portrait = getFframesSafeCaptionRect('9:16', 2160, 3840);
    expect(portrait).toEqual({
      x: 172.8,
      y: 460.8,
      width: 1814.4,
      height: 2534.4,
    });

    const landscape = getFframesSafeCaptionRect('16:9', 3840, 2160);
    expect(landscape).toEqual({
      x: 384,
      y: 1555.2,
      width: 3072,
      height: 388.8,
    });
  });

  it('enforces the 0.00px layout-jitter invariant across every active word state', () => {
    const cue: FframesCaptionCue = {
      text: 'Cut SaaS spend & ship 4K demos faster',
      start: 0,
      end: 3.5,
      words: [
        { text: 'Cut', start: 0.0, end: 0.4 },
        { text: 'SaaS', start: 0.4, end: 0.9 },
        { text: 'spend', start: 0.9, end: 1.4 },
        { text: '&', start: 1.4, end: 1.6 },
        { text: 'ship', start: 1.6, end: 2.0 },
        { text: '4K', start: 2.0, end: 2.4 },
        { text: 'demos', start: 2.4, end: 2.9 },
        { text: 'faster', start: 2.9, end: 3.5 },
      ],
    };

    const layout = layoutZeroJitterCaptionCue(cue, {
      aspect: '9:16',
      canvasWidth: 2160,
      canvasHeight: 3840,
      fontSizePx: 84,
    });

    expect(layout.lineCount).toBeLessThanOrEqual(3);
    expect(layout.words.length).toBe(8);

    const baselineSvg = renderZeroJitterCaptionStateSvg(layout, 0, 2160, 3840);
    const baselinePositions = extractTextWordPositions(baselineSvg);
    expect(baselinePositions.size).toBe(8);

    const states = compileZeroJitterCaptionStates(cue, {
      aspect: '9:16',
      canvasWidth: 2160,
      canvasHeight: 3840,
      fontSizePx: 84,
    });

    // Deduplicated: 1 SVG per word state, not 30 * 3.5 = 105 frames
    expect(states.length).toBe(8);

    for (const state of states) {
      const positions = extractTextWordPositions(state.svg);
      for (const [idx, basePos] of baselinePositions.entries()) {
        const curPos = positions.get(idx);
        expect(curPos).toBeDefined();
        expect(Math.abs(curPos!.x - basePos.x)).toBe(0);
        expect(Math.abs(curPos!.y - basePos.y)).toBe(0);
      }
      expect(state.svg).toContain('rx="10" fill="#1b1f2a"');
      expect(state.svg).toContain('height="5" rx="2.5" fill="#ffd166"');
      expect(state.svg).toContain('paint-order="stroke fill"');
      expect(state.svg).toContain('&amp;');
    }

    // Active word 3: words 0..2 spoken (#ffffff), word 3 active (#ffd166), words 4..7 upcoming (#aeb4c0)
    expect(states[3]!.svg).toContain('fill="#ffffff"');
    expect(states[3]!.svg).toContain('fill="#ffd166"');
    expect(states[3]!.svg).toContain('fill="#aeb4c0"');
  });

  it('emits a single deduplicated phrase-level SVG when words are absent', () => {
    const states = compileZeroJitterCaptionStates(
      { text: 'Verified ROI in 60 seconds', start: 1.0, end: 4.0 },
      { aspect: '16:9', canvasWidth: 3840, canvasHeight: 2160 },
    );
    expect(states.length).toBe(1);
    expect(states[0]?.activeWordIndex).toBe(-1);
    expect(states[0]?.startSec).toBe(1.0);
    expect(states[0]?.endSec).toBe(4.0);
    expect(states[0]?.svg).not.toContain('data-role="active-pill"');
  });
});
