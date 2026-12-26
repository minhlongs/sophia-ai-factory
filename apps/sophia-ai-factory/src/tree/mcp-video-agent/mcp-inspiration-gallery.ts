/**
 * Sophia MCP Inspiration Gallery & Multi-Client Config Snippets
 *
 * Curated bilingual (VI + EN) agentic workflow recipes and ready-to-paste
 * MCP client JSON configs for Claude Code, Cursor, Codex & Windsurf, and Claude Desktop.
 *
 * Layer: tree (pure data & deterministic formatters, zero side effects)
 * @module tree/mcp-video-agent/mcp-inspiration-gallery
 */

import {
  MCP_ENDPOINT_URL,
  type McpClientId,
  type McpInspirationWorkflow,
} from './mcp-protocol-types';

export const SOPHIA_MCP_INSPIRATION_GALLERY: readonly McpInspirationWorkflow[] = [
  {
    id: 'zai-deal-hunt-to-4pack',
    category: 'deal_radar',
    titleVi: 'Săn Deal ZAi EV Cao → Lên Phễu 1 Long + 3 Short',
    titleEn: 'Hunt High-EV ZAi Deals → Plan 1 Long + 3 Short Funnel',
    summaryVi:
      'Lọc các chương trình SaaS affiliate điểm cao từ ZAi Deal Radar rồi tự động tạo kế hoạch 1 video YouTube 16:9 kèm 3 Short 9:16 và bộ sub_id theo dõi.',
    summaryEn:
      'Filter high-scoring SaaS affiliate deals from ZAi Deal Radar and immediately generate a 1-Long (16:9) + 3-Short (9:16) conversion pack with tracked sub_ids.',
    outcomeBadgeVi: '4 Video + 4 Sub-ID trong 30 giây',
    outcomeBadgeEn: '4 Video Specs + 4 Sub-IDs in 30s',
    toolsUsed: ['sophia_zai_hunt_deals', 'sophia_plan_1long_3short_funnel'],
    promptVi:
      'Dùng sophia_zai_hunt_deals với minScore=70, limit=5 để tìm các deal SaaS recurring tốt nhất. Chọn deal điểm cao nhất rồi gọi sophia_plan_1long_3short_funnel (locale="vi") để xuất đầy đủ phễu 1 video YouTube dài + 3 video Short kèm mã giảm giá và sub_id.',
    promptEn:
      'Call sophia_zai_hunt_deals with minScore=70 and limit=5 to surface top recurring SaaS deals. Pick the highest-scoring deal and invoke sophia_plan_1long_3short_funnel (locale="en") to produce a complete 1-Long + 3-Short funnel with vanity coupon and sub_ids.',
  },
  {
    id: 'script-conversion-audit',
    category: 'conversion_script',
    titleVi: 'Chấm Điểm & Tự Sửa Kịch Bản Chốt Đơn (0–99)',
    titleEn: 'Audit & Auto-Fix Affiliate Video Script (0–99)',
    summaryVi:
      'Đánh giá hook 3 giây đầu, bằng chứng giao diện thật, nhịp độ đọc và độ rõ của mã coupon trên thang 5 trục để kéo điểm chuyển đổi lên trên 85.',
    summaryEn:
      'Score your opening hook, live UI proof, pacing, and coupon CTA clarity on a 5-axis 0–99 conversion rubric and apply actionable auto-fixes.',
    outcomeBadgeVi: 'Chấm 5 trục + Auto-Fix tức thì',
    outcomeBadgeEn: '5-Axis Score + Instant Auto-Fixes',
    toolsUsed: ['sophia_score_video_conversion'],
    promptVi:
      'Chấm điểm kịch bản Short 40 giây này bằng sophia_score_video_conversion (locale="vi", hasLiveUiProof=true). Sau đó viết lại đúng phần hook và CTA theo danh sách autoFixes trả về rồi chấm lại cho đến khi đạt >= 85/99.',
    promptEn:
      'Evaluate this 40-second Short script using sophia_score_video_conversion (locale="en", hasLiveUiProof=true). Rewrite the hook and CTA using the returned autoFixes and re-score until the script reaches >= 85/99.',
  },
  {
    id: 'premiere-resolve-fcpxml-bridge',
    category: 'nle_export',
    titleVi: 'Xuất Timeline FCPXML 1.10 Sang Premiere & DaVinci',
    titleEn: 'Export FCPXML 1.10 Timeline to Premiere & DaVinci',
    summaryVi:
      'Biến danh sách clip HTTPS, âm thanh lời thoại và phụ đề có mốc thời gian thành file FCPXML 1.10 chuẩn DTD để mở thẳng trong Premiere Pro hoặc DaVinci Resolve.',
    summaryEn:
      'Convert HTTPS video clips, dialogue audio tracks, and timed subtitle cues into DTD-valid FCPXML 1.10 ready to import into Adobe Premiere Pro or DaVinci Resolve.',
    outcomeBadgeVi: 'Chuẩn FCPXML 1.10 9:16 30p',
    outcomeBadgeEn: 'DTD-Valid FCPXML 1.10 9:16 30p',
    toolsUsed: ['sophia_export_fcpxml_110'],
    promptVi:
      'Dùng sophia_export_fcpxml_110 để tạo file timeline dọc 1080x1920 (30fps) từ các clip HTTPS và danh sách phụ đề của chiến dịch hiện tại. Lưu kết quả ra file .fcpxml để mở bằng DaVinci Resolve.',
    promptEn:
      'Use sophia_export_fcpxml_110 to build a vertical 1080x1920 (30fps) timeline from our HTTPS video clips and timed subtitle cues. Save the XML output as a .fcpxml file for Premiere Pro or DaVinci Resolve.',
  },
  {
    id: 'global-12market-prime-stagger',
    category: 'distribution',
    titleVi: 'Lập Lịch Đăng Giờ Vàng 12 Thị Trường Quốc Tế',
    titleEn: 'Schedule 12-Market Buyer Prime-Time Stagger',
    summaryVi:
      'Tính chính xác khung giờ mua hàng 08:00 / 19:30 theo múi giờ người mua và giãn cách YouTube (+0m), TikTok (+32m), Reels (+64m) tránh trùng lặp thuật toán.',
    summaryEn:
      'Compute 08:00 / 19:30 buyer local prime-time windows across 12 markets with staggered YouTube (+0m), TikTok (+32m), and Reels (+64m) publish slots.',
    outcomeBadgeVi: 'Giãn cách +0m / +32m / +64m',
    outcomeBadgeEn: '+0m / +32m / +64m Anti-Spam Stagger',
    toolsUsed: ['sophia_compute_prime_schedule'],
    promptVi:
      'Gọi sophia_compute_prime_schedule cho 3 thị trường en, vi, ja với seedKey theo mã chiến dịch hôm nay. Lập bảng lịch đăng YouTube Shorts, TikTok và Instagram Reels theo giờ ISO.',
    promptEn:
      'Call sophia_compute_prime_schedule for en, vi, and ja buyer markets using today’s campaign seedKey. Produce a publish calendar table with ISO timestamps for YouTube Shorts, TikTok, and Instagram Reels.',
  },
  {
    id: 'bilingual-vi-en-affiliate-sprint',
    category: 'localization',
    titleVi: 'Nhân Bản 1 Deal SaaS Thành Phễu Song Ngữ VI + EN',
    titleEn: 'Clone 1 SaaS Deal into Dual VI + EN Funnels',
    summaryVi:
      'Từ 1 sản phẩm SaaS đang có tỷ lệ chuyển đổi tốt, tự động dựng song song kịch bản tiếng Việt và tiếng Anh kèm lịch phát sóng riêng từng múi giờ.',
    summaryEn:
      'Take one high-converting SaaS offer and generate parallel Vietnamese and English 4-video funnels with separate buyer-timezone stagger schedules.',
    outcomeBadgeVi: '2 Ngôn Ngữ × 4 Video = 8 Tài Sản',
    outcomeBadgeEn: '2 Locales × 4 Videos = 8 Assets',
    toolsUsed: ['sophia_plan_1long_3short_funnel', 'sophia_compute_prime_schedule'],
    promptVi:
      'Gọi sophia_plan_1long_3short_funnel hai lần cho cùng sản phẩm SaaS (một lần locale="vi", một lần locale="en"), sau đó gọi sophia_compute_prime_schedule cho cả vi và en để tạo kế hoạch xuất bản song ngữ hoàn chỉnh.',
    promptEn:
      'Run sophia_plan_1long_3short_funnel twice for the same SaaS offer (locale="vi" and locale="en"), then run sophia_compute_prime_schedule for both locales to assemble a full bilingual launch sheet.',
  },
  {
    id: 'zero-key-research-to-publish-loop',
    category: 'full_loop',
    titleVi: 'Vòng Lặp Agent Khép Kín: Săn Deal → Chấm Điểm → Lên Lịch',
    titleEn: 'End-to-End Agent Loop: Hunt → Score → Schedule',
    summaryVi:
      'Kết hợp hệ công cụ MCP của Sophia trong một lượt chạy duy nhất để xuất bản bộ kế hoạch affiliate video sẵn sàng quay dựng.',
    summaryEn:
      'Chain Sophia’s MCP tools in a single autonomous run from verified deal discovery through script scoring and multi-platform prime-time scheduling.',
    outcomeBadgeVi: 'Quy Trình Tự Động 1 Lệnh',
    outcomeBadgeEn: 'Single-Prompt Autonomous Pipeline',
    toolsUsed: [
      'sophia_zai_hunt_deals',
      'sophia_plan_1long_3short_funnel',
      'sophia_score_video_conversion',
      'sophia_compute_prime_schedule',
    ],
    promptVi:
      'Chạy quy trình khép kín: (1) sophia_zai_hunt_deals chọn top 1 deal AI video, (2) sophia_plan_1long_3short_funnel tạo 4 slot video, (3) sophia_score_video_conversion kiểm định Short #1, và (4) sophia_compute_prime_schedule chốt lịch đăng giờ vàng.',
    promptEn:
      'Execute a full autonomous loop: (1) sophia_zai_hunt_deals for the top AI video offer, (2) sophia_plan_1long_3short_funnel for the 4-video pack, (3) sophia_score_video_conversion to audit Short #1, and (4) sophia_compute_prime_schedule to lock prime-time slots.',
  },
  {
    id: 'claude-code-zai-cli-master-bridge',
    category: 'full_loop',
    titleVi: 'Vận Hành Sâu ZAi CLI × Claude Code → Xưởng Video 1 Dài 3 Ngắn',
    titleEn: 'Deep ZAi CLI × Claude Code → 1-Long 3-Short Video Factory',
    summaryVi:
      'Kết nối cầu nối MCP kép (ZAi CLI local stdio + Sophia Cloud HTTP) để đẩy gói zai.sophia_handoff.v1 đã duyệt vào Xưởng Video Flagship 2026 (1 Dài 16:9 + 3 Ngắn 9:16 + HyperFrames 60fps) và đối soát hoa hồng $ trực tiếp với hãng SaaS.',
    summaryEn:
      'Bridge dual MCP servers (local ZAi CLI stdio + Sophia Cloud HTTP) to push an approved zai.sophia_handoff.v1 bundle into the Flagship 2026 Video Factory (1-Long 16:9 + 3-Short 9:16 + HyperFrames 60fps) and reconcile direct-brand USD commissions.',
    outcomeBadgeVi: 'ZAi Local + Sophia Cloud · 0 Trung Gian',
    outcomeBadgeEn: 'ZAi Local + Sophia Cloud · Direct-Brand Only',
    toolsUsed: [
      'sophia_zai_hunt_deals',
      'sophia_ingest_zai_handoff',
      'sophia_score_video_conversion',
      'sophia_zai_reconcile_direct_usd',
    ],
    promptVi:
      'Đọc gói zai.sophia_handoff.v1 từ ZAi CLI (đã có humanApprovalProof), gọi sophia_ingest_zai_handoff (locale="vi") để sinh trọn bộ phễu 1 Dài 16:9 + 3 Ngắn 9:16 kèm khối HyperFrames 60fps và lịch giờ vàng, sau đó dùng sophia_zai_reconcile_direct_usd đối soát chênh lệch $ trực tiếp trên cổng đối tác SaaS.',
    promptEn:
      'Take the approved zai.sophia_handoff.v1 bundle from ZAi CLI (with humanApprovalProof), invoke sophia_ingest_zai_handoff (locale="en") to generate the 1-Long 16:9 + 3-Short 9:16 funnel with HyperFrames 60fps blocks and prime-time schedule, then audit direct vendor USD variance via sophia_zai_reconcile_direct_usd.',
  },
];

