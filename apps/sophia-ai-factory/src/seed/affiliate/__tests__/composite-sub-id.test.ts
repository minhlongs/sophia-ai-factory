import { describe, it, expect } from 'vitest';
import {
  encodeCompositeSubId,
  parseCompositeSubId,
  generateShortClickId,
} from '../composite-sub-id';

describe('composite-sub-id helper', () => {
  it('round-trips linkId and clickId via encodeCompositeSubId / parseCompositeSubId', () => {
    const clickId = generateShortClickId();
    const encoded = encodeCompositeSubId('Ab12Cd34', clickId);
    expect(encoded).toBe(`Ab12Cd34.${clickId}`);

    const parsed = parseCompositeSubId(encoded);
    expect(parsed).toEqual({ linkId: 'Ab12Cd34', clickId });
  });

  it('remains 100% backward-compatible with legacy single-token linkId', () => {
    expect(parseCompositeSubId('Ab12Cd34')).toEqual({ linkId: 'Ab12Cd34', clickId: null });
    expect(parseCompositeSubId('  Ab12Cd34  ')).toEqual({ linkId: 'Ab12Cd34', clickId: null });
  });

  it('handles null, undefined, empty, and malformed multi-dot values safely', () => {
    expect(parseCompositeSubId(null)).toEqual({ linkId: '', clickId: null });
    expect(parseCompositeSubId(undefined)).toEqual({ linkId: '', clickId: null });
    expect(parseCompositeSubId('   ')).toEqual({ linkId: '', clickId: null });
    expect(parseCompositeSubId('a.b.c')).toEqual({ linkId: 'a.b.c', clickId: null });
    expect(parseCompositeSubId('.clk_abc123456789')).toEqual({
      linkId: '.clk_abc123456789',
      clickId: null,
    });
    expect(parseCompositeSubId('Ab12Cd34.')).toEqual({
      linkId: 'Ab12Cd34.',
      clickId: null,
    });
  });

  it('generates URL-safe clk_<12 base62 chars> click IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const id = generateShortClickId();
      expect(id).toMatch(/^clk_[0-9A-Za-z]{12}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(50);
  });
});
