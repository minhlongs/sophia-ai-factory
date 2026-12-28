/**
 * guide-wave-operator-scenarios.ts
 * Bilingual (vi + en) hand-holding operator playbooks (Scenarios A-F),
 * 5-Gate Multi-Platform Viral Distribution matrix, and 4-Tab Video Studio reference.
 * Layer: app/[locale]/guide (pure data, no DOM)
 */

import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export interface BilingualCopy {
  readonly vi: string;
  readonly en: string;
}

export interface WaveOperatorScenario {
  readonly id:
    | 'scenario-a-flow-split-probe'
    | 'scenario-b-onekey-multihook'
    | 'scenario-c-autoclipper-hysteresis'
    | 'scenario-d-geo-12-languages'
    | 'scenario-e-five-gate-viral'
    | 'scenario-f-claude-director-mkt-geo';
  readonly code: string;
  readonly shortTab: BilingualCopy;
  readonly badge: BilingualCopy;
  readonly title: BilingualCopy;
  readonly studioTab: BilingualCopy;
  readonly costBadge: BilingualCopy;
  readonly goal: BilingualCopy;
  readonly steps: readonly BilingualCopy[];
  readonly exactSettings: readonly {
    readonly key: string;
    readonly value: string;
    readonly note: BilingualCopy;
  }[];
  readonly deliverable: BilingualCopy;
  readonly ctas: readonly { readonly label: BilingualCopy; readonly href: string }[];
}

export interface ViralDistributionGateRow {
  readonly gate: number;
  readonly name: BilingualCopy;
  readonly spec: BilingualCopy;
  readonly platformFlags: string;
  readonly failClosedBlock: BilingualCopy;
}

export interface StudioCockpitTabRow {
  readonly tab: string;
  readonly name: BilingualCopy;
  readonly engineAndCost: BilingualCopy;
  readonly bestFor: BilingualCopy;
}

