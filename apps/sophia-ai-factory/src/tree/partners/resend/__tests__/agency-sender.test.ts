import { describe, it, expect } from 'vitest';
import { getAgencyEmailSender } from '../agency-sender';

describe('getAgencyEmailSender', () => {
  it('extracts name and email from customEmailSender with angle brackets', () => {
    expect(
      getAgencyEmailSender({
        customEmailSender: 'Apex Media <hello@apexmedia.com>',
      }),
    ).toBe('Apex Media <hello@apexmedia.com>');
  });

  it('handles bare angle brackets and plain email in customEmailSender', () => {
    expect(
      getAgencyEmailSender({
        customEmailSender: '<team@agency.io>',
        agencyName: 'Growth Agency',
      }),
    ).toBe('Growth Agency <team@agency.io>');

    expect(
      getAgencyEmailSender({
        customEmailSender: 'ops@agency.io',
        brandName: 'Brand Co',
      }),
    ).toBe('Brand Co <ops@agency.io>');
  });

  it('resolves senderEmail, customDomain, domainName, and default fallback', () => {
    expect(
      getAgencyEmailSender({
        senderName: 'Support Team',
        senderEmail: 'support@acme.vn',
      }),
    ).toBe('Support Team <support@acme.vn>');

    expect(
      getAgencyEmailSender({
        customDomain: 'MyBrand.COM',
      }),
    ).toBe('Agency Partner <marketing@mybrand.com>');

    expect(
      getAgencyEmailSender({
        domainName: 'Fallback.NET',
      }),
    ).toBe('Agency Partner <marketing@fallback.net>');

    expect(getAgencyEmailSender({})).toBe('Agency Partner <marketing@agencybrand.com>');
  });

  it('sanitizes SMTP header injection and newline payloads', () => {
    const result = getAgencyEmailSender({
      senderName: 'Bcc: evil@attacker.com\r\nSubject: Hacked',
      senderEmail: 'legit@agency.com\nBcc:victim@test.com',
    });

    expect(result).toBe('evil@attacker.com <legit@agency.com>');
    expect(result).not.toContain('\r');
    expect(result).not.toContain('\n');
    expect(result.toLowerCase()).not.toContain('bcc:');
  });

  it('falls back to Agency Partner when sanitized name is empty', () => {
    const result = getAgencyEmailSender({
      senderName: 'Bcc: ""<>',
      senderEmail: 'valid@example.com',
    });
    expect(result).toBe('Agency Partner <valid@example.com>');
  });
});
