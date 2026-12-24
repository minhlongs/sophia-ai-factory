/**
 * @module seed/config/compliance-lexical-rules
 * Prohibited financial, promotional, and synthetic testimonial claim patterns per
 * FTC 16 C.F.R. § 255, FTC 16 C.F.R. Part 465, CFTC Rule 4.41, and
 * EU MiCA Regulation (EU 2023/1114) Art. 7 & 53.
 */

export type PresenterMode = 'ai_avatar' | 'real_human_creator' | 'screen_only_voiceover';

export interface LexicalRuleViolation {
  ruleId: string;
  matchedPhrase: string;
  regulatoryBasis: string;
  safeReplacementEn: string;
  safeReplacementVi: string;
}

export interface LexicalComplianceRule {
  ruleId: string;
  pattern: RegExp;
  regulatoryBasis: string;
  safeReplacementEn: string;
  safeReplacementVi: string;
}

export interface FtcPart465EvaluationInput {
  scriptText: string;
  presenterMode: PresenterMode;
  /** Defaults to true for screen_only_voiceover (AI TTS voiceover). */
  isSyntheticVoice?: boolean;
}

export interface FtcPart465EvaluationResult {
  isAllowed: boolean;
  presenterMode: PresenterMode;
  blockingReason?: string;
  regulatoryRef?: string;
  requiresSyntheticDisclosure: boolean;
  violations: LexicalRuleViolation[];
  suggestedRewritesEn: string[];
  suggestedRewritesVi: string[];
  advisoryNote?: string;
}

