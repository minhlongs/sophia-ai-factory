import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';

const mockResilientChatCompletion = vi.fn();
const mockGetEnterpriseDealById = vi.fn();
const mockUpdateEnterpriseDeal = vi.fn();
const mockGetLeadEnrichmentByDomain = vi.fn();
const mockVerifyProposalQuality = vi.fn();
const mockParseProposalSections = vi.fn();

vi.mock('@/seed/inference/openrouter-client', () => ({
  resilientChatCompletion: (...args: unknown[]) => mockResilientChatCompletion(...args),
}));

vi.mock('../../enterprise-deal-repo', () => ({
  getEnterpriseDealById: (...args: unknown[]) => mockGetEnterpriseDealById(...args),
  updateEnterpriseDeal: (...args: unknown[]) => mockUpdateEnterpriseDeal(...args),
  getLeadEnrichmentByDomain: (...args: unknown[]) => mockGetLeadEnrichmentByDomain(...args),
}));

vi.mock('../types', () => ({
  verifyProposalQuality: (...args: unknown[]) => mockVerifyProposalQuality(...args),
  parseProposalSections: (...args: unknown[]) => mockParseProposalSections(...args),
}));

vi.mock('../pricing-calculator', () => ({
  buildCanonicalEnglishProposal: vi.fn(() => '## 1. Executive Summary\nCanonical EN proposal'),
}));

vi.mock('../terms-generator', () => ({
  buildCanonicalVietnameseProposal: vi.fn(() => '## 1. Tóm tắt điều hành\nCanonical VI proposal'),
}));

import { generateEnterpriseProposal } from '../proposal-service';

const mockDb = {} as unknown as D1Database;

function makeDeal(overrides: Record<string, unknown> = {}) {
  return {
    id: 'deal_1',
    companyName: 'Acme Corp',
    companyDomain: 'acme.com',
    leadName: 'Jane Doe',
    leadTitle: 'VP Engineering',
    dealValueEstimateCents: 10_000_000,
    requestedMcuMonthly: 200_000,
    dealStage: 'qualified',
    ...overrides,
  };
}

describe('generateEnterpriseProposal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetLeadEnrichmentByDomain.mockResolvedValue({ industry: 'SaaS' });
    mockUpdateEnterpriseDeal.mockResolvedValue(undefined);
    mockParseProposalSections.mockReturnValue([{ heading: '1', content: 'body' }]);
  });

  it('throws when enterprise deal is not found', async () => {
    mockGetEnterpriseDealById.mockResolvedValue(null);
    await expect(generateEnterpriseProposal(mockDb, 'missing_deal')).rejects.toThrow(
      'Enterprise deal not found: missing_deal',
    );
  });

  it('uses AI response when quality check passes and advances deal stage to proposal_sent', async () => {
    mockGetEnterpriseDealById.mockResolvedValue(makeDeal());
    mockResilientChatCompletion.mockResolvedValue('## 1. Executive Summary\nAI generated proposal');
    mockVerifyProposalQuality.mockReturnValue({ passed: true, wordCount: 1500, missingSections: [] });

    const res = await generateEnterpriseProposal(mockDb, 'deal_1', 'en', 'sk-or-test');

    expect(res.qualityPassed).toBe(true);
    expect(res.fullMarkdown).toContain('AI generated proposal');
    expect(res.title).toBe('Enterprise Solution Proposal — Acme Corp');
    expect(mockUpdateEnterpriseDeal).toHaveBeenCalledWith(
      mockDb,
      'deal_1',
      expect.objectContaining({ dealStage: 'proposal_sent', proposalLanguage: 'en' }),
    );
  });

  it('falls back to canonical Vietnamese template when AI response fails quality check', async () => {
    mockGetEnterpriseDealById.mockResolvedValue(makeDeal({ dealStage: 'negotiation', leadTitle: null }));
    mockGetLeadEnrichmentByDomain.mockResolvedValue(null);
    mockResilientChatCompletion.mockResolvedValue('too short');
    mockVerifyProposalQuality
      .mockReturnValueOnce({ passed: false, wordCount: 2, missingSections: ['2'] })
      .mockReturnValueOnce({ passed: true, wordCount: 1300, missingSections: [] });

    const res = await generateEnterpriseProposal(mockDb, 'deal_1', 'vi');

    expect(res.fullMarkdown).toContain('Canonical VI proposal');
    expect(res.title).toBe('Đề Xuất Giải Pháp Doanh Nghiệp — Acme Corp');
    expect(mockUpdateEnterpriseDeal).toHaveBeenCalledWith(
      mockDb,
      'deal_1',
      expect.objectContaining({ dealStage: 'negotiation', proposalLanguage: 'vi' }),
    );
  });

  it('falls back to canonical English template when OpenRouter throws', async () => {
    mockGetEnterpriseDealById.mockResolvedValue(makeDeal({ dealStage: 'new_lead' }));
    mockResilientChatCompletion.mockRejectedValue(new Error('OpenRouter 503'));
    mockVerifyProposalQuality.mockReturnValue({ passed: true, wordCount: 1400, missingSections: [] });

    const res = await generateEnterpriseProposal(mockDb, 'deal_1', 'en');

    expect(res.fullMarkdown).toContain('Canonical EN proposal');
    expect(mockUpdateEnterpriseDeal).toHaveBeenCalledWith(
      mockDb,
      'deal_1',
      expect.objectContaining({ dealStage: 'proposal_sent' }),
    );
  });
});
