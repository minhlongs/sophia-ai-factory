/**
 * Deep Research Optional MASTER BYOK Provider Catalog & Key Format Validators.
 * Zero-COGS ($0.00 Sophia spend) BYOK slots in AES-GCM-256 `user_api_keys`:
 *   - `firecrawl` (Firecrawl web/pricing/ToS crawler)
 *   - `scrapecreators` (ScrapeCreators TikTok/YouTube/Reddit/Ad-Library intelligence)
 *   - `monid` (Monid.ai optional pay-per-call global market intelligence with free `/v1/discover` & `/v1/inspect`)
 *
 * Layer: tree (imports seed/tree only)
 * @module tree/byok/deep-research-provider-catalog
 */

export const DEEP_RESEARCH_BYOK_PROVIDERS = ['firecrawl', 'scrapecreators', 'monid'] as const;
export type DeepResearchByokProvider = (typeof DEEP_RESEARCH_BYOK_PROVIDERS)[number];
export type DeepResearchProviderCategory =
  | 'web_crawler_and_tos'
  | 'social_and_ad_library'
  | 'global_market_intel';

export interface DeepResearchBilingualText {
  readonly vi: string;
  readonly en: string;
}

export interface DeepResearchProviderSpec {
  readonly id: DeepResearchByokProvider;
  readonly category: DeepResearchProviderCategory;
  readonly optional: true;
  readonly sophiaOperatorCogsUsd: '$0.00';
  readonly docsUrl: string;
  readonly label: DeepResearchBilingualText;
  readonly description: DeepResearchBilingualText;
}

export const DEEP_RESEARCH_BYOK_CATALOG: Readonly<
  Record<DeepResearchByokProvider, DeepResearchProviderSpec>
> = {
  firecrawl: {
    id: 'firecrawl',
    category: 'web_crawler_and_tos',
    optional: true,
    sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://docs.firecrawl.dev/',
    label: {
      vi: 'Firecrawl — Cào Web, Bảng Giá & Điều Khoản Affiliate (Tùy chọn)',
      en: 'Firecrawl — Live Pricing, Docs & Affiliate ToS Crawler (Optional)',
    },
    description: {
      vi: 'Quét trực tiếp landing page, trang giá và điều khoản affiliate (phát hiện bẫy cookie < free trial) bằng khóa BYOK của bạn.',
      en: 'Crawls target landing pages, pricing tables, and affiliate ToS (detecting cookie < trial traps) using your own BYOK key.',
    },
  },
  scrapecreators: {
    id: 'scrapecreators',
    category: 'social_and_ad_library',
    optional: true,
    sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://docs.scrapecreators.com/',
    label: {
      vi: 'ScrapeCreators — Video Viral, Reddit & Thư Viện Quảng Cáo (Tùy chọn)',
      en: 'ScrapeCreators — TikTok/YouTube Outliers, Reddit VoC & Ad Library (Optional)',
    },
    description: {
      vi: 'Mổ xẻ 5 video viral bản địa, trích nguyên văn nỗi đau người mua trên Reddit/TikTok và 5 mẫu quảng cáo chạy lâu của đối thủ.',
      en: 'Autopsies 5 native viral outliers, extracts verbatim Reddit/TikTok buyer pains, and inspects 5 long-running competitor ads.',
    },
  },
  monid: {
    id: 'monid',
    category: 'global_market_intel',
    optional: true,
    sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://monid.ai/',
    label: {
      vi: 'Monid.ai — Tình Báo Thị Trường 10 Quốc Gia (Tùy chọn MASTER)',
      en: 'Monid.ai — 10-Country B2B Market Intelligence (Optional MASTER)',
    },
    description: {
      vi: 'Kiểm tra /v1/discover & /v1/inspect miễn phí ($0.00) với khóa trần ngân sách trước khi gọi dữ liệu thị trường toàn cầu.',
      en: 'Runs free $0.00 /v1/discover & /v1/inspect price checks with a hard micro-budget cap before querying global market intelligence.',
    },
  },
};

export function isDeepResearchByokProvider(value: string): value is DeepResearchByokProvider {
  return (DEEP_RESEARCH_BYOK_PROVIDERS as readonly string[]).includes(value);
}

export type DeepResearchByokKeyValidationErrorCode =
  | 'EMPTY_KEY'
  | 'WHITESPACE_OR_CONTROL_CHARS'
  | 'KEY_TOO_SHORT'
  | 'KEY_TOO_LONG'
  | 'URL_PASTED_INSTEAD_OF_KEY';

export type DeepResearchByokKeyValidationResult =
  | { readonly ok: true; readonly trimmedKey: string }
  | {
      readonly ok: false;
      readonly code: DeepResearchByokKeyValidationErrorCode;
      readonly message: string;
    };

const MIN_DEEP_RESEARCH_KEY_LENGTH = 12;
const MAX_DEEP_RESEARCH_KEY_LENGTH = 512;

function hasDisallowedKeyChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) return true;
  }
  return false;
}

export function validateDeepResearchByokKeyFormat(
  provider: DeepResearchByokProvider,
  rawKey: string,
): DeepResearchByokKeyValidationResult {
  const trimmedKey = rawKey.trim();
  if (!trimmedKey) {
    return { ok: false, code: 'EMPTY_KEY', message: `${provider} API key cannot be empty.` };
  }
  if (/^https?:\/\//i.test(trimmedKey)) {
    return {
      ok: false,
      code: 'URL_PASTED_INSTEAD_OF_KEY',
      message: `Paste your ${provider} API key rather than a web URL.`,
    };
  }
  if (trimmedKey.length > MAX_DEEP_RESEARCH_KEY_LENGTH) {
    return {
      ok: false,
      code: 'KEY_TOO_LONG',
      message: `${provider} API key must not exceed ${MAX_DEEP_RESEARCH_KEY_LENGTH} characters.`,
    };
  }
  if (hasDisallowedKeyChars(trimmedKey)) {
    return {
      ok: false,
      code: 'WHITESPACE_OR_CONTROL_CHARS',
      message: `${provider} API key must contain only printable ASCII without spaces.`,
    };
  }
  if (trimmedKey.length < MIN_DEEP_RESEARCH_KEY_LENGTH) {
    return {
      ok: false,
      code: 'KEY_TOO_SHORT',
      message: `${provider} API key must be at least ${MIN_DEEP_RESEARCH_KEY_LENGTH} characters.`,
    };
  }
  return { ok: true, trimmedKey };
}