export interface McpClientMetadata {
  readonly id: McpClientId;
  readonly label: string;
  readonly configPathHintVi: string;
  readonly configPathHintEn: string;
}

export const MCP_CLIENT_OPTIONS: readonly McpClientMetadata[] = [
  {
    id: 'claude_code',
    label: 'Claude Code',
    configPathHintVi: 'Dán vào .mcp.json ở thư mục dự án hoặc ~/.claude.json',
    configPathHintEn: 'Paste into project .mcp.json or ~/.claude.json',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    configPathHintVi: 'Dán vào .cursor/mcp.json (Cursor Settings → MCP)',
    configPathHintEn: 'Paste into .cursor/mcp.json (Cursor Settings → MCP)',
  },
  {
    id: 'codex_windsurf',
    label: 'Codex & Windsurf',
    configPathHintVi: 'Dán vào ~/.codex/config.json hoặc ~/.codeium/windsurf/mcp_config.json',
    configPathHintEn: 'Paste into ~/.codex/config.json or ~/.codeium/windsurf/mcp_config.json',
  },
  {
    id: 'claude_desktop',
    label: 'Claude Desktop',
    configPathHintVi: 'Dán vào claude_desktop_config.json (Settings → Developer)',
    configPathHintEn: 'Paste into claude_desktop_config.json (Settings → Developer)',
  },
];

