import { describe, it, expect } from 'vitest';
import { breakJapaneseBunsetsu, wrapWords } from '../line-wrapper';

describe('breakJapaneseBunsetsu', () => {
  it('returns empty array for empty text and single element when within maxCpl', () => {
    expect(breakJapaneseBunsetsu('')).toEqual([]);
    expect(breakJapaneseBunsetsu('こんにちは世界', 16)).toEqual(['こんにちは世界']);
  });

  it('splits Japanese sentences on punctuation and bunsetsu particles under maxCpl', () => {
    const text = '今日はとても良い天気ですね。明日から新しいプロジェクトを始めます！';
    const lines = breakJapaneseBunsetsu(text, 16);

    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(16);
    }
    expect(lines.join('')).toBe(text);
  });

  it('hard-slices oversized unbroken runs without particles or punctuation', () => {
    const unbroken = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ';
    const lines = breakJapaneseBunsetsu(unbroken, 10);

    expect(lines).toEqual([
      'アイウエオカキクケコ',
      'サシスセソタチツテト',
      'ナニヌネノ',
    ]);
  });

  it('handles two-character particles when chunk length >= 4', () => {
    const text = '動画制作から公開まで自動で完了するので安心です';
    const lines = breakJapaneseBunsetsu(text, 12);

    expect(lines.join('')).toBe(text);
    expect(lines.every((l) => l.length <= 12)).toBe(true);
  });
});

describe('wrapWords', () => {
  it('returns empty array for empty text and single line when within maxCpl', () => {
    expect(wrapWords('', 20)).toEqual([]);
    expect(wrapWords('Short caption', 20)).toEqual(['Short caption']);
  });

  it('wraps Latin text greedily at word boundaries', () => {
    const result = wrapWords('Sophia AI Factory automates short form video production', 20);
    expect(result).toEqual([
      'Sophia AI Factory',
      'automates short form',
      'video production',
    ]);
  });
});
