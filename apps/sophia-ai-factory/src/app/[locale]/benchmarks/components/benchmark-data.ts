/**
 * Benchmark metrics and provider comparison datasets (bilingual en/vi).
 */

import type { BenchmarkItem, ProviderComparison } from './types';

export const EN_BENCHMARKS: BenchmarkItem[] = [
  { metric: "1-Key $10 FAL_KEY Monthly AI Subscription Waste", value: "$0/mo (vs $54–$120+/mo)", status: "pass" },
  { metric: "Full 20/80 Hybrid Chinese KOL MP4 (~28–30 videos/$10)", value: "~$0.32–$0.38 (-75% to -85%)", status: "pass" },
  { metric: "Auto-Tier Probe MP4 (Pre-Gated by $0 Miếu Toán)", value: "~$0.12–$0.19 ($0.00 Pre-Gate)", status: "pass" },
  { metric: "ZAi 7-Day Edge D1 Deal Lookup ($0 Markup)", value: "<15ms (140+ SaaS)", status: "pass" },
  { metric: "Sophia Media Proxy & Browser 60fps Finisher COGS", value: "0 bytes ($0 GPU Finisher)", status: "pass" },
  { metric: "Test Suite Health & Edge S2S Latency (P95)", value: "24,950+ tests · <300ms", status: "pass" },
];

export const VI_BENCHMARKS: BenchmarkItem[] = [
  { metric: "Phí thuê bao AI hàng tháng với 1 khóa $10 FAL_KEY", value: "$0/tháng (vs $54–$120+)", status: "pass" },
  { metric: "Video KOL Trung Quốc Hybrid 20/80 (~28–30 video/$10)", value: "~$0.32–$0.38 (giảm 75%–85%)", status: "pass" },
  { metric: "Video Auto-Tier Probe (Chặn kèo lỗ Miếu Toán $0)", value: "~$0.12–$0.19 (Cổng $0.00)", status: "pass" },
  { metric: "Tra cứu ZAi Deal Cache D1 7 ngày ($0 phụ thu)", value: "<15ms (140+ SaaS)", status: "pass" },
  { metric: "Chi phí proxy & dựng 60fps WebCodecs trên Sophia", value: "0 byte (Finisher $0 GPU)", status: "pass" },
  { metric: "Bộ kiểm thử tự động & độ trễ S2S Edge (P95)", value: "24.950+ bài kiểm tra · <300ms", status: "pass" },
];

export const EN_PROVIDERS: ProviderComparison[] = [
  { name: "Kuaishou Kling AI Avatar v2 ($0.0562/s · 5s Hook = $0.28)", successRate: "99%", avgTime: "35-65 sec", languages: "40+" },
  { name: "ByteDance OmniHuman v2 ($0.105/s · Expressive KOL)", successRate: "98%", avgTime: "45-85 sec", languages: "40+" },
  { name: "MiniMax Speech-02 Turbo ($0.06/1k chars) & ElevenLabs-on-Fal 0ms", successRate: "99%", avgTime: "<8 sec", languages: "32+" },
  { name: "Seedance Pro / Hailuo-02 / Kling 2.1 / Vidu Q2 & Veo 3.1 (1 FAL_KEY)", successRate: "98%", avgTime: "40-90 sec", languages: "50+" },
];

export const VI_PROVIDERS: ProviderComparison[] = [
  { name: "Kuaishou Kling AI Avatar v2 ($0.0562/s · 5s Hook = $0.28)", successRate: "99%", avgTime: "35-65 giây", languages: "40+" },
  { name: "ByteDance OmniHuman v2 ($0.105/s · KOL Biểu Cảm)", successRate: "98%", avgTime: "45-85 giây", languages: "40+" },
  { name: "MiniMax Speech-02 Turbo ($0.06/1k ký tự) & ElevenLabs-on-Fal 0ms", successRate: "99%", avgTime: "<8 giây", languages: "32+" },
  { name: "Seedance Pro / Hailuo-02 / Kling 2.1 / Vidu Q2 & Veo 3.1 (1 FAL_KEY)", successRate: "98%", avgTime: "40-90 giây", languages: "50+" },
];