function shellSingleQuote(value: string): string {
  const sanitized = value.replace(/[\r\n]+/g, '');
  return `'${sanitized.replace(/'/g, `'\\''`)}'`;
}

const OPERATOR_HANDLE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;
const DEFAULT_OPERATOR_HANDLE = 'YOUR_OPERATOR_HANDLE';
const DEFAULT_SOPHIA_ORIGIN = 'https://aff.mekongmind.com';
const UNSAFE_HANDLE_INPUT_PATTERN = /[\s;'"`$\\/|&<>()!]/;
const EMAIL_DOMAIN_PATTERN = /^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Normalizes an operator handle or email address (e.g. `huuthong.dongthap@gmail.com`)
 * into a shell-safe `--profile` handle. Returns `'YOUR_OPERATOR_HANDLE'` when empty or invalid.
 */
export function normalizeOperatorHandle(emailOrHandle?: string | null): string {
  if (typeof emailOrHandle !== 'string') {
    return DEFAULT_OPERATOR_HANDLE;
  }
  const trimmed = emailOrHandle.trim();
  if (!trimmed || UNSAFE_HANDLE_INPUT_PATTERN.test(trimmed) || trimmed.includes('..')) {
    return DEFAULT_OPERATOR_HANDLE;
  }

  let candidate = trimmed;
  const atIndex = trimmed.indexOf('@');
  if (atIndex !== -1) {
    if (atIndex === 0 || atIndex !== trimmed.lastIndexOf('@')) {
      return DEFAULT_OPERATOR_HANDLE;
    }
    const domainPart = trimmed.slice(atIndex + 1);
    if (!EMAIL_DOMAIN_PATTERN.test(domainPart)) {
      return DEFAULT_OPERATOR_HANDLE;
    }
    candidate = trimmed
      .slice(0, atIndex)
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^[._-]+|[._-]+$/g, '')
      .slice(0, 48)
      .replace(/[._-]+$/g, '');
  }

  return OPERATOR_HANDLE_PATTERN.test(candidate) && !candidate.includes('..')
    ? candidate
    : DEFAULT_OPERATOR_HANDLE;
}