const FTC_PART_465_RULE: LexicalComplianceRule = {
  ruleId: 'FTC_PART_465_SYNTHETIC_PERSONAL_TESTIMONIAL',
  pattern:
    /(?:\b(?:I(?:'ve| have)\s+been\s+(?:paying\s+for|using)\s+this\s+with\s+my\s+own\s+(?:money|card)\s+for\s+\d+\s+(?:days?|weeks?|months?|years?)|I\s+(?:personally\s+)?bought\s+this(?:\s+\d+\s+(?:days?|weeks?|months?|years?)\s+ago)?\s+with\s+my\s+own\s+(?:money|card|credit\s+card)|as\s+a\s+(?:real\s+)?paying\s+customer\s+for\s+the\s+past\s+(?:year|month|\d+\s+(?:months?|years?))|I\s+paid\s+full\s+price\s+(?:for\s+this|out\s+of\s+pocket)|my\s+(?:own\s+)?personal\s+experience\s+using\s+this\s+for\s+\d+\s+(?:months?|years?))\b|(?:mình|tôi|em)\s+đã\s+(?:tự\s+)?bỏ\s+tiền\s+túi\s+mua(?:\s+và)?\s+dùng(?:\s+được)?\s+\d+\s+(?:ngày|tuần|tháng|năm)\s+nay|(?:mình|tôi|em)\s+tự\s+mua\s+bằng\s+tiền\s+túi|với\s+tư\s+cách\s+khách\s+hàng\s+trả\s+phí\s+(?:thật|thực\s+tế)\s+suốt\s+\d+\s+(?:tháng|năm))/i,
  regulatoryBasis: 'FTC 16 C.F.R. Part 465 (§ 465.2 Fake or False Consumer Reviews & Testimonials)',
  safeReplacementEn: 'In this live screen walkthrough, here is how the workflow performs...',
  safeReplacementVi: 'Trong bản quay màn hình thực tế này, đây là tốc độ xử lý của công cụ...',
};

export const SYNTHETIC_AVATAR_TESTIMONIAL_RULES: readonly LexicalComplianceRule[] = [
  FTC_PART_465_RULE,
];

export const PROHIBITED_LEXICAL_RULES: readonly LexicalComplianceRule[] = [
  {
    ruleId: 'GUARANTEED_PROFIT_CLAIM',
    pattern: /\b(guaranteed\s+profit|guaranteed\s+returns?|cam\s+kết\s+lợi\s+nhuận|lãi\s+chắc\s+chắn\s+100%)\b/i,
    regulatoryBasis: 'FTC 16 C.F.R. § 255 / CFTC Rule 4.41',
    safeReplacementEn: 'historical performance metrics (not a guarantee of future results)',
    safeReplacementVi: 'số liệu hiệu suất lịch sử (không cam kết lợi nhuận tương lai)',
  },
  {
    ruleId: 'ZERO_RISK_CLAIM',
    pattern: /\b(risk[-\s]?free\s+(?:return|trading|profit)|zero\s+risk\s+crypto|không\s+rủi\s+ro|an\s+toàn\s+tuyệt\s+đối\s+100%)\b/i,
    regulatoryBasis: 'EU MiCA Art. 7 (Fair, clear and not misleading information)',
    safeReplacementEn: 'risk-managed strategy (digital assets carry high volatility risk)',
    safeReplacementVi: 'chiến lược quản trị rủi ro (tài sản số có biến động cao)',
  },
  {
    ruleId: 'UNREALISTIC_WIN_RATE_CLAIM',
    pattern: /\b(100%\s+win\s*rate|never\s+lose\s+a\s+trade|thắng\s+100%|bất\s+bại\s+mọi\s+lệnh)\b/i,
    regulatoryBasis: 'CFTC Rule 4.41 Hypothetical Performance',
    safeReplacementEn: 'backtested strategy with documented risk parameters',
    safeReplacementVi: 'chiến lược đã kiểm thử backtest với thông số rủi ro minh bạch',
  },
  {
    ruleId: 'EXTREME_MULTIPLIER_PROMISE',
    pattern: /\b(guaranteed\s+100x|easy\s+100x\s+tonight|chắc\s+chắn\s+x100\s+tài\s+khoản)\b/i,
    regulatoryBasis: 'FTC Deceptive Earnings Claims Guide',
    safeReplacementEn: 'asymmetric market opportunity with high capital risk',
    safeReplacementVi: 'cơ hội thị trường biên độ lớn đi kèm rủi ro vốn cao',
  },
  FTC_PART_465_RULE,
];

/**
 * Evaluates a video script against FTC 16 C.F.R. Part 465 synthetic testimonial rules.
 * Strictly blocks fabricated 1st-person ownership/purchase claims when spoken by an AI avatar
 * (or synthetic voiceover), while permitting genuine disclosures from verified human creators.
 */
export function evaluateFtcPart465AvatarScript(
  input: FtcPart465EvaluationInput,
): FtcPart465EvaluationResult {
  const { scriptText, presenterMode, isSyntheticVoice } = input;
  const requiresSyntheticDisclosure =
    presenterMode === 'ai_avatar' ||
    (presenterMode === 'screen_only_voiceover' && (isSyntheticVoice ?? true));

  if (presenterMode === 'real_human_creator') {
    return {
      isAllowed: true,
      presenterMode,
      requiresSyntheticDisclosure: false,
      violations: [],
      suggestedRewritesEn: [],
      suggestedRewritesVi: [],
      advisoryNote:
        'Verified human creator permitted for genuine first-person experience; ensure FTC 16 C.F.R. § 255 material connection disclosure is visible.',
    };
  }

  const enforceSyntheticGuard =
    presenterMode === 'ai_avatar' ||
    (presenterMode === 'screen_only_voiceover' && (isSyntheticVoice ?? true));

  if (!enforceSyntheticGuard) {
    return {
      isAllowed: true,
      presenterMode,
      requiresSyntheticDisclosure: false,
      violations: [],
      suggestedRewritesEn: [],
      suggestedRewritesVi: [],
    };
  }

  const violations: LexicalRuleViolation[] = [];
  for (const rule of SYNTHETIC_AVATAR_TESTIMONIAL_RULES) {
    const match = rule.pattern.exec(scriptText);
    if (match) {
      violations.push({
        ruleId: rule.ruleId,
        matchedPhrase: match[0],
        regulatoryBasis: rule.regulatoryBasis,
        safeReplacementEn: rule.safeReplacementEn,
        safeReplacementVi: rule.safeReplacementVi,
      });
    }
  }

  if (violations.length > 0) {
    return {
      isAllowed: false,
      presenterMode,
      blockingReason: `FTC_PART_465_SYNTHETIC_TESTIMONIAL_BLOCKED: ${violations[0].ruleId}`,
      regulatoryRef: violations[0].regulatoryBasis,
      requiresSyntheticDisclosure,
      violations,
      suggestedRewritesEn: violations.map((v) => v.safeReplacementEn),
      suggestedRewritesVi: violations.map((v) => v.safeReplacementVi),
    };
  }

  return {
    isAllowed: true,
    presenterMode,
    requiresSyntheticDisclosure,
    violations: [],
    suggestedRewritesEn: [],
    suggestedRewritesVi: [],
  };
}