export const WAVE_OPERATOR_SCENARIOS: readonly WaveOperatorScenario[] = [
  {
    id: 'scenario-a-flow-split-probe',
    code: 'A',
    shortTab: {
      vi: 'A · Flow 60/40 ($0.00)',
      en: 'A · $0.00 Flow 60/40',
    },
    badge: {
      vi: 'KỊCH BẢN A · TIER 0 BROWSER FLOW PROBE',
      en: 'SCENARIO A · TIER 0 BROWSER FLOW PROBE',
    },
    title: {
      vi: 'Dựng Probe Split-Screen 60/40 ($0.00) Với 5 Archetype Chuyển Đổi Toàn Cầu',
      en: 'Zero-Cost $0.00 Flow Split-Screen 60/40 Probe with 5 Global Archetypes',
    },
    studioTab: {
      vi: 'Tab 2 · Sophia Flow 9:16 Cinema NLE (60fps GPU)',
      en: 'Tab 2 · Sophia Flow 9:16 Cinema NLE (60fps GPU)',
    },
    costBadge: {
      vi: 'Tier 0 · $0.00 BYOK API',
      en: 'Tier 0 · $0.00 BYOK API',
    },
    goal: {
      vi: 'Kiểm chứng góc quay Split-Screen 60/40, tốc độ demo 1.65x, zoom click 1.85x và phụ đề karaoke chuẩn ranh giới y = 1152px hoàn toàn miễn phí trên GPU trình duyệt trước khi mở khóa Tier 1.',
      en: 'Validate Split-Screen 60/40 framing, 1.65x demo speed, 1.85x spring click zoom, and seam-aligned y = 1152px karaoke captions at $0.00 in-browser GPU before spending on Tier 1.',
    },
    steps: [
      {
        vi: 'Mở /video-studio → chọn Tab 2 (Sophia Flow 9:16 Cinema NLE) với bố cục mặc định Split-Screen 60/40.',
        en: 'Open /video-studio → select Tab 2 (Sophia Flow 9:16 Cinema NLE) using the default Split-Screen 60/40 layout.',
      },
      {
        vi: 'Nạp demo SaaS vào khung Top 60% (1080×1152, tốc độ 1.65x + 1.85x spring click zoom) và khóa Single-KOL ở Bottom 40% (1080×768).',
        en: 'Load the live SaaS demo in the Top 60% zone (1080×1152 at 1.65x speed + 1.85x spring click zoom) and lock your Single-KOL in Bottom 40% (1080×768).',
      },
      {
        vi: 'Chọn 1 trong 5 Global Conversion Archetype Presets (Riley Brown 60/40 Workflow, Futurepedia 3-Step "Stop Using X", AI Advantage Zero-Hype B2B, Coupon-Lock Flash, OpusClip Active Split).',
        en: 'Pick one of the 5 Top-10 Global Conversion Archetype Presets (Riley Brown 60/40 Workflow, Futurepedia 3-Step "Stop Using X", AI Advantage Zero-Hype B2B, Coupon-Lock Flash, OpusClip Active Split).',
      },
      {
        vi: 'Kiểm tra phụ đề karaoke 4 từ khóa chặt tại ranh giới y = 1152px (không bao giờ che nút bấm UI hay miệng KOL) rồi xuất MP4 60fps trên trình duyệt.',
        en: 'Verify seam-aligned 4-word karaoke captions locked at y = 1152px (never covering UI clicks or KOL mouth), then export 60fps MP4 locally.',
      },
    ],
    exactSettings: [
      {
        key: 'layout_mode',
        value: 'split_screen_60_40',
        note: {
          vi: 'Top 60% 1080×1152 (1.65x + 1.85x zoom) / Bottom 40% 1080×768 KOL',
          en: 'Top 60% 1080×1152 (1.65x + 1.85x zoom) / Bottom 40% 1080×768 KOL',
        },
      },
      {
        key: 'caption_anchor_y',
        value: '1152px (4-word karaoke)',
        note: {
          vi: 'Khóa ranh giới giữa Demo và KOL, không che nút UI hoặc miệng KOL',
          en: 'Seam-aligned between Demo and KOL; zero overlap on UI clicks or KOL mouth',
        },
      },
    ],
    deliverable: {
      vi: 'File MP4 9:16 60fps sẵn sàng test kèo $0.00 cùng chỉ số V_BE từ ZAi Deal Radar v2.',
      en: '60fps 9:16 MP4 ready for $0.00 market validation alongside ZAi Deal Radar v2 V_BE break-even views.',
    },
    ctas: [
      { label: { vi: 'Mở Tab 2 · Sophia Flow 60/40', en: 'Open Tab 2 · Sophia Flow 60/40' }, href: '/video-studio' },
      { label: { vi: 'Xem 10 SOP Vận Hành', en: 'Read 10 Operator SOPs' }, href: '/dashboard/docs/runbooks' },
    ],
  },
  {
    id: 'scenario-b-onekey-multihook',
    code: 'B',
    shortTab: {
      vi: 'B · 1-Key ~$0.28 & 3-Hook',
      en: 'B · ~$0.28 & 3-Hook',
    },
    badge: {
      vi: 'KỊCH BẢN B · TIER 1 4-BEAT & 3-IN-1 MULTI-HOOK MATRIX',
      en: 'SCENARIO B · TIER 1 4-BEAT & 3-IN-1 MULTI-HOOK MATRIX',
    },
    title: {
      vi: '1-Key FAL_KEY (~$0.28) 4-Beat Standard & Ma Trận 3-in-1 Multi-Hook (-38% đến -55%)',
      en: '1-Key FAL_KEY ~$0.28 4-Beat Standard & 3-in-1 Multi-Hook Matrix (-38% to -55%)',
    },
    studioTab: {
      vi: 'Tab 1 (Sun Tzu Factory) + Tab 3 (3-in-1 Multi-Hook)',
      en: 'Tab 1 (Sun Tzu Factory) + Tab 3 (3-in-1 Multi-Hook)',
    },
    costBadge: {
      vi: 'Tier 1 ~$0.28 · Tiết kiệm -38% đến -55%',
      en: 'Tier 1 ~$0.28 · Saves -38% to -55%',
    },
    goal: {
      vi: 'Dùng đúng 1 khóa FAL_KEY ($10, tắt Auto-Topup) để dựng 3 biến thể Hook 2.8 giây khác nhau dùng chung 1 thân B-Roll đã render, vừa hạ 38%–55% chi phí BYOK vừa cấp Hook riêng cho YT Shorts / TikTok / IG Reels.',
      en: 'Use 1 single FAL_KEY ($10, Auto-Topup OFF) to generate 3 distinct 2.8s opening hooks sharing 1 rendered B-Roll body—cutting BYOK cost by 38%–55% while supplying unique hooks for YT Shorts, TikTok, and IG Reels.',
    },
    steps: [
      {
        vi: 'Kiểm tra FAL_KEY (và dự phòng tùy chọn WaveSpeed / Replicate) trong /dashboard/settings?tab=apiKeys.',
        en: 'Verify FAL_KEY (and optional WaveSpeed / Replicate failover) in /dashboard/settings?tab=apiKeys.',
      },
      {
        vi: 'Chọn kèo SaaS từ ZAi Deal Radar v2 (6 hạ tầng Direct-Brand SaaS, Logo an toàn CSP, ẩn kèo không hợp bằng Dismiss/Undo) để nhận ngưỡng Auto-Tier (Tier 1 ~$0.28 hoặc Tier 2 Motion Pro ~$0.65) và lượt xem hoàn vốn V_BE.',
        en: 'Pick a SaaS deal in ZAi Deal Radar v2 (6 Direct-Brand SaaS stacks, CSP-safe Brand Logos, workspace Dismiss/Undo/Restore) to lock your Auto-Tier cap (Tier 1 ~$0.28 or Tier 2 Motion Pro ~$0.65) and V_BE break-even views.',
      },
      {
        vi: 'Bật 3-in-1 Multi-Hook Batch Matrix: fal-ai/any-llm (+RTK) viết 3 Hook 2.8s riêng biệt, Kling AI Avatar v2 / OmniHuman v2 khóa giới tính giọng/mặt, MiniMax Speech-02 Turbo / ElevenLabs-trên-Fal đọc voice, ghép chung 1 thân B-Roll qua fal-ai/ffmpeg-api.',
        en: 'Enable the 3-in-1 Multi-Hook Batch Matrix: fal-ai/any-llm (+RTK) writes 3 distinct 2.8s hooks, Kling AI Avatar v2 / OmniHuman v2 enforces gender-locked voice/face sync, MiniMax Speech-02 Turbo / ElevenLabs-on-Fal renders TTS, and fal-ai/ffmpeg-api shares 1 B-Roll body.',
      },
      {
        vi: 'Duyệt 1 chạm SHA-256 tại /dashboard/approvals và gán Hook 1 → YT Shorts, Hook 2 → TikTok, Hook 3 → IG Reels để triệt tiêu lỗi trùng lặp pHash / Chromaprint.',
        en: 'One-tap SHA-256 approve in /dashboard/approvals and route Hook 1 → YT Shorts, Hook 2 → TikTok, Hook 3 → IG Reels to defeat pHash and Chromaprint duplicate penalties.',
      },
    ],
    exactSettings: [
      {
        key: 'auto_tier_ladder',
        value: 'Tier 0 ($0.00) -> Tier 1 (~$0.28) -> Tier 2 (~$0.65)',
        note: {
          vi: 'Tự động tính V_BE (lượt xem hoàn vốn) từ Bear/Base/Bull EV',
          en: 'Computes V_BE break-even views automatically from Bear/Base/Bull EV',
        },
      },
      {
        key: 'multi_hook_matrix',
        value: '3 x 2.8s hooks + 1 shared B-Roll (-38% to -55%)',
        note: {
          vi: 'Khóa giới tính Kling AI Avatar v2 / OmniHuman v2 & giọng đọc đồng bộ',
          en: 'Gender-locked Kling AI Avatar v2 / OmniHuman v2 with synced TTS voice',
        },
      },
    ],
    deliverable: {
      vi: '3 file MP4 9:16 mang 3 Hook khác nhau, chi phí tiết kiệm 38%–55% trên cùng 1 ví $10 FAL_KEY.',
      en: '3 distinct 9:16 MP4 variants with unique opening hooks, cutting BYOK spend 38%–55% on one $10 FAL_KEY.',
    },
    ctas: [
      { label: { vi: 'Dán FAL_KEY Tại Cài Đặt', en: 'Configure FAL_KEY in Settings' }, href: '/dashboard/settings?tab=apiKeys' },
      { label: { vi: 'Chạy 3-in-1 Multi-Hook', en: 'Launch 3-in-1 Multi-Hook' }, href: '/video-studio' },
    ],
  },
  {
    id: 'scenario-c-autoclipper-hysteresis',
    code: 'C',
    shortTab: {
      vi: 'C · Cắt 16:9 → 9:16',
      en: 'C · 16:9 Auto-Clipper',
    },
    badge: {
      vi: 'KỊCH BẢN C · TAB 3 AUTO-CLIPPER CHỐNG RUNG HYSTERESIS',
      en: 'SCENARIO C · TAB 3 HYSTERESIS ANTI-JITTER AUTO-CLIPPER',
    },
    title: {
      vi: 'Cắt 1 Video Demo SaaS 16:9 Thành 3–5 Shorts 9:16 Chống Rung Hysteresis',
      en: 'Slice Any 16:9 SaaS Demo MP4 into Top 3–5 Hysteresis-Stabilized 9:16 Shorts',
    },
    studioTab: {
      vi: 'Tab 3 · 9:16 Viral Shorts Auto-Clipper (1-Key FAL)',
      en: 'Tab 3 · 9:16 Viral Shorts Auto-Clipper (1-Key FAL)',
    },
    costBadge: {
      vi: '1-Key FAL (wizper + ffmpeg-api)',
      en: '1-Key FAL (wizper + ffmpeg-api)',
    },
    goal: {
      vi: 'Biến bất kỳ video demo SaaS 16:9 dài nào thành Top 3–5 clip 9:16 dài 18s–28s không rung lắc camera bằng thuật toán 3-Regime Hysteresis (8% deadzone) + Hard-Cut (35%) & Dual-Zone 60/40 Split.',
      en: 'Transform any long 16:9 SaaS demo MP4 into Top 3–5 crisp 18s–28s 9:16 vertical Shorts using 3-Regime Hysteresis (8% deadzone) + Hard-Cut (35%) Anti-Jitter Reframing & Dual-Zone 60/40 Split.',
    },
    steps: [
      {
        vi: 'Mở /video-studio → Tab 3 (9:16 Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Batch Matrix).',
        en: 'Open /video-studio → Tab 3 (9:16 Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Batch Matrix).',
      },
      {
        vi: 'Dán URL hoặc tải lên MP4 demo SaaS 16:9; hệ thống chạy Whisper STT (fal-ai/wizper) để chấm điểm và cắt đúng Top 3–5 đoạn cao trào dài 18s–28s.',
        en: 'Paste or upload your 16:9 SaaS demo MP4; Whisper STT (fal-ai/wizper) transcribes and ranks the Top 3–5 high-retention 18s–28s segments.',
      },
      {
        vi: 'Chọn chế độ Anti-Jitter Reframing: 3-Regime Hysteresis (8% deadzone giữ khung đứng yên khi con trỏ nhích nhẹ) + Hard-Cut (35% cắt dứt khoát khi chuyển màn hình) hoặc Dual-Zone 60/40 Split.',
        en: 'Select Anti-Jitter Reframing: 3-Regime Hysteresis (8% deadzone prevents micro-panning) + Hard-Cut (35% snaps cleanly on scene shifts) or Dual-Zone 60/40 Split.',
      },
      {
        vi: 'Xuất lô 3–5 clip 9:16 qua fal-ai/ffmpeg-api và tự động cắt đuôi im lặng >0.3s trước khi đưa vào Cổng Duyệt.',
        en: 'Render the 3–5 vertical 9:16 Shorts via fal-ai/ffmpeg-api with automatic >0.3s silent-tail trimming before entering CEO Approvals.',
      },
    ],
    exactSettings: [
      {
        key: 'clip_window',
        value: 'Top 3–5 clips · 18s–28s · 9:16 vertical',
        note: {
          vi: 'Tự động tách kịch bản nói bằng fal-ai/wizper STT',
          en: 'Auto-segmented from spoken transcript via fal-ai/wizper STT',
        },
      },
      {
        key: 'reframe_engine',
        value: '3-Regime Hysteresis (8% deadzone) + Hard-Cut (35%)',
        note: {
          vi: 'Hỗ trợ Dual-Zone 60/40 Split cho màn hình SaaS + người thuyết trình',
          en: 'Supports Dual-Zone 60/40 Split for SaaS dashboard + presenter face',
        },
      },
    ],
    deliverable: {
      vi: '3–5 clip 9:16 mượt không rung, sạch đuôi im lặng, sẵn sàng ghép 3-in-1 Multi-Hook và duyệt đăng.',
      en: '3–5 anti-jitter 9:16 vertical Shorts with clean audio endings, ready for 3-in-1 Multi-Hook and approval.',
    },
    ctas: [
      { label: { vi: 'Mở Tab 3 · Auto-Clipper 9:16', en: 'Open Tab 3 · 9:16 Auto-Clipper' }, href: '/video-studio' },
      { label: { vi: 'Gắn R2 Lưu Kho MP4 (10 GB Free)', en: 'Connect Free 10 GB R2 Vault' }, href: '/dashboard/settings?tab=storage' },
    ],
  },
  {
    id: 'scenario-d-geo-12-languages',
    code: 'D',
    shortTab: {
      vi: 'D · 12 Ngôn Ngữ & Bridge',
      en: 'D · 12-Lang & Bridge',
    },
    badge: {
      vi: 'KỊCH BẢN D · GEO-TRAFFIC 12 NGÔN NGỮ & MICRO-BRIDGE <4KB',
      en: 'SCENARIO D · 12-LANGUAGE GEO RADAR & <4KB MICRO-BRIDGE',
    },
    title: {
      vi: 'Xoay Trục 12 Ngôn Ngữ Bản Địa Theo Traffic Thật & Khóa Coupon WebView <4KB',
      en: 'Global Geo-Traffic Pivot Across 12 Native Languages & <4KB Coupon-Lock Bridge',
    },
    studioTab: {
      vi: 'Tab 1 (Live Geo-Traffic Language Radar) + /api/track/[id]',
      en: 'Tab 1 (Live Geo-Traffic Language Radar) + /api/track/[id]',
    },
    costBadge: {
      vi: '12 Ngôn Ngữ · <4KB Edge Bridge',
      en: '12 Languages · <4KB Edge Bridge',
    },
    goal: {
      vi: 'Đọc quốc gia click thật từ tracking_clicks.country để 1-click xoay kịch bản + TTS language_boost + phụ đề lower-third sang 12 ngôn ngữ, đồng thời giữ chặt mã giảm giá cho khách desktop bằng Micro-Bridge <4KB.',
      en: 'Read live click origins from tracking_clicks.country to 1-click pivot scripts + TTS language_boost + lower-third subtitles across 12 languages while preserving Vanity Coupons for desktop buyers via the <4KB Micro-Bridge.',
    },
    steps: [
      {
        vi: 'Tại Tab 1 (/video-studio), mở Live Geo-Traffic Language Radar để xem top quốc gia thực tế từ tracking_clicks.country.',
        en: 'In Tab 1 (/video-studio), open the Live Geo-Traffic Language Radar to inspect live buyer countries from tracking_clicks.country.',
      },
      {
        vi: 'Bấm 1-Click Pivot sang bất kỳ ngôn ngữ nào trong 12 ngôn ngữ bản địa (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar): tự đồng bộ kịch bản, MiniMax/ElevenLabs language_boost và phụ đề lower-third.',
        en: 'Click 1-Click Pivot into any of the 12 native buyer languages (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar): syncs script, MiniMax/ElevenLabs language_boost, and lower-third subtitles.',
      },
      {
        vi: 'Dẫn mọi traffic qua /api/track/[id]: trình duyệt thường/bot nhận 302 tức thì; TikTok/Instagram/Facebook WebView nhận trang <4KB Coupon-Lock Micro-Bridge sạch CSP giúp khách chuyển sang desktop vẫn giữ nguyên Vanity Coupon.',
        en: 'Route all traffic through /api/track/[id]: standard browsers/bots get an instant 302; TikTok/Instagram/Facebook in-app WebViews get a <4KB CSP-clean Coupon-Lock Micro-Bridge so cross-device desktop buyers never lose your Vanity Coupon.',
      },
      {
        vi: 'Dữ liệu click & S2S postback tự đồng bộ vào persona_hook_vault và tự động hạ bậc hook clickbait chết (>= 30 click, 0 chuyển đổi) để ngân sách chỉ dồn vào hook sinh đơn Direct-Brand $.',
        en: 'Clicks and S2S postbacks sync directly into persona_hook_vault and auto-demote dead clickbait hooks (>= 30 clicks, 0 conversions) so spend focuses exclusively on converting hooks.',
      },
    ],
    exactSettings: [
      {
        key: 'supported_locales',
        value: 'vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar',
        note: {
          vi: '1-click đồng bộ Script + TTS language_boost + phụ đề lower-third',
          en: '1-click sync for Script + TTS language_boost + lower-third subtitles',
        },
      },
      {
        key: 'closed_loop_guard',
        value: '/api/track/[id] (<4KB WebView Bridge) + auto-demote >=30 clicks / 0 conv',
        note: {
          vi: 'Cập nhật thẳng persona_hook_vault; Zero-Payout đối soát $ trực tiếp (0% phí sàn, tự rút tại portal hãng SaaS)',
          en: 'Syncs directly to persona_hook_vault; Zero-Payout Direct $ Reconciliation (0% fee, self-withdraw on SaaS brand portals)',
        },
      },
    ],
    deliverable: {
      vi: 'Chiến dịch đa ngôn ngữ đúng thị trường đang có click thật + khép kín attribution WebView-to-Desktop & auto-demote clickbait.',
      en: 'Localized multi-market campaign matched to live click demand + closed-loop WebView-to-Desktop attribution & clickbait auto-demotion.',
    },
    ctas: [
      { label: { vi: 'Mở Geo-Traffic Language Radar', en: 'Open Geo-Traffic Language Radar' }, href: '/video-studio' },
      { label: { vi: 'Xem Cổng Duyệt & Attribution', en: 'Open Approvals & Attribution' }, href: '/dashboard/approvals' },
    ],
  },
  {
    id: 'scenario-e-five-gate-viral',
    code: 'E',
    shortTab: {
      vi: 'E · 5-Gate Viral Pack',
      en: 'E · 5-Gate Viral Pack',
    },
    badge: {
      vi: 'KỊCH BẢN E · CHUẨN PHÂN PHỐI ĐA NỀN TẢNG 5-GATE',
      en: 'SCENARIO E · 5-GATE MULTI-PLATFORM VIRAL STANDARD',
    },
    title: {
      vi: 'Vượt Trọn 5-Gate Viral Distribution Cho YouTube Shorts, TikTok & IG Reels',
      en: 'Passing the 5-Gate Multi-Platform Viral Check on YT Shorts, TikTok & IG Reels',
    },
    studioTab: {
      vi: '/dashboard/approvals · Scorecard 0–100 & 1-Click Copy Viral Pack',
      en: '/dashboard/approvals · 0–100 Scorecard & 1-Click Copy Viral Pack',
    },
    costBadge: {
      vi: 'Gate 5 · Chặn <80/100 & >0.3s Im Lặng',
      en: 'Gate 5 · Blocks <80/100 & >0.3s Silence',
    },
    goal: {
      vi: 'Bảo vệ Channel Trust Score trên cả 3 nền tảng ngắn hạn bằng bộ kiểm định 5-Gate tự động: SEO 3 lớp, Hook 55 ký tự + nhãn AIGC chính thức, chống trùng pHash/Chromaprint, giãn cách Geo-Prime +32m/+64m và bảng điểm >= 80/100.',
      en: 'Protect Channel Trust Score across all 3 short-form platforms with automated 5-Gate verification: Tri-Modal SEO, Hook-First FTC + official AIGC flags, anti-duplicate 3-hook routing, +32m/+64m Geo-Prime stagger, and >= 80/100 readiness scoring.',
    },
    steps: [
      {
        vi: 'Gate 1 & 2: Xác nhận hashtag trích từ transcript nói + OCR màn hình (thay thế ["ad","affiliate"]), 55 ký tự đầu 100% Hook thuần (tuyệt đối không đặt #ad ở ký tự 0), #ad nằm cuối dòng, bật TikTok post_info.is_aigc: true và YouTube containsSyntheticMedia: true.',
        en: 'Gates 1 & 2: Confirm niche/product hashtags match spoken transcript & on-screen OCR (replacing dead ["ad","affiliate"]), first 55 chars are 100% pure Hook (never #ad at char 0), trailing #ad disclosure, plus TikTok post_info.is_aigc: true and YouTube containsSyntheticMedia: true.',
      },
      {
        vi: 'Gate 3: Bật IG Reels share_to_feed: true + Save-Bait 3 gạch đầu dòng, tuyệt đối 0 URL thô trong caption TikTok/IG (điều hướng bằng Vanity Coupon + Bio Link), và gán 3 Hook riêng (Hook 1/2/3) cho YT / TikTok / IG để tránh phạt trùng lặp pHash & Chromaprint.',
        en: 'Gate 3: Enable IG Reels share_to_feed: true + Save-Bait 3-bullet checklist, enforce zero raw external URLs in TikTok/IG captions (route via Vanity Coupon + Bio Link), and assign unique Hook 1/2/3 across YT / TikTok / IG to defeat pHash & Chromaprint duplicate penalties.',
      },
      {
        vi: 'Gate 4: Lên lịch 12-Locale Geo-Prime vào khung vàng địa phương của người mua (08:00 & 19:30 giờ bản địa) với giãn cách liên nền tảng +32m / +64m và khoảng nghỉ kênh >= 4h.',
        en: 'Gate 4: Schedule via the 12-Locale Geo-Prime Scheduler into buyer local prime windows (08:00 & 19:30 local) with +32m / +64m inter-platform stagger and >= 4h channel cooldown.',
      },
      {
        vi: 'Gate 5: Đạt >= 80/100 trên Pre-Publish Viral Readiness Scorecard (chặn cứng <80/100 hoặc đuôi im lặng >0.3s) rồi bấm 1-Click Copy Viral Pack cho YT Shorts / TikTok / Reels trong /dashboard/approvals.',
        en: 'Gate 5: Pass >= 80/100 on the Pre-Publish Viral Readiness Scorecard (hard-blocks <80/100 or >0.3s silent-tail clips), then use 1-Click Copy Viral Pack for YT / TikTok / Reels in /dashboard/approvals.',
      },
    ],
    exactSettings: [
      {
        key: 'aigc_and_ftc',
        value: 'first_55_chars=100%_hook | is_aigc: true | containsSyntheticMedia: true',
        note: {
          vi: 'Tránh bóp reach FYP do thiếu nhãn AIGC hoặc đặt #ad ở đầu câu',
          en: 'Prevents undisclosed AIGC FYP throttling and hook-killing leading #ad',
        },
      },
      {
        key: 'geo_prime_and_score',
        value: '08:00 & 19:30 local | +32m/+64m stagger | >=4h cooldown | >=80/100',
        note: {
          vi: 'Chặn mọi clip <80/100 hoặc đuôi im >0.3s trước khi đăng',
          en: 'Blocks <80/100 or >0.3s silent-tail clips before publishing',
        },
      },
    ],
    deliverable: {
      vi: 'Bộ 3 gói đăng chuẩn nền tảng (YT Shorts, TikTok, IG Reels) đạt >= 80/100 sẵn sàng tự động đăng hoặc copy 1 chạm tại /dashboard/approvals.',
      en: 'Three platform-native distribution packs (YT Shorts, TikTok, IG Reels) scoring >= 80/100, ready for auto-publish or 1-click copy in /dashboard/approvals.',
    },
    ctas: [
      { label: { vi: 'Mở Cổng Duyệt & 1-Click Viral Pack', en: 'Open Approvals & 1-Click Viral Pack' }, href: '/dashboard/approvals' },
      { label: { vi: 'Cấu Hình Social Relay BYOK', en: 'Configure Social Relay BYOK' }, href: '/dashboard/settings?tab=connections' },
    ],
  },
  {
    id: 'scenario-f-claude-director-mkt-geo',
    code: 'F',
    shortTab: {
      vi: 'F · Đạo Diễn Claude × ZAi Mkt',
      en: 'F · Claude Director × ZAi Mkt',
    },
    badge: {
      vi: 'KỊCH BẢN F · CLAUDE CODE DIRECTOR × ZAI MARKETING KIT × GEO DUAL-READ',
      en: 'SCENARIO F · CLAUDE CODE DIRECTOR × ZAI MARKETING KIT × DUAL-READ GEO',
    },
    title: {
      vi: 'Chế Độ Đạo Diễn Claude Code × ZAi Marketing Kit → Thực Thi 1 Lệnh Trên Sophia (1 Dài 16:9 + 3 Ngắn 9:16 + HyperFrames 60fps + 4 Trang GEO Dual-Read)',
      en: 'Claude Code Director Mode × ZAi Marketing Kit → 1-Command Sophia Execution (1 Long 16:9 + 3 Shorts 9:16 + HyperFrames 60fps + 4 Dual-Read GEO Pages)',
    },
    studioTab: {
      vi: `ZAi CLI / MCP (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Cloud = ${COUNTS.dualTotalMcpTools} MCP) → Sophia /video-studio + Dual-Read GEO`,
      en: `ZAi CLI / MCP (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Cloud = ${COUNTS.dualTotalMcpTools} MCP) → Sophia /video-studio + Dual-Read GEO`,
    },
    costBadge: {
      vi: '$0.00 Đạo Diễn Cục Bộ · 95.5% Shield v3',
      en: '$0.00 Local Director · 95.5% Shield v3',
    },
    goal: {
      vi: 'Dùng Claude Code ở chế độ Đạo Diễn cục bộ trên bằng chứng SQLite SHA-256 của ZAi Marketing Kit để chốt kịch bản & prompt hình đạt Grade A (90+/100) với $0.00 phí render, duyệt qua cổng người thật Exit-7, rồi đẩy 1 lệnh lên Sophia biên dịch 1 dài 16:9 + 3 ngắn 9:16 + HyperFrames 60fps + 4 trang GEO Dual-Read.',
      en: 'Run Claude Code in local Director Mode against verified SQLite SHA-256 evidence from ZAi Marketing Kit until spoken scripts and visual prompts reach Grade A (90+/100) at $0.00 render spend, pass the human Exit-7 approval gate, and trigger 1-command Sophia execution for 1 long 16:9 + 3 shorts 9:16 + HyperFrames 60fps + 4 Dual-Read GEO URLs.',
    },
    steps: [
      {
        vi: 'Chạy cục bộ zai sentinel sweep --json + zai mkt competitor + zai mkt brand + zai mkt copy để Claude Code đối chiếu bằng chứng SQLite SHA-256 đã xác thực và tinh chỉnh đa lượt cho đến khi kịch bản nói & prompt hình fal.ai đạt Grade A (90+/100) ở mức $0.00 phí render.',
        en: 'Run zai sentinel sweep --json + zai mkt competitor + zai mkt brand + zai mkt copy locally so Claude Code inspects verified SQLite SHA-256 evidence and iterates multi-turn until the spoken script & fal.ai visual prompts score Grade A (90+/100) at $0.00 render spend.',
      },
      {
        vi: 'Chạy zai mkt ab-test & zai mkt seo + zai mkt campaign create (đưa chiến dịch vào trạng thái ready_for_review), sau đó duyệt trực tiếp trên terminal người thật qua zai approve --type campaign --id <id> --by operator --ref MKT-LAUNCH (Exit-7 chặn cứng AI tự duyệt).',
        en: 'Run zai mkt ab-test & zai mkt seo + zai mkt campaign create (stages ready_for_review), then physically approve in a human terminal via zai approve --type campaign --id <id> --by operator --ref MKT-LAUNCH (Exit-7 blocks AI self-approval).',
      },
      {
        vi: "Thực thi zai mkt push-sophia --campaign <id> --api-key '${secret:SOPHIA_RAAS_API_KEY}' --creative-overrides-file ./director-overrides.json — Sophia giữ nguyên 100% authoredCreativeOverrides (claude_code_director_override), biên dịch 16:9 + 3×9:16 + HyperFrames 60fps + 3-Hook UCB1 MAB + 4 URL GEO Dual-Read (/review, /compare, /best, /deals + /md).",
        en: "Execute zai mkt push-sophia --campaign <id> --api-key '${secret:SOPHIA_RAAS_API_KEY}' --creative-overrides-file ./director-overrides.json — Sophia preserves 100% of authoredCreativeOverrides (claude_code_director_override), compiles 16:9 + 3×9:16 + HyperFrames 60fps + 3-Hook UCB1 MAB + 4 Dual-Read GEO URLs (/review, /compare, /best, /deals + /md).",
      },
      {
        vi: 'Kéo chẩn đoán phễu trực tiếp bằng zai mkt analytics --campaign <id> --pull-sophia để chỉ điểm chính xác điểm rơi trên 5 tầng phễu và đối soát 100% doanh thu Direct-Brand $ (0% phí nền tảng).',
        en: 'Pull live funnel diagnostics via zai mkt analytics --campaign <id> --pull-sophia to pinpoint any drop-off across the 5 funnel stages and reconcile 100% Direct-Brand $ (0% platform fee).',
      },
    ],
    exactSettings: [
      {
        key: 'safety_shield_ceiling',
        value: '95.5% (2-hop + ITP 7d)',
        note: {
          vi: 'ZAi Safety Shield v3 kiểm định Direct-Brand + 2-hop cookie/ITP 7 ngày & Sentinel 24/7',
          en: 'ZAi Safety Shield v3 Direct-Brand guard + 2-hop cookie/ITP 7d & 24/7 Sentinel',
        },
      },
      {
        key: 'creative_source',
        value: 'claude_code_director_override',
        note: {
          vi: 'Sophia giữ nguyên 100% authoredCreativeOverrides không ghi đè lại kịch bản đã đạt Grade A',
          en: 'Sophia preserves 100% of authoredCreativeOverrides without rewriting Grade-A director scripts',
        },
      },
      {
        key: 'secret_injection',
        value: '${secret:SOPHIA_RAAS_API_KEY}',
        note: {
          vi: 'Nạp khóa từ Secret Store cục bộ, tuyệt đối không lưu khóa trần trong prompt hay git',
          en: 'Injected from local Secret Store; zero plaintext API keys in prompts or git',
        },
      },
      {
        key: 'approval_boundary',
        value: 'Exit-7 terminal_human_only',
        note: {
          vi: 'Khóa cứng quyền duyệt chiến dịch ở terminal người thật; chặn AI tự phê duyệt',
          en: 'Hard-locks campaign approval to a human terminal session; blocks AI self-approval',
        },
      },
    ],
    deliverable: {
      vi: '1 video dài 16:9 + 3 Shorts 9:16 + HyperFrames 60fps + 3-Hook UCB1 MAB + 4 trang GEO Dual-Read (/review, /compare, /best, /deals + /md) kèm đối soát phễu 5 tầng 100% Direct-Brand $.',
      en: '1 long 16:9 video + 3 vertical 9:16 Shorts + HyperFrames 60fps + 3-Hook UCB1 MAB + 4 Dual-Read GEO pages (/review, /compare, /best, /deals + /md) with 5-stage funnel telemetry and 100% Direct-Brand $ reconciliation.',
    },
    ctas: [
      { label: { vi: 'Mở Video Studio 4-Tab', en: 'Open 4-Tab Video Studio' }, href: '/video-studio' },
      { label: { vi: 'Xem 10 SOP Sentinel & Funnel', en: 'Read Sentinel & Funnel SOPs' }, href: '/dashboard/docs/runbooks' },
    ],
  },
];

