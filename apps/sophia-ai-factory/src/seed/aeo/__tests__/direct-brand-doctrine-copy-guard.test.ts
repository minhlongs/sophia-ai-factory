import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AFFILIATE_NETWORKS_LIST } from '../ground-truth-catalog';

const APP_ROOT = resolve(__dirname, '../../../..');

const GUARDED_DIRECTORIES = [
  'src/seed/aeo',
  'src/tree/aeo',
  'src/tree/handover/runbook',
  'src/seed/guide',
  'src/app/[locale]/guide',
  'src/components/stitch/v2',
] as const;

const LEGACY_17_NETWORK_PATTERN =
  /\b17(?:[\s-]+(?:mạng|affiliate\s+networks?|networks?|chữ\s+ký|signatures?|nets?))(?![A-Za-z0-9_])/iu;

const DOMAIN_B_NOWPAYMENTS_PAYOUT_PATTERN =
  /(?:payouts\s*(?::|via)\s*NOWPayments|Rút tiền:\s*NOWPayments|về ví NOWPayments USDT|hoa hồng S2S[^.;\n]*(?:qua|bằng|về ví)\s*NOWPayments USDT|S2S commissions[^.;\n]*settle via\s*(?:\*\*)?NOWPayments USDT)/i;

const BANNED_INTERMEDIARY_NETWORKS = [
  'PartnerStack',
  'Impact',
  'ClickBank',
  'ShareASale',
  'Awin',
  'CJ',
] as const;

function collectSourceFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dirPath)) {
    if (entry === '__tests__' || entry === 'node_modules') continue;
    const fullPath = join(dirPath, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Direct-Brand Zero-Payout No-Shopify Doctrine Copy Guard', () => {
  it('enforces regex precision on plural English, hyphenated, and Vietnamese diacritic legacy strings', () => {
    expect(LEGACY_17_NETWORK_PATTERN.test('17 networks')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17 affiliate networks')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17-network')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17-net')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17 signatures')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17 chữ ký')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('17 mạng')).toBe(true);
    expect(LEGACY_17_NETWORK_PATTERN.test('6 Direct-Brand SaaS stacks')).toBe(false);
  });

  it('enforces 0 occurrences of legacy "17 networks / 17 mạng / 17 signatures / 17-net" drift across AEO, Runbooks, Guide, and Stitch v2', () => {
    const violations: string[] = [];

    for (const relDir of GUARDED_DIRECTORIES) {
      const absDir = join(APP_ROOT, relDir);
      for (const filePath of collectSourceFiles(absDir)) {
        const content = readFileSync(filePath, 'utf8');
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          if (LEGACY_17_NETWORK_PATTERN.test(line)) {
            const relFile = filePath.slice(APP_ROOT.length + 1);
            violations.push(`${relFile}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces 0 Domain B affiliate payout via NOWPayments USDT leaks across Guide, Runbooks, and AEO', () => {
    const violations: string[] = [];

    for (const relDir of [
      'src/seed/aeo',
      'src/tree/aeo',
      'src/tree/handover/runbook',
      'src/seed/guide',
      'src/app/[locale]/guide',
    ] as const) {
      const absDir = join(APP_ROOT, relDir);
      for (const filePath of collectSourceFiles(absDir)) {
        const content = readFileSync(filePath, 'utf8');
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          if (DOMAIN_B_NOWPAYMENTS_PAYOUT_PATTERN.test(line)) {
            const relFile = filePath.slice(APP_ROOT.length + 1);
            violations.push(`${relFile}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces AFFILIATE_NETWORKS_LIST contains strictly Direct-Brand SaaS stacks and 0 banned intermediary marketplaces', () => {
    expect(AFFILIATE_NETWORKS_LIST).toEqual([
      'FirstPromoter (Direct SaaS)',
      'Rewardful (Direct SaaS)',
      'Tolt (Direct SaaS)',
      'PromoteKit (Direct SaaS)',
      'Direct SaaS Partner Portal',
      'Custom Direct SaaS Attribution',
    ]);

    const joined = AFFILIATE_NETWORKS_LIST.join(' ');
    for (const banned of BANNED_INTERMEDIARY_NETWORKS) {
      expect(joined).not.toMatch(new RegExp(`\\b${banned}\\b`, 'i'));
    }
  });
});
