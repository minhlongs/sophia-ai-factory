export type GuideOutcomeLocale = 'vi' | 'en';
export type GuidePersonaId = 'web_nocode' | 'master_warroom' | 'dev_oss_mcp';

export interface PersonaStep {
  readonly step: string;
  readonly title: string;
  readonly detail: string;
  readonly ctaLabel?: string;
  readonly href?: string;
  readonly command?: string;
}

export interface PersonaTab {
  readonly id: GuidePersonaId;
  readonly tabLabel: string;
  readonly headline: string;
  readonly summary: string;
  readonly steps: readonly PersonaStep[];
  readonly paneExplainer?: {
    readonly leftTitle: string;
    readonly leftDetail: string;
    readonly rightTitle: string;
    readonly rightDetail: string;
  };
  readonly updateCommand?: {
    readonly label: string;
    readonly command: string;
  };
}

export interface CarGearItem {
  readonly gear: 'P' | 'D' | 'S' | 'R';
  readonly title: string;
  readonly slashCommand: string;
  readonly costBadge: string;
  readonly prompt: string;
  readonly detail: string;
}

export interface OutcomePromptRow {
  readonly id: string;
  readonly goal: string;
  readonly slashCommand: string;
  readonly prompt: string;
  readonly costBadge: string;
}

export interface ZeroSpendStep {
  readonly step: string;
  readonly title: string;
  readonly detail: string;
  readonly command: string;
  readonly costBadge: string;
}

export interface PracticalRecipe {
  readonly id: string;
  readonly title: string;
  readonly stages: readonly string[];
  readonly gateLabel: string;
  readonly outcome: string;
}

export interface IncludedLayerRow {
  readonly userAction: string;
  readonly systemAutomated: string;
}

export interface RuntimeSurfaceRow {
  readonly surface: string;
  readonly setup: string;
  readonly invocation: string;
  readonly warRoomHud: string;
}

export interface GuideOutcomeHubCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly copyAiMarkdownLabel: string;
  readonly copyAiMarkdownBusy: string;
  readonly copyAiMarkdownDone: string;
  readonly copyAiMarkdownError: string;
  readonly copyPromptLabel: string;
  readonly copyCommandLabel: string;
  readonly copiedInlineLabel: string;
  readonly copyErrorInlineLabel: string;
  readonly personaSectionTitle: string;
  readonly personaSectionSubtitle: string;
  readonly personaTablistLabel: string;
  readonly personas: readonly PersonaTab[];
  readonly safetyTitle: string;
  readonly safetyBody: string;
  readonly safetyShortcutNote: string;
  readonly carGearsTitle: string;
  readonly carGearsSubtitle: string;
  readonly carGears: readonly CarGearItem[];
  readonly outcomeSectionTitle: string;
  readonly outcomeSectionSubtitle: string;
  readonly outcomeRows: readonly OutcomePromptRow[];
  readonly tryRunTitle: string;
  readonly tryRunSubtitle: string;
  readonly tryRunSteps: readonly ZeroSpendStep[];
  readonly recipesTitle: string;
  readonly recipesSubtitle: string;
  readonly recipes: readonly PracticalRecipe[];
  readonly goldenStopRuleLabel: string;
  readonly goldenStopRuleBody: string;
  readonly includedTitle: string;
  readonly includedSubtitle: string;
  readonly includedColUser: string;
  readonly includedColSystem: string;
  readonly includedRows: readonly IncludedLayerRow[];
  readonly runtimeTitle: string;
  readonly runtimeColSurface: string;
  readonly runtimeColSetup: string;
  readonly runtimeColInvoke: string;
  readonly runtimeColHud: string;
  readonly runtimeRows: readonly RuntimeSurfaceRow[];
}

