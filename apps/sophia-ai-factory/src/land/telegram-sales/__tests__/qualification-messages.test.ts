import { afterEach, describe, expect, it } from 'vitest';
import { buildSolo100OfferMessage } from '../qualification/qualification-messages';

describe('buildSolo100OfferMessage', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('omits the VND hint while VN rails are on standby', () => {
    process.env.FEATURE_PAYOS = 'false';
    const message = buildSolo100OfferMessage();
    expect(message).toContain('*$99/tháng*');
    expect(message).not.toContain('2.475.000');
    expect(message).not.toMatch(/VNĐ|VNĐ|đ\)/);
  });

  it('includes the VND hint when VN rails are enabled', () => {
    process.env.FEATURE_PAYOS = 'true';
    expect(buildSolo100OfferMessage()).toContain('~ 2.475.000đ');
  });
});