export const VIRAL_DISTRIBUTION_GATES: readonly ViralDistributionGateRow[] = [
  {
    gate: 1,
    name: {
      vi: 'Gate 1 · Tri-Modal Semantic SEO',
      en: 'Gate 1 · Tri-Modal Semantic SEO',
    },
    spec: {
      vi: 'Trích xuất hashtag ngách & sản phẩm khớp đồng thời giọng nói (transcript) và chữ trên màn hình (OCR), thay thế hoàn toàn tag chết ["ad","affiliate"].',
      en: 'Extracts niche/product hashtags matching spoken transcript & on-screen OCR, replacing dead ["ad","affiliate"] tags.',
    },
    platformFlags: 'transcript + OCR -> niche_hashtags[]',
    failClosedBlock: {
      vi: 'Chặn bộ tag rác chung chung gây mất phân loại thuật toán.',
      en: 'Rejects generic spam tags that break algorithmic topic indexing.',
    },
  },
  {
    gate: 2,
    name: {
      vi: 'Gate 2 · Hook-First FTC #ad & Nhãn AIGC Chính Thức',
      en: 'Gate 2 · Hook-First FTC #ad & Official AIGC Flags',
    },
    spec: {
      vi: '55 ký tự đầu 100% Hook thuần (không bao giờ đặt #ad ở ký tự 0), đặt #ad ở cuối caption và bật cờ AIGC API gốc của từng nền tảng.',
      en: 'First 55 chars are 100% pure Hook (never #ad at character 0), trailing #ad disclosure, and official platform AIGC API flags.',
    },
    platformFlags: 'TikTok post_info.is_aigc: true · YT containsSyntheticMedia: true',
    failClosedBlock: {
      vi: 'Ngăn TikTok bóp reach FYP vì AIGC không khai báo & giữ nguyên tỷ lệ dừng lướt.',
      en: 'Prevents TikTok undisclosed-AIGC FYP suppression while preserving scroll-stop hooks.',
    },
  },
  {
    gate: 3,
    name: {
      vi: 'Gate 3 · Định Dạng Chuẩn Nền Tảng & Chống Trùng 3-Hook',
      en: 'Gate 3 · Platform-Native Format & Anti-Duplicate 3-Hook Routing',
    },
    spec: {
      vi: 'IG Reels bật share_to_feed: true + Save-Bait 3 gạch đầu dòng; 0 URL thô trong caption TikTok/IG (dẫn bằng Vanity Coupon + Bio Link); chia Hook 1/2/3 riêng cho YT / TT / IG.',
      en: 'IG Reels share_to_feed: true + Save-Bait 3-bullet checklist; zero raw external URLs in TikTok/IG captions (Vanity Coupon + Bio Link); unique Hook 1/2/3 across YT / TT / IG.',
    },
    platformFlags: 'share_to_feed: true · 0 raw URLs · Hook 1/2/3 anti-pHash/Chromaprint',
    failClosedBlock: {
      vi: 'Chặn URL thô trên TikTok/IG và tránh phạt trùng lặp pHash & Chromaprint khi đăng đa kênh.',
      en: 'Blocks raw external URLs on TikTok/IG and defeats cross-platform pHash & Chromaprint duplicate penalties.',
    },
  },
  {
    gate: 4,
    name: {
      vi: 'Gate 4 · Lịch Geo-Prime 12 Ngôn Ngữ (+32m / +64m Stagger)',
      en: 'Gate 4 · 12-Locale Geo-Prime (+32m / +64m) Stagger Scheduler',
    },
    spec: {
      vi: 'Tự xếp lịch vào khung giờ vàng địa phương của thị trường mua hàng (08:00 & 19:30 local) với giãn cách ~32 phút giữa các nền tảng và nghỉ kênh >= 4 giờ.',
      en: 'Schedules into target buyer local prime windows (08:00 & 19:30 local) with ~32m inter-platform stagger (+32m / +64m) and >= 4h channel cooldown.',
    },
    platformFlags: '08:00 & 19:30 local · +32m / +64m · >= 4h cooldown',
    failClosedBlock: {
      vi: 'Chặn xả video dồn dập làm tụt điểm phân phối kênh.',
      en: 'Prevents burst-posting penalties that tank channel distribution velocity.',
    },
  },
  {
    gate: 5,
    name: {
      vi: 'Gate 5 · Bảng Điểm 0–100 & 1-Click Copy Viral Pack',
      en: 'Gate 5 · 0–100 Pre-Publish Scorecard & 1-Click Copy Viral Pack',
    },
    spec: {
      vi: 'Chấm điểm tổng hợp 0–100 trước khi xuất bản và cung cấp nút 1-Click Copy Viral Pack riêng cho YT Shorts / TikTok / IG Reels tại /dashboard/approvals.',
      en: 'Scores 0–100 pre-publish readiness and exposes 1-Click Copy Viral Packs for YT Shorts, TikTok, and IG Reels in /dashboard/approvals.',
    },
    platformFlags: 'score >= 80/100 · silent_tail <= 0.3s',
    failClosedBlock: {
      vi: 'Fail-closed chặn cứng mọi clip <80/100 hoặc có đuôi im lặng >0.3s bảo vệ Channel Trust Score.',
      en: 'Fail-closed blocks any clip <80/100 or >0.3s silent tail from tanking Channel Trust Score.',
    },
  },
];