export function buildGuideAiMarkdown(locale: GuideOutcomeLocale): string {
  if (locale === 'vi') {
    return [
      '# Sophia AI Factory — Hướng Dẫn Khởi Động Nhanh Cho AI',
      '',
      'Nguồn chuẩn (Canonical Machine-Readable Context):',
      '- https://aff.mekongmind.com/context.md',
      '- https://aff.mekongmind.com/llms.txt',
      '',
      '## Vòng Lặp OPC 5 Chặng & 4 Lệnh Chủ Lực (Tự Động Định Tuyến Tiếng Việt / English)',
      '- `/zai-play`: Chặng 1 ($0.00) — khóa ICP, phản-chân-dung & đối soát bằng chứng kèo SaaS Direct-Brand.',
      '- `/zai-atoz`: Chặng 2–3 — sản xuất 1 mạch A–Z: 1 Video Dài 4K (16:9) + 3 Shorts 4K (9:16), dừng tại 1 cửa duyệt `[A]` / `Option+A` duy nhất rồi tự động render -> `/zai-review` độc lập -> đồng bộ Sophia Web UI.',
      '- `/zai-opc`: Chặng 4–5 ($0.00) — Giao ban sáng Chỉ huy OPC, Tuần tra hậu xuất bản 6 mốc (`T+1h`..`T+14d`), hiệu chuẩn GBrain Brier & kiểm tra Kho Tệp B2B Vault.',
      '- `/zai-fix`: Sửa nhanh $0.00 — chẩn đoán nguyên nhân bằng Video Microscope & remux cục bộ, không tốn thêm fal.ai.',
      '- `/zai-advise`: Bàn mưu chiến lược $0.00 — soi kèo, chụp UI proof, phỏng vấn 1 câu/lần & chấm GO/PIVOT/SKIP.',
      '',
      '## Các Lệnh Chuyên Biệt Khác (/zai-*)',
      '- `/zai-review`: Kiểm định độc lập đa phương thức & kính hiển vi video (`@zai-suntzu`) bắt buộc trước khi đồng bộ Web UI ($0.00).',
      '- `/zai-hunt`: Săn top kèo Direct-Brand SaaS hoa hồng recurring cao, cookie dài ($0.00).',
      '- `/zai-suntzu`: Nhờ Quân sư thẩm định kịch bản, điểm nghẽn chuyển đổi & rủi ro chính sách ($0.00).',
      '- `/zai-deals`: Kiểm tra lịch sử biến động chính sách 347 kèo SaaS ($0.00).',
      '- `/zai-mkt`: Kiểm tra chuỗi tracking direct-brand ($0.00) & biên dịch cụm bài review/compare Dual-Read GEO.',
      '',
      '## Quy Tắc An Toàn $0.00 & Quyền Kiểm Soát Của Con Người',
      '- AI nghiên cứu, viết kịch bản, kiểm tra 347 kèo và chạy thử chuỗi tracking với chi phí $0.00.',
      '- Không bao giờ tiêu tiền fal.ai hoặc đăng lên mạng xã hội khi chưa có xác nhận trực tiếp từ bạn (phím [A] / Option+A hoặc /dashboard/approvals).',
      '- 100% hoa hồng affiliate thuộc về bạn, rút trực tiếp từ portal hãng SaaS.',
      '',
      '## Cập Nhật Buồng Lái MASTER (1 Lệnh)',
      '```bash',
      '~/.zai/bin/zai update',
      '```',
    ].join('\n');
  }

  return [
    '# Sophia AI Factory — AI-Ready Quickstart Context',
    '',
    'Canonical Machine-Readable Endpoints:',
    '- https://aff.mekongmind.com/context.md',
    '- https://aff.mekongmind.com/llms.txt',
    '',
    '## 5-Stage OPC Loop & 4 Core Commands (Auto-Routed VI / EN Prompts)',
    '- `/zai-play`: Stage 1 ($0.00) — lock ICP, anti-personas & claim-vs-evidence reconciliation on Direct-Brand SaaS deals.',
    '- `/zai-atoz`: Stages 2–3 — End-to-End 4K A–Z Production: 1 Long 4K (16:9) + 3 Shorts 4K (9:16), pauses at ONE consolidated `[A]` / `Option+A` spend gate, then auto-runs render -> isolated `/zai-review` -> fail-closed Web UI sync.',
    '- `/zai-opc`: Stages 4–5 ($0.00) — OPC Commander morning brief, 6-window post-publish patrol (`T+1h`..`T+14d`), GBrain Brier calibration & Owned B2B Stack Vault.',
    '- `/zai-fix`: $0.00 Cause-First Repair — diagnoses framing, captions, audio pops, or sync via Video Microscope and repairs locally with zero extra fal.ai spend.',
    '- `/zai-advise`: $0.00 Strategic Advisor — scouts offers & UI proof, runs 1-question-at-a-time pushback interview, previews ~$2.17 cost & GO/PIVOT/SKIP verdict.',
    '',
    '## Additional Composable Commands (/zai-*)',
    '- `/zai-review`: Isolated multimodal & microscope quality gate (`@zai-suntzu`) required before Web UI sync ($0.00).',
    '- `/zai-hunt`: Discover top Direct-Brand SaaS deals with high recurring commission and long cookies ($0.00).',
    '- `/zai-suntzu`: Audit script conversion bottlenecks and brand policy risks before spending render credits ($0.00).',
    '- `/zai-deals`: Inspect policy and commission change history across 347 SaaS programs ($0.00).',
    '- `/zai-mkt`: Verify the direct-brand attribution chain ($0.00) and compile Dual-Read GEO review/compare clusters.',
    '',
    '## $0.00 Safety & Human-Approval Boundary',
    '- AI researches deals, drafts scripts, audits 347 SaaS policies, and verifies tracking chains for $0.00.',
    '- Paid fal.ai renders and social publishing NEVER run without explicit human approval (key [A] / Option+A or /dashboard/approvals).',
    '- 100% of affiliate commissions belong directly to the creator and withdraw directly from each SaaS brand portal.',
    '',
    '## 1-Line MASTER War-Room Update',
    '```bash',
    '~/.zai/bin/zai update',
    '```',
  ].join('\n');
}