function normalizeOriginUrl(originOrEndpoint?: string): string {
  const trimmed = (originOrEndpoint ?? '').trim();
  if (!trimmed) return DEFAULT_SOPHIA_ORIGIN;
  try {
    const parsed = new URL(trimmed);
    const isLoopbackHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol === 'https:' || isLoopbackHttp) {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical HTTPS origin on malformed or hostile input
  }
  return DEFAULT_SOPHIA_ORIGIN;
}

/**
 * Generates the 1-Click MASTER ZAi CLI self-install & War-Room launch snippet
 * personalized with the operator's profile handle and minted API key.
 */
export function buildZaiMasterSelfInstallCommands(
  apiKey?: string,
  originUrl: string = DEFAULT_SOPHIA_ORIGIN,
  operatorHandle?: string | null,
): string {
  const token = apiKey && apiKey.trim().length > 0 ? apiKey.trim() : 'YOUR_SOPHIA_API_KEY';
  const safeInstallUrl = shellSingleQuote(`${normalizeOriginUrl(originUrl)}/api/zai/install`);
  const safeAuthHeader = shellSingleQuote(`Authorization: Bearer ${token}`);
  const safeHandle = normalizeOperatorHandle(operatorHandle);
  return [
    `curl -fsSL ${safeInstallUrl} -H ${safeAuthHeader} | bash`,
    `~/.zai/bin/zai cockpit --profile '${safeHandle}'`,
  ].join('\n');
}