export const FOUR_TAB_COCKPIT_ROWS: readonly StudioCockpitTabRow[] = [
  {
    tab: 'Tab 1',
    name: {
      vi: '8-Node Sun Tzu KOL Factory (Mặc định) + ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS + 12 Ngôn Ngữ',
      en: '8-Node Sun Tzu KOL Factory (Default) + ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS + 12 Languages',
    },
    engineAndCost: {
      vi: '1-Key FAL_KEY · Auto-Tier ($0.00 → ~$0.28 → ~$0.65) + V_BE · 6 Hạ Tầng Direct-Brand SaaS · 12 ngôn ngữ bản địa',
      en: '1-Key FAL_KEY · Auto-Tier ($0.00 → ~$0.28 → ~$0.65) + V_BE · 6 Direct-Brand SaaS Stacks · 12 Native Languages',
    },
    bestFor: {
      vi: 'Chọn kèo ZAi v2, kiểm định Miếu Toán V_BE, xoay ngôn ngữ theo tracking_clicks.country và khởi chạy sản xuất hàng loạt.',
      en: 'Selecting ZAi v2 deals, enforcing V_BE payback, pivoting to live tracking_clicks.country demand, and scaling KOL campaigns.',
    },
  },
  {
    tab: 'Tab 2',
    name: {
      vi: 'Sophia Flow 9:16 Cinema NLE (60fps GPU · $0.00 Render)',
      en: 'Sophia Flow 9:16 Cinema NLE (60fps GPU · $0.00 Render)',
    },
    engineAndCost: {
      vi: 'Tier 0 ($0.00) · Mặc định Split-Screen 60/40 (1080×1152 @ 1.65x + 1.85x zoom / 1080×768 KOL) · Phụ đề y = 1152px',
      en: 'Tier 0 ($0.00) · Default Split-Screen 60/40 (1080×1152 @ 1.65x + 1.85x zoom / 1080×768 KOL) · y = 1152px captions',
    },
    bestFor: {
      vi: 'Dựng nhanh 5 Archetype chuyển đổi toàn cầu (Riley Brown, Futurepedia, AI Advantage, Coupon-Lock, OpusClip) với $0.00 API.',
      en: 'Rapidly assembling the 5 Global Conversion Archetypes (Riley Brown, Futurepedia, AI Advantage, Coupon-Lock, OpusClip) at $0.00 API.',
    },
  },
  {
    tab: 'Tab 3',
    name: {
      vi: '9:16 Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Batch Matrix',
      en: '9:16 Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Batch Matrix',
    },
    engineAndCost: {
      vi: '1-Key FAL (wizper + ffmpeg-api) · 3-Regime Hysteresis (8%) + Hard-Cut (35%) · 3 Hook 2.8s chung 1 B-Roll (-38% đến -55%)',
      en: '1-Key FAL (wizper + ffmpeg-api) · 3-Regime Hysteresis (8%) + Hard-Cut (35%) · 3 x 2.8s Hooks sharing 1 B-Roll (-38% to -55%)',
    },
    bestFor: {
      vi: 'Cắt video demo 16:9 thành Top 3–5 Shorts 18s–28s chống rung và tạo 3 biến thể Hook chống trùng lặp đa nền tảng.',
      en: 'Slicing 16:9 SaaS demos into Top 3–5 stabilized 18s–28s Shorts and producing 3 anti-duplicate hooks per B-Roll.',
    },
  },
  {
    tab: 'Tab 4',
    name: {
      vi: 'Legacy Optional: HeyGen Quick Studio',
      en: 'Legacy Optional: HeyGen Quick Studio',
    },
    engineAndCost: {
      vi: 'BYOK HeyGen tùy chọn (không bắt buộc cho người mới; mặc định ưu tiên 1-Key FAL_KEY)',
      en: 'Optional BYOK HeyGen override (not required for new operators; 1-Key FAL_KEY is the primary stack)',
    },
    bestFor: {
      vi: 'Studio đã có sẵn gói HeyGen Avatar IV / Hyperframes muốn chạy song song mà không đổi workflow cũ.',
      en: 'Studios with an existing HeyGen Avatar IV / Hyperframes subscription running alongside the 1-Key FAL stack.',
    },
  },
];
