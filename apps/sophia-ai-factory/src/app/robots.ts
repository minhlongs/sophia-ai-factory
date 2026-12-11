/**
 * Robots.txt for SEO, AEO & GEO — sophia-ai-factory.minhlong-rice.workers.dev
 * Explicitly grants AI Answer Engines access to public surfaces and Dual-Read endpoints
 * while strictly blocking authenticated tenant/dashboard routes.
 */

import type { MetadataRoute } from 'next';
import { getDefaultPublicOrigin } from '@/seed/domain';

const PROTECTED_DISALLOW = [
  '/dashboard/',
  '/admin/',
  '/auth/',
  '/onboarding/',
  '/welcome/',
  '/redeem/',
  '/payment-success/',
  '/checkout/',
  '/vi/dashboard/',
  '/en/dashboard/',
  '/vi/admin/',
  '/en/admin/',
  '/vi/setup',
  '/en/setup',
  '/vi/login',
  '/en/login',
  '/vi/signup',
  '/en/signup',
  '/vi/register',
  '/en/register',
  '/vi/onboarding/',
  '/en/onboarding/',
  '/vi/welcome/',
  '/en/welcome/',
  '/vi/checkout/',
  '/en/checkout/',
  '/vi/payment-success/',
  '/en/payment-success/',
  '/vi/redeem/',
  '/en/redeem/',
];

const AI_ANSWER_ENGINE_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-Web',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
  'Amazonbot',
];

const PUBLIC_AEO_ENDPOINTS = [
  '/',
  '/llms.txt',
  '/llms-full.txt',
  '/.well-known/agent.json',
  '/api/openapi.json',
  '/api/aeo/markdown',
  '/api/aeo/indexnow',
];

export default function robots(): MetadataRoute.Robots {
  const origin = getDefaultPublicOrigin();
  return {
    rules: [
      {
        userAgent: AI_ANSWER_ENGINE_BOTS,
        allow: PUBLIC_AEO_ENDPOINTS,
        disallow: PROTECTED_DISALLOW,
      },
      {
        userAgent: '*',
        allow: PUBLIC_AEO_ENDPOINTS,
        disallow: ['/api/', ...PROTECTED_DISALLOW],
      },
    ],
    host: origin,
    sitemap: `${origin}/sitemap.xml`,
  };
}