const HUB_COPY_VI: GuideOutcomeHubCopy = {
  eyebrow: 'BẮT ĐẦU TRONG 30 GIÂY · HƯỚNG ĐẾN KẾT QUẢ',
  title: 'Lái Như Ô Tô Số Tự Động (P · D · S · R) — Không Cần Đọc Tài Liệu Kỹ Thuật',
  subtitle:
    'Tất cả thao tác phức tạp đã được ẩn bên dưới 5 tab Web Studio và 4 số tự động (P · D · S · R) kèm ngôn ngữ tự nhiên. Bắt đầu thử nghiệm hoàn toàn miễn phí $0.00, chỉ tiêu tiền render khi chính bạn bấm duyệt.',
  copyAiMarkdownLabel: 'Sao chép Markdown cho AI',
  copyAiMarkdownBusy: 'Đang sao chép...',
  copyAiMarkdownDone: 'Đã chép Markdown (kèm /context.md & /llms.txt) — dán ngay vào Claude / ChatGPT / Cursor.',
  copyAiMarkdownError: 'Trình duyệt chặn clipboard. Hãy chọn thủ công hoặc thử lại.',
  copyPromptLabel: 'Chép câu lệnh',
  copyCommandLabel: 'Chép lệnh',
  copiedInlineLabel: 'Đã sao chép',
  copyErrorInlineLabel: 'Không thể sao chép',
  personaSectionTitle: '1. Chọn Đúng Cách Bạn Dùng Sophia Trong 10 Giây',
  personaSectionSubtitle:
    'Mỗi nhóm người dùng chỉ cần làm đúng 3 bước gọn nhẹ thuộc đường dẫn của mình.',
  personaTablistLabel: 'Chọn vai trò sử dụng Sophia',
  personas: [
    {
      id: 'web_nocode',
      tabLabel: '1. Dùng ngay trên Web (0 dòng lệnh)',
      headline: 'Dành cho nhà sáng tạo & chủ kênh — thao tác 100% bằng chuột trên trình duyệt',
      summary:
        'Không cài phần mềm, không mở Terminal. Chỉ cần 1 khóa FAL_KEY ($10 trả theo lượt) để chạy trọn vòng lặp OPC 5 chặng: Dán khóa → Đúc gói 4K → Duyệt Exit-7 → Tuần tra 6 mốc & Thu Kho Tệp B2B Vault.',
      steps: [
        {
          step: '01',
          title: 'Dán 1 khóa FAL_KEY ($10 Pay-As-You-Go)',
          detail:
            'Tắt Auto-Topup tại fal.ai, dán khóa vào Cài đặt BYOK (mã hóa AES-256-GCM, 0% phụ phí từ Sophia).',
          ctaLabel: 'Mở Cài đặt BYOK',
          href: '/dashboard/settings?tab=apiKeys',
        },
        {
          step: '02',
          title: 'Chọn kèo & dựng gói 1 Video Dài + 3 Shorts',
          detail:
            'Mở Video Studio, chọn 1 kèo Direct-Brand SaaS và để AI biên dịch kịch bản + bản nháp ở mức $0.00.',
          ctaLabel: 'Mở Video Studio',
          href: '/video-studio',
        },
        {
          step: '03',
          title: 'Kiểm duyệt 5-Gate & Đăng kênh',
          detail:
            'Xem trước thành phẩm, kiểm tra điểm 5-Gate Viral và chỉ bấm duyệt đăng khi bạn hoàn toàn ưng ý.',
          ctaLabel: 'Mở Cổng Duyệt',
          href: '/dashboard/approvals',
        },
      ],
    },
    {
      id: 'master_warroom',
      tabLabel: '2. Buồng lái ZAi MASTER (Mac Terminal.app)',
      headline: 'Dành cho nhà vận hành MASTER — màn hình đôi tốc độ cao với Radar 10Hz',
      summary:
        'Cài đặt gọn trong 3 dòng lệnh trên macOS. Chạy song song lệnh tự nhiên bên trái và bảng kiểm soát chi tiêu + Radar thời gian thực bên phải.',
      steps: [
        {
          step: '01',
          title: 'Cài công cụ nền trên macOS (chạy 1 lần)',
          detail: 'Cài sẵn Node.js, FFmpeg và tmux qua Homebrew để hỗ trợ màn hình đôi.',
          command: 'brew install node ffmpeg tmux',
        },
        {
          step: '02',
          title: 'Cài đặt ZAi MASTER CLI bằng khóa tài khoản của bạn',
          detail: 'Tự động đồng bộ kỹ năng đã ký SHA-256 và bộ công cụ chuẩn MASTER.',
          command:
            'curl -fsSL -H "Authorization: Bearer YOUR_SOPHIA_API_KEY" https://aff.mekongmind.com/api/zai/install | bash',
        },
        {
          step: '03',
          title: 'Mở Buồng lái màn hình đôi',
          detail: 'Khởi chạy không gian làm việc 2 khung trực quan ngay trong Terminal.app.',
          command: '~/.zai/bin/zai cockpit',
        },
      ],
      paneExplainer: {
        leftTitle: 'Khung Trái — Vòng Lặp OPC 4 Lệnh (/zai-play → /zai-atoz → /zai-opc)',
        leftDetail:
          'Gõ /zai-play để khóa ICP, /zai-atoz để đúc gói 4K (1 Dài + 3 Ngắn), và /zai-opc để giao ban sáng + tuần tra hậu xuất bản 6 mốc & soi Kho Tệp B2B Vault.',
        rightTitle: 'Khung Phải — Radar 10Hz 3 Vùng (Zone A / B / C)',
        rightDetail:
          'Hiển thị trạng thái kèo, dự toán chi phí và hàng chờ kiểm duyệt. Bấm phím đơn [A] hoặc tổ hợp Option+A để phê duyệt chi tiêu render.',
      },
      updateCommand: {
        label: 'Cập nhật nhanh hàng ngày (1 lệnh duy nhất)',
        command: '~/.zai/bin/zai update',
      },
    },
    {
      id: 'dev_oss_mcp',
      tabLabel: '3. Lập trình viên Tự Host OSS & Cursor/Codex',
      headline: 'Dành cho kỹ sư muốn tự triển khai mã nguồn Apache-2.0 hoặc kết nối Remote MCP',
      summary:
        'Tách riêng toàn bộ quy trình clone mã nguồn và cấu hình HTTP MCP để người dùng phổ thông không bị rối mắt.',
      steps: [
        {
          step: '01',
          title: 'Clone mã nguồn Apache-2.0 công khai',
          detail: 'Tự chạy cục bộ hoặc triển khai lên Cloudflare Workers riêng của bạn.',
          command: 'git clone https://github.com/minhlongs/sophia-ai-factory.git',
        },
        {
          step: '02',
          title: 'Kết nối Remote HTTP MCP cho Cursor / Codex',
          detail: 'Dùng endpoint MCP chuẩn HTTP với header Authorization: Bearer YOUR_SOPHIA_API_KEY.',
          command: 'https://aff.mekongmind.com/api/mcp',
        },
        {
          step: '03',
          title: 'Kiểm tra cấu hình & khóa BYOK',
          detail: 'Hoàn tất thiết lập khóa hoặc xem lộ trình gói dịch vụ khi cần mở rộng.',
          ctaLabel: 'Mở Setup Wizard',
          href: '/setup',
        },
      ],
    },
  ],
  safetyTitle: 'Ranh Giới An Toàn Con Người Kiểm Soát ($0.00 & Zero-Custody)',
  safetyBody:
    'AI nghiên cứu kèo, soạn kịch bản, rà soát biến động chính sách của 347 hãng SaaS và kiểm thử chuỗi tracking hoàn toàn ở mức $0.00. Hệ thống KHÔNG BAO GIỜ tự tiêu tín dụng fal.ai, KHÔNG BAO GIỜ tự đăng bài lên kênh mạng xã hội của bạn, và KHÔNG BAO GIỜ giữ hộ tiền hoa hồng affiliate của bạn nếu chưa có lệnh duyệt trực tiếp (phím [A] / Option+A hoặc tại /dashboard/approvals).',
  safetyShortcutNote:
    'Mẹo đi thẳng: Khi bạn đã chọn sẵn kèo, cứ gõ thẳng /zai-atoz để làm luôn mà không bắt buộc chạy lại mọi bước nghiên cứu từ đầu.',
  carGearsTitle: 'Hộp Số Tự Động 4 Số (P · D · S · R) — Chỉ Cần Nhớ Đúng 4 Số Này',
  carGearsSubtitle:
    'Bạn chỉ cần nói tiếng Việt hoặc tiếng Anh tự nhiên như chủ xe — tài xế AI tự động sang số và lo toàn bộ phần máy móc phía sau.',
  carGears: [
    {
      gear: 'P',
      title: 'Số P · Chọn Kèo & Khách Mua',
      slashCommand: '/zai-play',
      costBadge: '$0.00',
      prompt: 'Gợi ý cho tôi 3 kèo phần mềm B2B hoa hồng trọn đời dễ làm nhất hôm nay',
      detail: 'AI tự rà 347 hãng phần mềm và khóa tệp khách mua ở hậu trường.',
    },
    {
      gear: 'D',
      title: 'Số D · Đúc Gói 4 Video 4K',
      slashCommand: '/zai-atoz',
      costBadge: 'Nháp $0.00 → Bấm Option+A mới chi ~$2.17',
      prompt: 'Làm trọn bộ 1 video dài + 3 video ngắn 4K tiếng Anh cho cometly.com',
      detail: 'AI tự chụp màn hình thật, viết kịch bản, dừng chờ bạn bấm Option+A, tự dựng 4K và đẩy lên Web chờ đăng.',
    },
    {
      gear: 'S',
      title: 'Số S · Giao Ban & Tuần Tra Tự Động',
      slashCommand: '/zai-opc',
      costBadge: '$0.00',
      prompt: 'Giao ban sáng: kiểm tra các video đã đăng, link ghim và khách B2B mới hôm nay',
      detail: 'AI tự tuần tra 4 kênh mạng xã hội và báo ngay cơ hội chốt đơn mới.',
    },
    {
      gear: 'R',
      title: 'Số R · Sửa Nhanh Không Tốn Tiền',
      slashCommand: '/zai-fix',
      costBadge: '$0.00',
      prompt: 'Giữ nguyên video vừa xuất, đổi tiêu đề video ngắn số 1 cho thu hút hơn với chi phí $0',
      detail: 'AI tự ghép lại trên máy trong vài giây, không tốn thêm 1 xu fal.ai.',
    },
  ],
  outcomeSectionTitle: '2. Hôm Nay Bạn Muốn Đạt Kết Quả Gì?',
  outcomeSectionSubtitle:
    'Chọn đúng mục tiêu bên dưới, bấm Chép câu lệnh và dán thẳng vào buồng lái — không cần nhớ cờ lệnh kỹ thuật.',
  outcomeRows: [
    {
      id: 'hunt-deals',
      goal: 'Tìm kèo SaaS hoa hồng trọn đời ngon nhất',
      slashCommand: '/zai-hunt',
      prompt:
        '/zai-hunt "Tìm top 5 kèo phần mềm SaaS hoa hồng định kỳ từ 30%, thời hạn cookie trên 60 ngày"',
      costBadge: '$0.00',
    },
    {
      id: 'full-4k-bundle',
      goal: 'Xuất trọn bộ 1 Video Dài 4K (16:9) + Thumbnail + 3 Video Ngắn 4K (9:16)',
      slashCommand: '/zai-atoz',
      prompt: '/zai-atoz "Làm trọn bộ 1 video dài + 3 video ngắn 4K tiếng Anh cho cometly.com"',
      costBadge: 'Nháp $0.00 → Duyệt Option+A',
    },
    {
      id: 'audit-script',
      goal: 'Nhờ Quân sư bắt bệnh kịch bản & rủi ro trước khi tốn tiền render',
      slashCommand: '/zai-suntzu',
      prompt:
        '/zai-suntzu "Kiểm tra điểm nghẽn chuyển đổi và rủi ro chính sách của submagic.co trước khi xuất video"',
      costBadge: '$0.00',
    },
    {
      id: 'policy-drift',
      goal: 'Kiểm tra lịch sử biến động chính sách 347 hãng phần mềm SaaS',
      slashCommand: '/zai-deals',
      prompt:
        '/zai-deals "Kiểm tra các hãng SaaS vừa thay đổi mức hoa hồng hoặc thời hạn cookie"',
      costBadge: '$0.00',
    },
    {
      id: 'zero-spend-edit',
      goal: 'Sửa nhanh tiêu đề / lời kêu gọi hành động / tốc độ 1 clip đã xuất với $0.00',
      slashCommand: '/zai-fix',
      prompt:
        '/zai-fix "Giữ nguyên video vừa xuất, đổi tiêu đề video ngắn số 1 và tăng nhịp lên 1.08x với chi phí $0"',
      costBadge: '$0.00',
    },
    {
      id: 'attribution-geo',
      goal: 'Kiểm tra chuỗi ghi nhận hoa hồng ($0.00) & tạo cụm bài đánh giá thân thiện tìm kiếm AI',
      slashCommand: '/zai-mkt',
      prompt:
        '/zai-mkt "Kiểm tra link ghi nhận hoa hồng và viết bộ bài đánh giá, so sánh cho cometly.com"',
      costBadge: '$0.00',
    },
    {
      id: 'marketing-playbook',
      goal: 'Khóa chân dung khách mua lý tưởng & góc so sánh đối thủ công bằng cho chiến dịch mới',
      slashCommand: '/zai-play',
      prompt:
        '/zai-play "Khóa tệp khách mua và góc so sánh công bằng cho cometly.com trước khi làm video"',
      costBadge: '$0.00',
    },
    {
      id: 'ethical-cro',
      goal: 'Kiểm tra chất lượng lượt nhấp link đối tác & gợi ý phương án thử nghiệm A/B',
      slashCommand: '/zai-cro',
      prompt:
        '/zai-cro "Kiểm tra dữ liệu lượt nhấp và đề xuất phương án thử nghiệm A/B ưu tiên cho cometly.com"',
      costBadge: '$0.00',
    },
    {
      id: 'opc-patrol-and-vault',
      goal: 'Chạy Giao Ban Sáng, tuần tra các video đã đăng & tổng hợp tệp khách hàng B2B mới',
      slashCommand: '/zai-opc',
      prompt:
        '/zai-opc "Giao ban sáng: kiểm tra các video đã đăng, link ghim và tệp khách B2B mới hôm nay"',
      costBadge: '$0.00',
    },
    {
      id: 'self-sell-sophia-deal0',
      goal: 'Kèo chủ lực #0: Giới thiệu Sophia AI Factory (30% hoa hồng định kỳ USD, cookie 90 ngày)',
      slashCommand: '/zai-atoz',
      prompt:
        '/zai-atoz "Làm trọn bộ 1 video dài + 3 video ngắn 4K giới thiệu Sophia AI Factory (aff.mekongmind.com)"',
      costBadge: '~$2.17 BYOK',
    },
  ],
  tryRunTitle:
    '3. Bài Chạy Thử Lần Đầu $0.00 (5 Phút · Chỉ Tạo Bản Nháp, Không Tốn Tiền, Không Đăng Kênh)',
  tryRunSubtitle:
    'Làm thử đúng 4 bước dưới đây để thấy toàn bộ quy trình hoạt động thật mà ví fal.ai vẫn giữ nguyên $0.00.',
  tryRunSteps: [
    {
      step: '01',
      title: 'Kiểm tra sức khỏe môi trường',
      detail: 'Xác nhận Node, FFmpeg, khóa kết nối và kỹ năng đã sẵn sàng trước khi chạy.',
      command: 'zai doctor --verify-runtime',
      costBadge: '$0.00',
    },
    {
      step: '02',
      title: 'Mở buồng lái màn hình đôi',
      detail: 'Khởi động khung lệnh bên trái và Radar giám sát chi phí bên phải.',
      command: 'zai cockpit',
      costBadge: '$0.00',
    },
    {
      step: '03',
      title: 'Săn nhanh 5 kèo Direct-Brand SaaS',
      detail: 'Đọc dữ liệu đã xác minh và chấm điểm hoa hồng recurring hoàn toàn miễn phí.',
      command: '/zai-hunt "Tìm top 5 kèo Direct-Brand SaaS hoa hồng recurring từ 30%"',
      costBadge: '$0.00',
    },
    {
      step: '04',
      title: 'Chạy nháp /zai-atoz và dừng trước cổng duyệt [A]',
      detail:
        'Hệ thống chạy qua Gate 1 & Gate 2 rồi dừng lại ở bản xem trước HTML Storyboard ngoại tuyến. Chỉ khi bạn tự bấm [A] thì render có phí mới bắt đầu — tổng chi phí hiện tại vẫn là $0.00.',
      command: '/zai-atoz "Tạo bản nháp storyboard 1 dài 3 ngắn cho cometly.com"',
      costBadge: '$0.00 đến khi bấm [A]',
    },
  ],
  recipesTitle: '4. 4 Chuỗi Công Thức Thực Chiến Có Điểm Dừng Con Người',
  recipesSubtitle:
    'Mỗi chuỗi công thức đều gắn cổng kiểm duyệt rõ ràng để bạn nắm quyền quyết định ở mọi bước sinh chi phí hoặc xuất bản.',
  recipes: [
    {
      id: 'hunt-to-4k',
      title: 'Săn kèo mới → Xuất gói 4K',
      stages: ['/zai-hunt (Chọn kèo)', '/zai-suntzu (Soi rủi ro)', '/zai-atoz (Storyboard $0.00)'],
      gateLabel: '👤 Người duyệt — Phím A',
      outcome: 'Xuất 1 Video Dài 4K + Thumbnail + 3 Shorts 4K sẵn sàng đăng kênh.',
    },
    {
      id: 'compare-verified',
      title: 'So sánh 2 hãng SaaS có ngày đối chiếu minh bạch',
      stages: ['/zai-deals (Kiểm chính sách)', '/zai-suntzu (Đối chiếu số liệu)', '/zai-mkt (Biên dịch bảng so sánh)'],
      gateLabel: '👤 Người duyệt — Phím A',
      outcome: 'Bài so sánh & video đối chiếu có ngày xác minh giá và điều khoản minh bạch.',
    },
    {
      id: 'geo-no-shopify',
      title: 'Phủ sóng SEO & AI Trích dẫn không cần Shopify',
      stages: ['/zai-deals (Lấy link direct-brand)', '/zai-mkt (Dual-Read GEO + /md)', 'Kiểm thử tracking $0.00'],
      gateLabel: '👤 Người duyệt — Phím A',
      outcome: 'Cụm bài Review / Compare / Best / Deals thân thiện cả người đọc lẫn công cụ tìm kiếm AI.',
    },
    {
      id: 'zero-spend-polish',
      title: 'Tối ưu clip đã xuất với $0.00',
      stages: ['Giữ nguyên video gốc', 'Đổi tiêu đề / CTA / tốc độ 1.08x', 'Kiểm tra âm lượng chuẩn -1.6 dBTP'],
      gateLabel: '👤 Người duyệt — Phím A',
      outcome: 'Ra phiên bản tối ưu mới mà không tốn thêm 1 xu gọi lại fal.ai.',
    },
  ],
  goldenStopRuleLabel: 'Nguyên tắc dừng vàng',
  goldenStopRuleBody:
    'Dừng chuỗi ngay khi thiếu bằng chứng giá/hoa hồng thật từ trang hãng — không bao giờ lấp chỗ trống bằng số liệu suy đoán.',
  includedTitle: '5. Giải Ngố Thành Phần Đi Kèm & Tương Thích Công Cụ AI',
  includedSubtitle:
    'Bạn chỉ cần nhớ đúng 4 số tự động (P · D · S · R) hoặc 5 tab trên Web Studio — mọi lớp kiểm soát chất lượng và kỹ thuật đều chạy tự động phía sau.',
  includedColUser: 'Bạn gõ hoặc bấm gì',
  includedColSystem: 'Hệ thống tự động lo phía sau',
  includedRows: [
    {
      userAction: 'Chỉ 4 số tự động /zai-* (hoặc 5 tab trên Web Studio)',
      systemAutomated: '51 Dual MCP tools & 31 lệnh CLI tự phối hợp đúng thứ tự.',
    },
    {
      userAction: 'Chọn kèo SaaS muốn làm nội dung',
      systemAutomated: 'Sổ cái lịch sử biến động chính sách 347 kèo SaaS tự đối chiếu điều khoản & cookie.',
    },
    {
      userAction: 'Bấm duyệt [A] / Option+A hoặc Duyệt trên Web',
      systemAutomated: 'Bộ cổng bảo vệ chi phí, kiểm duyệt nội dung & chuẩn âm thanh tự động chạy trước khi xuất bản.',
    },
  ],
  runtimeTitle: 'Bảng Tương Thích Bề Mặt Chạy',
  runtimeColSurface: 'Bề mặt chạy',
  runtimeColSetup: 'Cài đặt',
  runtimeColInvoke: 'Cách gọi lệnh',
  runtimeColHud: 'Radar tmux đôi & Phím [A]',
  runtimeRows: [
    {
      surface: 'Web Studio (/video-studio)',
      setup: '0 cài đặt · Mọi gói',
      invocation: 'Bấm trực tiếp trên 5 tab giao diện',
      warRoomHud: 'Duyệt trực quan tại /dashboard/approvals',
    },
    {
      surface: 'Claude Code War-Room',
      setup: 'Mặc định gói MASTER',
      invocation: 'Gõ /zai-* tự nhiên',
      warRoomHud: 'Đầy đủ màn hình đôi tmux + Radar 10Hz + phím [A]',
    },
    {
      surface: 'Cursor',
      setup: 'Gắn MCP hoặc slash command',
      invocation: 'Gõ /zai-* hoặc gọi công cụ MCP',
      warRoomHud: 'Không có màn hình đôi tmux Radar',
    },
    {
      surface: 'Codex',
      setup: 'Gắn Remote HTTP MCP',
      invocation: 'Gọi $zai-* qua MCP',
      warRoomHud: 'Không có màn hình đôi tmux Radar',
    },
  ],
};

