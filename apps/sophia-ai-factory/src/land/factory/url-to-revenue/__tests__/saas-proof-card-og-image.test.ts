import { describe, it, expect } from 'vitest';
import { extractSaasProofCardFromHtml } from '../saas-proof-card-extractor';

describe('extractSaasProofCardFromHtml og:image extraction', () => {
  it('extracts absolute og:image URL regardless of attribute order', () => {
    const html = `
      <html>
        <head>
          <title>ElevenLabs AI — Voice Platform</title>
          <meta content="https://elevenlabs.io/cover.png" property="og:image" />
        </head>
        <body>
          <h2>Studio AI Voice Generation</h2>
          <p>Free tier available, paid plans starting at $5/mo.</p>
        </body>
      </html>
    `;
    const card = extractSaasProofCardFromHtml('https://elevenlabs.io', html);
    expect(card.ogImageUrl).toBe('https://elevenlabs.io/cover.png');
    expect(card.pricingSignals.length).toBeGreaterThan(0);
  });

  it('resolves relative og:image against page origin and falls back to twitter:image', () => {
    const html = `
      <html>
        <head>
          <title>Acme SaaS</title>
          <meta name="twitter:image" content="/assets/hero-card.png" />
        </head>
        <body><h1>Acme SaaS</h1></body>
      </html>
    `;
    const card = extractSaasProofCardFromHtml('https://acme.example/pricing', html);
    expect(card.ogImageUrl).toBe('https://acme.example/assets/hero-card.png');
  });

  it('rejects private/loopback and non-HTTPS og:image URLs (SSRF guard)', () => {
    const html = `
      <html>
        <head>
          <title>Unsafe Meta</title>
          <meta property="og:image" content="http://127.0.0.1/secret.png" />
          <meta name="twitter:image" content="https://169.254.169.254/latest/meta-data/" />
        </head>
        <body><h1>Unsafe Meta</h1></body>
      </html>
    `;
    const card = extractSaasProofCardFromHtml('https://safe.example', html);
    expect(card.ogImageUrl).toBeUndefined();
  });

  it('rejects valuation stats ($1B, $1.1B, $50M) and bare $1 while extracting real subscription prices', () => {
    const html = `
      <html>
        <head><title>ElevenLabs AI</title></head>
        <body>
          <p>Backed at a $1.1B valuation with Starting at $1,000 million volume, from $1,200M, Starting at $1.5 B, and $50M Series B.</p>
          <p>Save $1 every time or try our Free plan, Starting at $5, Pro $22/mo, or Enterprise pricing.</p>
        </body>
      </html>
    `;
    const card = extractSaasProofCardFromHtml('https://elevenlabs.io', html);
    expect(card.pricingSignals).not.toContain('$1');
    expect(card.pricingSignals).not.toContain('$1.1');
    expect(card.pricingSignals).not.toContain('$50');
    expect(card.pricingSignals.some((s) => /\$22\/mo/i.test(s))).toBe(true);
    expect(card.pricingSignals.some((s) => /starting at \$5/i.test(s))).toBe(true);
    expect(card.pricingSignals.some((s) => /free plan/i.test(s))).toBe(true);
    expect(card.pricingSignals.some((s) => /enterprise pricing/i.test(s))).toBe(true);
  });
});
