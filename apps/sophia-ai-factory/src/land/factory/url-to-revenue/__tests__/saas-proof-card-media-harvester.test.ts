import { describe, it, expect } from 'vitest';
import { extractSaasProofCardFromHtml } from '../saas-proof-card-extractor';
import {
  extractDemoVideoUrls,
  extractFeatureImageUrls,
} from '../saas-proof-card-media-harvester';

describe('Tier-1 SaaS demo <video> & feature UI harvester', () => {
  it('harvests up to 2 vendor-embedded HTTPS .mp4/.webm demo videos and resolves relative paths', () => {
    const html = `
      <html>
        <head><title>Linear — Plan and Build Products</title></head>
        <body>
          <video autoplay muted loop src="/assets/hero-demo.mp4"></video>
          <video controls>
            <source src="https://cdn.linear.app/demos/triage-flow" type="video/webm" />
            <source src="https://cdn.linear.app/demos/third-ignored.mp4" type="video/mp4" />
          </video>
        </body>
      </html>
    `;

    const card = extractSaasProofCardFromHtml('https://linear.app/features', html);
    expect(card.demoVideoUrls).toEqual([
      'https://linear.app/assets/hero-demo.mp4',
      'https://cdn.linear.app/demos/triage-flow',
    ]);
  });

  it('rejects YouTube/Vimeo embeds, private IPs, HTTP, and data: URIs for demo videos', () => {
    const base = new URL('https://acme.example');
    const html = `
      <video src="https://www.youtube.com/watch?v=abc123.mp4"></video>
      <video src="https://player.vimeo.com/video/999.mp4"></video>
      <video src="http://127.0.0.1/internal.mp4"></video>
      <video src="https://169.254.169.254/latest/meta.mp4"></video>
      <video src="data:video/mp4;base64,AAAA"></video>
      <video src="http://insecure.example/demo.mp4"></video>
      <source src="https://cdn.acme.example/product-tour.mp4" type="video/mp4" />
    `;

    expect(extractDemoVideoUrls(html, base)).toEqual([
      'https://cdn.acme.example/product-tour.mp4',
    ]);
  });

  it('harvests up to 3 product UI feature images while skipping icons, avatars, trackers, and SVGs', () => {
    const base = new URL('https://elevenlabs.io');
    const html = `
      <img src="/favicon.ico" alt="favicon" />
      <img src="/assets/logo.svg" alt="Company Logo" />
      <img src="/img/avatar-ceo.png" alt="Founder avatar" />
      <img src="/img/pixel-1x1.png" width="1" height="1" />
      <img src="/img/tiny-thumb.png" width="64" height="64" />
      <img src="/ui/studio-dashboard.png" width="1280" height="720" alt="Voice Studio Dashboard" />
      <img src="https://cdn.elevenlabs.io/ui/dubbing-timeline.webp" alt="Dubbing Timeline" />
      <img src="/ui/api-playground.jpg" alt="API Playground" />
      <img src="/ui/fourth-extra.png" alt="Extra Screen" />
    `;

    expect(extractFeatureImageUrls(html, base)).toEqual([
      'https://elevenlabs.io/ui/studio-dashboard.png',
      'https://cdn.elevenlabs.io/ui/dubbing-timeline.webp',
      'https://elevenlabs.io/ui/api-playground.jpg',
    ]);
  });

  it('omits demoVideoUrls and featureImageUrls on SaasProofCard when none are found', () => {
    const html = '<html><head><title>Plain SaaS</title></head><body><h1>Hello</h1></body></html>';
    const card = extractSaasProofCardFromHtml('https://plain.example', html);
    expect(card.demoVideoUrls).toBeUndefined();
    expect(card.featureImageUrls).toBeUndefined();
  });
});