const HUB_COPY_EN: GuideOutcomeHubCopy = {
  eyebrow: 'START IN 30 SECONDS · OUTCOME-FIRST GUIDE',
  title: 'Drive Like an Automatic Car (P · D · S · R) — Skip the Dense Engineering Spec',
  subtitle:
    'All underlying automation stays cleanly behind 5 Web Studio tabs and 4 automatic gears (P · D · S · R) with plain natural speech. Start at $0.00 and only spend render credits when you personally approve.',
  copyAiMarkdownLabel: 'Copy Markdown for AI',
  copyAiMarkdownBusy: 'Copying...',
  copyAiMarkdownDone: 'Copied AI Markdown (with /context.md & /llms.txt) — paste into Claude, ChatGPT, or Cursor.',
  copyAiMarkdownError: 'Clipboard access was blocked by the browser. Please retry or copy manually.',
  copyPromptLabel: 'Copy Prompt',
  copyCommandLabel: 'Copy Command',
  copiedInlineLabel: 'Copied',
  copyErrorInlineLabel: 'Copy failed',
  personaSectionTitle: '1. Choose How You Use Sophia in 10 Seconds',
  personaSectionSubtitle:
    'Pick your operating style below — each path shows only the 3 steps that apply to you.',
  personaTablistLabel: 'Choose your Sophia operating role',
  personas: [
    {
      id: 'web_nocode',
      tabLabel: '1. Use on Web Now (Zero CLI)',
      headline: 'For affiliate creators & channel owners — 100% point-and-click in the browser',
      summary:
        'No installs, no terminal windows. Paste 1 single $10 Pay-As-You-Go FAL_KEY to run the full 5-Stage OPC Loop: Paste Key → Produce 4K Pack → Exit-7 Approve → 6-Window Patrol & Owned B2B Vault.',
      steps: [
        {
          step: '01',
          title: 'Paste 1 FAL_KEY ($10 Pay-As-You-Go)',
          detail:
            'Turn Auto-Topup OFF at fal.ai and paste your key in BYOK Settings (AES-256-GCM encrypted, 0% Sophia markup).',
          ctaLabel: 'Open BYOK Settings',
          href: '/dashboard/settings?tab=apiKeys',
        },
        {
          step: '02',
          title: 'Pick a deal & draft 1 Long + 3 Shorts',
          detail:
            'Open Video Studio, pick a Direct-Brand SaaS program, and let AI draft scripts and storyboards at $0.00.',
          ctaLabel: 'Open Video Studio',
          href: '/video-studio',
        },
        {
          step: '03',
          title: 'Pass 5-Gate Review & Publish',
          detail:
            'Inspect your finished renders, verify the 5-Gate Viral checklist, and approve publishing only when ready.',
          ctaLabel: 'Open Approval Hub',
          href: '/dashboard/approvals',
        },
      ],
    },
    {
      id: 'master_warroom',
      tabLabel: '2. ZAi MASTER War-Room (Mac Terminal.app)',
      headline: 'For MASTER operators — split-screen command center with 10Hz Radar',
      summary:
        'Install in 3 lines on macOS. Run natural-language commands on the left while monitoring live spend and approval gates on the right.',
      steps: [
        {
          step: '01',
          title: 'Install macOS prerequisites (one-time)',
          detail: 'Install Node.js, FFmpeg, and tmux via Homebrew to enable the split-screen cockpit.',
          command: 'brew install node ffmpeg tmux',
        },
        {
          step: '02',
          title: 'Install ZAi MASTER CLI with your Sophia API key',
          detail: 'Syncs SHA-256 verified skills and the MASTER operator runtime automatically.',
          command:
            'curl -fsSL -H "Authorization: Bearer YOUR_SOPHIA_API_KEY" https://aff.mekongmind.com/api/zai/install | bash',
        },
        {
          step: '03',
          title: 'Launch the split-screen cockpit',
          detail: 'Opens the 2-pane interactive workspace directly inside Terminal.app.',
          command: '~/.zai/bin/zai cockpit',
        },
      ],
      paneExplainer: {
        leftTitle: 'Left Pane — 4-Command OPC Loop (/zai-play → /zai-atoz → /zai-opc)',
        leftDetail:
          'Run /zai-play to lock ICP, /zai-atoz to render 4K packs (1 Long + 3 Shorts), and /zai-opc for morning briefs, 6-window post-publish patrol & Owned B2B Vault.',
        rightTitle: 'Right Pane — 10Hz 3-Zone Radar (Zone A / B / C)',
        rightDetail:
          'Tracks deal status, estimated render cost, and pending approvals. Press single key [A] or Option+A to approve spend.',
      },
      updateCommand: {
        label: '1-Command Daily Self-Update',
        command: '~/.zai/bin/zai update',
      },
    },
    {
      id: 'dev_oss_mcp',
      tabLabel: '3. Developers Self-Hosting OSS & Cursor/Codex',
      headline: 'For engineers self-hosting Apache-2.0 source or wiring Remote HTTP MCP',
      summary:
        'Repository cloning and raw MCP endpoint configuration stay cleanly isolated here so non-technical creators never hit git walls.',
      steps: [
        {
          step: '01',
          title: 'Clone the public Apache-2.0 repository',
          detail: 'Run locally or deploy to your own Cloudflare Workers account.',
          command: 'git clone https://github.com/minhlongs/sophia-ai-factory.git',
        },
        {
          step: '02',
          title: 'Connect Remote HTTP MCP in Cursor / Codex',
          detail: 'Point your MCP client at the HTTP endpoint with Authorization: Bearer YOUR_SOPHIA_API_KEY.',
          command: 'https://aff.mekongmind.com/api/mcp',
        },
        {
          step: '03',
          title: 'Configure BYOK keys & review plans',
          detail: 'Finish BYOK provisioning in Setup Wizard or review available workspace tiers.',
          ctaLabel: 'Open Setup Wizard',
          href: '/setup',
        },
      ],
    },
  ],
  safetyTitle: 'Human-Controlled Safety & Zero-Custody Boundary',
  safetyBody:
    'AI researches deals, drafts scripts, audits 347 SaaS policy changes, and tests attribution chains for $0.00. It NEVER spends fal.ai credits, NEVER publishes to your social accounts, and NEVER holds your affiliate commissions without your explicit human approval (key [A] / Option+A or /dashboard/approvals).',
  safetyShortcutNote:
    'Direct shortcut: If you already picked a SaaS deal, type /zai-atoz directly — you never have to re-run earlier research steps first.',
  carGearsTitle: '4-Gear Automatic Transmission (P · D · S · R) — The Only 4 Gears You Ever Need',
  carGearsSubtitle:
    'Speak in plain English or Vietnamese like a car owner — your AI chauffeur shifts gears and handles all underlying tools automatically.',
  carGears: [
    {
      gear: 'P',
      title: 'Gear P · Pick Offer & Buyer',
      slashCommand: '/zai-play',
      costBadge: '$0.00',
      prompt: 'Suggest the 3 easiest high-commission recurring B2B SaaS deals to promote today',
      detail: 'AI scans 347 direct-brand programs and locks your target buyer profile behind the scenes.',
    },
    {
      gear: 'D',
      title: 'Gear D · Produce 4K Video Pack',
      slashCommand: '/zai-atoz',
      costBadge: '$0.00 Draft → Press Option+A to spend ~$2.17',
      prompt: 'Create a complete 1 Long + 3 Shorts 4K English video pack for cometly.com',
      detail: 'AI captures real product UI, drafts scripts, pauses for your Option+A approval, renders 4K, and syncs to Web.',
    },
    {
      gear: 'S',
      title: 'Gear S · Morning Brief & Patrol',
      slashCommand: '/zai-opc',
      costBadge: '$0.00',
      prompt: 'Morning brief: check published videos, pinned links, and new B2B leads today',
      detail: 'AI patrols 4 social channels and highlights fresh deal opportunities automatically.',
    },
    {
      gear: 'R',
      title: 'Gear R · Zero-Cost Quick Fix',
      slashCommand: '/zai-fix',
      costBadge: '$0.00',
      prompt: 'Keep the rendered video, make Short #1 headline punchier at $0 cost',
      detail: 'AI remuxes locally in seconds without spending a single extra fal.ai cent.',
    },
  ],
  outcomeSectionTitle: '2. What Outcome Do You Want Today?',
  outcomeSectionSubtitle:
    'Match your goal below, click Copy Prompt, and paste straight into your cockpit — zero raw CLI flags required.',
  outcomeRows: [
    {
      id: 'hunt-deals',
      goal: 'Find top lifetime recurring SaaS affiliate deals',
      slashCommand: '/zai-hunt',
      prompt:
        '/zai-hunt "Find top 5 Direct-Brand SaaS deals with >= 30% recurring commission and > 60-day cookie"',
      costBadge: '$0.00',
    },
    {
      id: 'full-4k-bundle',
      goal: 'Produce a complete 1 Long 4K (16:9) + Thumbnail + 3 Shorts 4K (9:16) bundle',
      slashCommand: '/zai-atoz',
      prompt: '/zai-atoz "Create a complete 1 Long + 3 Shorts 4K English video pack for cometly.com"',
      costBadge: '$0.00 Draft → Option+A',
    },
    {
      id: 'audit-script',
      goal: 'Have the Advisor audit script conversion & policy risks before spending render credits',
      slashCommand: '/zai-suntzu',
      prompt:
        '/zai-suntzu "Audit conversion bottlenecks and policy risks for submagic.co before rendering"',
      costBadge: '$0.00',
    },
    {
      id: 'policy-drift',
      goal: 'Inspect commission & cookie policy changes across 347 SaaS programs',
      slashCommand: '/zai-deals',
      prompt:
        '/zai-deals "Check which SaaS deals recently changed commission rates or cookie windows"',
      costBadge: '$0.00',
    },
    {
      id: 'zero-spend-edit',
      goal: 'Quickly edit title / CTA / speed of an exported clip for $0.00 (zero fal.ai re-calls)',
      slashCommand: '/zai-fix',
      prompt:
        '/zai-fix "Keep exported footage, update the headline on Short #1 and set pace to 1.08x at $0 cost"',
      costBadge: '$0.00',
    },
    {
      id: 'attribution-geo',
      goal: 'Verify affiliate link tracking ($0.00) & generate AI-search-friendly review and comparison pages',
      slashCommand: '/zai-mkt',
      prompt:
        '/zai-mkt "Verify the direct-brand tracking link and write a review and comparison bundle for cometly.com"',
      costBadge: '$0.00',
    },
    {
      id: 'marketing-playbook',
      goal: 'Lock target buyer profile & fair competitor switching angle for a new campaign',
      slashCommand: '/zai-play',
      prompt:
        '/zai-play "Lock the ideal buyer profile and fair competitor comparison angle for cometly.com"',
      costBadge: '$0.00',
    },
    {
      id: 'ethical-cro',
      goal: 'Verify click tracking reliability & suggest ethical A/B conversion tests',
      slashCommand: '/zai-cro',
      prompt:
        '/zai-cro "Check partner click tracking readiness and recommend the next A/B test for cometly.com"',
      costBadge: '$0.00',
    },
    {
      id: 'opc-patrol-and-vault',
      goal: 'Run Morning Brief, patrol published videos & summarize new B2B leads',
      slashCommand: '/zai-opc',
      prompt:
        '/zai-opc "Morning brief: check published videos, pinned links, and new B2B leads today"',
      costBadge: '$0.00',
    },
    {
      id: 'self-sell-sophia-deal0',
      goal: 'Flagship Deal #0: Promote Sophia AI Factory (30% recurring USD commission, 90-day cookie)',
      slashCommand: '/zai-atoz',
      prompt:
        '/zai-atoz "Create a complete 1 Long + 3 Shorts 4K bundle promoting Sophia AI Factory (aff.mekongmind.com)"',
      costBadge: '~$2.17 BYOK',
    },
  ],
  tryRunTitle:
    '3. First $0.00 Draft-Only Try-Run (5 Minutes · Zero Spend, Zero Publishing)',
  tryRunSubtitle:
    'Walk through these 4 calm steps to test the full pipeline end-to-end while keeping your fal.ai balance untouched at $0.00.',
  tryRunSteps: [
    {
      step: '01',
      title: 'Verify runtime health',
      detail: 'Confirm Node, FFmpeg, credentials, and installed skills are ready.',
      command: 'zai doctor --verify-runtime',
      costBadge: '$0.00',
    },
    {
      step: '02',
      title: 'Open the split-screen cockpit',
      detail: 'Launch the command pane on the left and live spend radar on the right.',
      command: 'zai cockpit',
      costBadge: '$0.00',
    },
    {
      step: '03',
      title: 'Scout 5 Direct-Brand SaaS deals',
      detail: 'Inspect verified recurring commissions and cookie windows at zero cost.',
      command: '/zai-hunt "Find top 5 Direct-Brand SaaS deals with >= 30% recurring commission"',
      costBadge: '$0.00',
    },
    {
      step: '04',
      title: 'Draft /zai-atoz and pause before pressing [A]',
      detail:
        'Runs Gate 1 & Gate 2 and stops at the offline HTML Storyboard preview. Paid rendering only starts if you press [A] — your spend stays $0.00 until you approve.',
      command: '/zai-atoz "Draft 1 Long + 3 Shorts storyboard for cometly.com"',
      costBadge: '$0.00 until [A]',
    },
  ],
  recipesTitle: '4. Four Practical Chains with Explicit Human Approval Gates',
  recipesSubtitle:
    'Every operational recipe pauses at a visible human checkpoint before spending credits or publishing externally.',
  recipes: [
    {
      id: 'hunt-to-4k',
      title: 'Scout New Deal → Export 4K Bundle',
      stages: ['/zai-hunt (Pick deal)', '/zai-suntzu (Risk audit)', '/zai-atoz ($0.00 Storyboard)'],
      gateLabel: '👤 Human Gate — Key A',
      outcome: '1 Long 4K video + Thumbnail + 3 Shorts 4K ready to publish.',
    },
    {
      id: 'compare-verified',
      title: 'Compare 2 SaaS Brands with Transparent Verification Dates',
      stages: ['/zai-deals (Policy check)', '/zai-suntzu (Fact cross-check)', '/zai-mkt (Comparison matrix)'],
      gateLabel: '👤 Human Gate — Key A',
      outcome: 'Timestamped comparison article & video backed by verified brand pricing dates.',
    },
    {
      id: 'geo-no-shopify',
      title: 'SEO & AI Citation Coverage Without Shopify',
      stages: ['/zai-deals (Direct-brand links)', '/zai-mkt (Dual-Read GEO + /md)', '$0.00 tracking check'],
      gateLabel: '👤 Human Gate — Key A',
      outcome: 'Review / Compare / Best / Deals cluster readable by both humans and AI search engines.',
    },
    {
      id: 'zero-spend-polish',
      title: 'Polish an Exported Clip at $0.00',
      stages: ['Reuse exported video', 'Edit title / CTA / 1.08x speed', 'Broadcast -1.6 dBTP loudness check'],
      gateLabel: '👤 Human Gate — Key A',
      outcome: 'Fresh optimized cut with zero additional fal.ai API calls.',
    },
  ],
  goldenStopRuleLabel: 'Golden Stop Rule',
  goldenStopRuleBody:
    'Stop the chain immediately whenever real pricing or commission evidence from the brand page is missing — never fill gaps with guessed numbers.',
  includedTitle: '5. What You Invoke vs. What Runs Automatically & AI Surface Compatibility',
  includedSubtitle:
    'You only interact with 4 automatic gears (P · D · S · R) or 5 Web Studio tabs; all 51 Dual MCP tools, policy ledgers, and compliance gates execute automatically underneath.',
  includedColUser: 'What you type or click',
  includedColSystem: 'What Sophia handles automatically',
  includedRows: [
    {
      userAction: 'Only 4 automatic gears /zai-* (or 5 Web Studio tabs)',
      systemAutomated: '51 Dual MCP tools & 31 CLI commands coordinate automatically under the hood.',
    },
    {
      userAction: 'Select a Direct-Brand SaaS program',
      systemAutomated: '347-deal policy ledger verifies commission terms and cookie drift automatically.',
    },
    {
      userAction: 'Press [A] / Option+A or Approve on Web',
      systemAutomated: 'Pre-Spend protection, content safety, and broadcast loudness gates enforce quality automatically.',
    },
  ],
  runtimeTitle: 'AI Surface Compatibility Matrix',
  runtimeColSurface: 'Surface',
  runtimeColSetup: 'Setup',
  runtimeColInvoke: 'Invocation',
  runtimeColHud: 'Split tmux Radar & Key [A]',
  runtimeRows: [
    {
      surface: 'Web Studio (/video-studio)',
      setup: 'Zero install · All plans',
      invocation: 'Point-and-click 5-Tab Studio',
      warRoomHud: 'Visual approval queue at /dashboard/approvals',
    },
    {
      surface: 'Claude Code War-Room',
      setup: 'Default on MASTER plan',
      invocation: 'Natural /zai-* commands',
      warRoomHud: 'Full split tmux + 10Hz Radar + single-key [A]',
    },
    {
      surface: 'Cursor',
      setup: 'Slash command or MCP config',
      invocation: '/zai-* or MCP tool calls',
      warRoomHud: 'No split tmux Radar pane',
    },
    {
      surface: 'Codex',
      setup: 'Remote HTTP MCP config',
      invocation: '$zai-* via MCP',
      warRoomHud: 'No split tmux Radar pane',
    },
  ],
};

export function getGuideOutcomeHubCopy(locale: GuideOutcomeLocale): GuideOutcomeHubCopy {
  return locale === 'vi' ? HUB_COPY_VI : HUB_COPY_EN;
}