/**
 * Generates a ready-to-paste macOS Native `Terminal.app` hermetic ZAi cockpit
 * launcher snippet isolated per operator profile (`--profile`).
 */
export function buildZaiNativeCockpitCommands(
  operatorHandle?: string | null,
): string {
  const safeHandle = normalizeOperatorHandle(operatorHandle);
  return [
    `~/.zai/bin/zai cockpit --profile '${safeHandle}'`,
    `~/.zai/bin/zai atoz preflight-and-run --profile '${safeHandle}' --target example.com --pack 1_long_3_short`,
  ].join('\n');
}

/**
 * Generates ready-to-paste `claude mcp add` terminal commands for Claude Code
 * (remote Sophia Cloud Streamable HTTP + unified local ZAi CLI stdio).
 */
export function buildClaudeCodeCliAddCommands(
  apiKey?: string,
  endpointUrl: string = MCP_ENDPOINT_URL,
): string {
  const token = apiKey && apiKey.trim().length > 0 ? apiKey.trim() : 'YOUR_SOPHIA_API_KEY';
  const safeEndpoint = shellSingleQuote(endpointUrl.trim() || MCP_ENDPOINT_URL);
  const safeAuthHeader = shellSingleQuote(`Authorization: Bearer ${token}`);
  return [
    `claude mcp add --transport http sophia-video-affiliate ${safeEndpoint} --header ${safeAuthHeader}`,
    'claude mcp add --transport stdio zai-local -- ~/.zai/bin/zai mcp',
  ].join('\n');
}

/**
 * Generates a ready-to-paste `mcpServers` JSON snippet for the selected client.
 */
export function buildMcpClientConfigSnippet(
  clientId: McpClientId,
  apiKey?: string,
  endpointUrl: string = MCP_ENDPOINT_URL,
): string {
  const token = apiKey && apiKey.trim().length > 0 ? apiKey.trim() : 'YOUR_SOPHIA_API_KEY';

  if (clientId === 'claude_code') {
    return JSON.stringify(
      {
        mcpServers: {
          'sophia-video-affiliate': {
            type: 'http',
            url: endpointUrl,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
          'zai-local': {
            type: 'stdio',
            command: 'zsh',
            args: ['-lc', '~/.zai/bin/zai mcp'],
          },
        },
      },
      null,
      2,
    );
  }

  if (clientId === 'claude_desktop') {
    return JSON.stringify(
      {
        mcpServers: {
          'sophia-video-affiliate': {
            command: 'npx',
            args: [
              '-y',
              'mcp-remote',
              endpointUrl,
              '--header',
              `Authorization: Bearer ${token}`,
            ],
          },
        },
      },
      null,
      2,
    );
  }

  return JSON.stringify(
    {
      mcpServers: {
        'sophia-video-affiliate': {
          type: 'http',
          url: endpointUrl,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    },
    null,
    2,
  );
}
