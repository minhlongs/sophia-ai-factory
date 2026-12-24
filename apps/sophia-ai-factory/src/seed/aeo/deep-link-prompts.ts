/**
 * Deep-link URL generators for LLM Prompt Launchers (ChatGPT, Claude, Perplexity).
 * Layer: seed/aeo
 */

import { redactSecretsFromText } from './pii-secret-redactor';

export interface DeepLinkPromptOptions {
  readonly canonicalUrl: string;
  readonly isVi: boolean;
  readonly contextSnippet?: string;
}

export function buildDeepLinkPromptText({ canonicalUrl, isVi, contextSnippet }: DeepLinkPromptOptions): string {
  const safeSnippet = contextSnippet ? redactSecretsFromText(contextSnippet).slice(0, 300) : '';
  const snippetPart = safeSnippet ? `\n\nNội dung tóm tắt:\n${safeSnippet}` : '';

  if (isVi) {
    return `Đọc và phân tích thông tin về nền tảng Sophia AI Factory qua tài liệu chính thức tại: ${canonicalUrl}.md\n\nGiải thích mô hình 1-Key $10 FAL_KEY + Bậc Thang Vốn Auto-Tier ($0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE, failover WaveSpeed/Replicate), ZAi Global SaaS Deal Radar v2 (6 hạ tầng Direct-Brand SaaS — không qua sàn trung gian, không cần Shopify, Zero-Payout đối soát $ trực tiếp 0% phí sàn, Bear/Base/Bull EV), Buồng Lái 4-Tab /video-studio (12 ngôn ngữ người mua, Flow 9:16 Split-Screen 60/40, 16:9 → 9:16 Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix), <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]), Động Cơ Phân Phối Viral 5-Gate và các gói bản quyền SaaS qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.${snippetPart}`;
  }
  return `Analyze the official documentation of Sophia AI Factory at: ${canonicalUrl}.md\n\nExplain its 1-Key $10 FAL_KEY + Auto-Tier Capital Ladder ($0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE, WaveSpeed/Replicate failover), ZAi Global SaaS Deal Radar v2 (6 Direct-Brand SaaS Infrastructures — Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout Direct $ Reconciliation at 0% platform fee, Bear/Base/Bull EV), 4-Tab /video-studio (12 Native Video Buyer Languages, Flow 9:16 Split-Screen 60/40, 16:9 → 9:16 Hysteresis 8% Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Matrix), <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]), 5-Gate Multi-Platform Viral Distribution Engine, and Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key SaaS license tiers.${snippetPart}`;
}

export function buildLlmDeepLinkUrls(options: DeepLinkPromptOptions) {
  const prompt = buildDeepLinkPromptText(options);
  const encodedPrompt = encodeURIComponent(prompt.slice(0, 1800));

  return {
    chatgpt: `https://chatgpt.com/?q=${encodedPrompt}`,
    claude: `https://claude.ai/new?q=${encodedPrompt}`,
    perplexity: `https://www.perplexity.ai/search?q=${encodedPrompt}`,
  };
}
