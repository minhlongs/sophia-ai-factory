/**
 * Scoped bilingual (vi/en) copy for Tab 3: 9:16 Shorts Clipper & 3-in-1 Multi-Hook Matrix.
 * Keeps messages/*.json untouched per Tree 10D disjoint boundary.
 *
 * @module components/video-studio/shorts-clipper/shorts-clipper-copy
 */

export interface ShortsClipperCopy {
  headerEyebrow: string;
  headerTitle: string;
  headerSubtitle: string;
  clipper: {
    badge: string;
    title: string;
    subtitle: string;
    layoutBadge: string;
    sourceLabel: string;
    sourcePlaceholder: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    transcriptHint: string;
    submitIdle: string;
    submitLoading: string;
    submitSuccess: (jobId: string) => string;
    refreshJobs: string;
    loadingJobs: string;
    jobsHeading: string;
    noJobs: string;
    inspectClips: string;
    clipsHeading: string;
    noClipsYet: string;
    scoreLabel: string;
    approveIdle: string;
    approveLoading: string;
    approveSuccess: (count: number) => string;
    sourceRequiredError: string;
  };
  matrix: {
    badge: string;
    title: string;
    subtitle: string;
    productLabel: string;
    painLabel: string;
    proofLabel: string;
    replacedToolLabel: string;
    couponLabel: string;
    subIdLabel: string;
    layoutLabel: string;
    layoutSplit: string;
    layoutPip: string;
    economicsTitle: string;
    naiveLabel: string;
    sharedLabel: string;
    savedLabel: string;
    sharedBodyBadge: string;
    copyScript: string;
    copiedScript: string;
    copySubId: string;
    copiedSubId: string;
    deadHookRuleBadge: string;
    waterfallLauncherTitle: string;
    waterfallLauncherSubtitle: string;
    productUrlLabel: string;
    productUrlPlaceholder: string;
    affiliateCodeLabel: string;
    affiliateCodePlaceholder: string;
    launchIdle: string;
    launchLoading: string;
    launchSuccess: (count: number) => string;
    productUrlRequiredError: string;
    affiliateCodeRequiredError: string;
    launchFailedFallback: string;
    defaults: {
      productName: string;
      painPoint: string;
      proofMetric: string;
      replacedTool: string;
      vanityCoupon: string;
      baseSubId: string;
    };
  };
}

export const SHORTS_CLIPPER_COPY: Record<'vi' | 'en', ShortsClipperCopy> = {
  vi: {
    headerEyebrow: '1-Key FAL · Xia-3 9:16 Performance Engine',
    headerTitle: 'Cắt Short 9:16 Tự Động & Ma Trận 3-Hook',
    headerSubtitle:
      'Tách clip 16:9 thành Short dọc 9:16 bằng 1-Key FAL_KEY và lập kế hoạch 3 biến thể hook dùng chung 1 thân B-Roll 16s để giảm chi phí render BYOK.',
    clipper: {
      badge: '16:9 → 9:16 Auto-Clipper · 1-Key FAL_KEY',
      title: 'Cắt Short 9:16 Từ Video Demo Dài',
      subtitle:
        'Dán link HTTPS MP4 công khai hoặc Workspace Video ID. Hệ thống tự tách cảnh, chấm điểm highlight và đẩy job vào hàng đợi Inngest.',
      layoutBadge: 'Split-Screen 60/40 · Anti-Jitter Hysteresis 8%',
      sourceLabel: 'Link HTTPS MP4 (16:9) hoặc Workspace Video ID',
      sourcePlaceholder: 'https://cdn.example.com/demo-16x9.mp4 hoặc vid_abc123',
      transcriptLabel: 'Transcript tùy chọn (tiết kiệm phí STT khi đã có sẵn)',
      transcriptPlaceholder: '[00:00] Mở đầu vấn đề...\n[00:15] Demo thao tác thật trên màn hình...',
      transcriptHint:
        'Để trống để hệ thống tự phiên âm qua 1-Key FAL_KEY (fal-ai/wizper).',
      submitIdle: 'Phân Tích & Tìm Highlight 9:16',
      submitLoading: 'Đang gửi lệnh phân tích...',
      submitSuccess: (jobId) => `Đã tạo job phân tích ${jobId}. Nhấn làm mới để xem danh sách clip.`,
      refreshJobs: 'Làm mới danh sách job',
      loadingJobs: 'Đang tải...',
      jobsHeading: 'Job cắt clip gần đây',
      noJobs: 'Chưa có job cắt clip nào trong workspace.',
      inspectClips: 'Xem clip',
      clipsHeading: 'Clip đề xuất từ job',
      noClipsYet: 'Job đang xử lý hoặc chưa có clip đề xuất.',
      scoreLabel: 'Điểm',
      approveIdle: 'Duyệt & Xuất MP4 9:16',
      approveLoading: 'Đang đưa vào hàng đợi xuất...',
      approveSuccess: (count) => `Đã duyệt ${count} clip vào hàng đợi render 9:16 MP4.`,
      sourceRequiredError: 'Vui lòng nhập link HTTPS MP4 công khai hoặc Workspace Video ID.',
    },
    matrix: {
      badge: 'Xia-3 · 3-in-1 Multi-Hook Batch Matrix',
      title: 'Ma Trận 3-Hook Dùng Chung 1 Thân B-Roll',
      subtitle:
        'Render 1 thân Product Proof B-Roll 16s duy nhất và ghép 3 góc mở đầu 0.0s–2.8s với SubID riêng để test A/B.',
      productLabel: 'Tên sản phẩm',
      painLabel: 'Nỗi đau cốt lõi của người mua',
      proofLabel: 'Số đo / kết quả đã xác thực',
      replacedToolLabel: 'Công cụ / cách cũ bị thay thế',
      couponLabel: 'Mã giảm giá (Vanity Coupon)',
      subIdLabel: 'Base SubID theo dõi affiliate',
      layoutLabel: 'Bố cục khung 9:16',
      layoutSplit: 'Split-Screen 60/40',
      layoutPip: 'PiP góc dưới phải',
      economicsTitle: 'Chi phí render BYOK FAL_KEY ước tính (không phải doanh thu)',
      naiveLabel: '3 video render tách rời',
      sharedLabel: 'Ma trận 3-Hook dùng chung thân',
      savedLabel: 'Tiết kiệm BYOK',
      sharedBodyBadge: 'Thân B-Roll dùng chung · 2.8s–18.8s (16s)',
      copyScript: 'Chép kịch bản',
      copiedScript: 'Đã chép kịch bản',
      copySubId: 'Chép SubID',
      copiedSubId: 'Đã chép SubID',
      deadHookRuleBadge: 'Quy tắc hạ hook chết: >= 30 click / 0 chuyển đổi',
      waterfallLauncherTitle: 'Khởi Chạy 1-Click: Phễu 1 Video Dài (16:9) + 3 Short (9:16)',
      waterfallLauncherSubtitle:
        'Đẩy thẳng cả 4 video thật vào hàng đợi duyệt & render MP4 với SubID tách riêng cho từng hook.',
      productUrlLabel: 'Link sản phẩm (https://...)',
      productUrlPlaceholder: 'https://linear.app',
      affiliateCodeLabel: 'Mã đối tác Affiliate (Ref Code)',
      affiliateCodePlaceholder: 'SOPHIA20',
      launchIdle: '🚀 Tạo & Đưa Vào Hàng Đợi Render: 1 Video Dài (16:9) + 3 Short (9:16)',
      launchLoading: 'Đang đưa 4 video vào hàng đợi render...',
      launchSuccess: (count) =>
        `Đã đưa ${count} video (1 Dài 16:9 + 3 Short 9:16) vào hàng đợi duyệt & render MP4!`,
      productUrlRequiredError: 'Vui lòng nhập link sản phẩm hợp lệ bắt đầu bằng https:// hoặc http://.',
      affiliateCodeRequiredError: 'Vui lòng nhập mã đối tác Affiliate trước khi khởi chạy 4 video.',
      launchFailedFallback: 'Không thể khởi chạy gói 1 Dài + 3 Ngắn. Vui lòng thử lại.',
      defaults: {
        productName: 'Sophia AI Studio',
        painPoint: 'mất 3 giờ/ngày tự cắt video demo thủ công',
        proofMetric: 'xuất 3 bản Short 9:16 trong 4 phút',
        replacedTool: 'cắt tay trên timeline rời rạc',
        vanityCoupon: 'SOPHIA20',
        baseSubId: 'camp_q4_demo',
      },
    },
  },
  en: {
    headerEyebrow: '1-Key FAL · Xia-3 9:16 Performance Engine',
    headerTitle: '9:16 Shorts Auto-Clipper & 3-Hook Batch Matrix',
    headerSubtitle:
      'Turn 16:9 product demos into 9:16 vertical Shorts with 1-Key FAL_KEY and plan 3 opening hooks sharing 1 16s proof body to cut BYOK render cost.',
    clipper: {
      badge: '16:9 → 9:16 Auto-Clipper · 1-Key FAL_KEY',
      title: '16:9 → 9:16 Viral Shorts Auto-Clipper',
      subtitle:
        'Paste a public HTTPS 16:9 MP4 URL or Workspace Video ID. Sophia detects scenes, scores highlights, and queues rendering via Inngest.',
      layoutBadge: 'Split-Screen 60/40 · Anti-Jitter Hysteresis 8%',
      sourceLabel: 'Public HTTPS 16:9 MP4 URL or Workspace Video ID',
      sourcePlaceholder: 'https://cdn.example.com/demo-16x9.mp4 or vid_abc123',
      transcriptLabel: 'Optional Paste Transcript (saves STT cost if you already have it)',
      transcriptPlaceholder: '[00:00] Core bottleneck...\n[00:15] Live product screen proof...',
      transcriptHint:
        'Leave blank to auto-transcribe via 1-Key FAL_KEY (fal-ai/wizper).',
      submitIdle: 'Analyze & Extract 9:16 Highlights',
      submitLoading: 'Queueing analysis job...',
      submitSuccess: (jobId) => `Created analysis job ${jobId}. Refresh to inspect detected clips.`,
      refreshJobs: 'Refresh jobs',
      loadingJobs: 'Loading...',
      jobsHeading: 'Recent repurpose jobs',
      noJobs: 'No repurpose jobs in this workspace yet.',
      inspectClips: 'Inspect clips',
      clipsHeading: 'Detected clips for job',
      noClipsYet: 'Job is still analyzing or has no clips yet.',
      scoreLabel: 'Score',
      approveIdle: 'Approve & Render 9:16 MP4',
      approveLoading: 'Queueing 9:16 render...',
      approveSuccess: (count) => `Queued ${count} clip(s) for 9:16 MP4 rendering.`,
      sourceRequiredError: 'Enter a public HTTPS MP4 URL or a Workspace Video ID.',
    },
    matrix: {
      badge: 'Xia-3 · 3-in-1 Multi-Hook Batch Matrix',
      title: 'Multi-Hook 3-in-1 Batch Matrix Planner',
      subtitle:
        'Render 1 shared 16s Product Proof B-Roll body once and pair it with 3 distinct 0.0s–2.8s hooks with unique SubIDs.',
      productLabel: 'Product Name',
      painLabel: 'Core Buyer Pain',
      proofLabel: 'Verified Proof Metric',
      replacedToolLabel: 'Replaced Tool / Old Workflow',
      couponLabel: 'Vanity Coupon',
      subIdLabel: 'Base Affiliate SubID',
      layoutLabel: '9:16 Frame Layout',
      layoutSplit: 'Split-Screen 60/40',
      layoutPip: 'PiP Bottom-Right',
      economicsTitle: 'Estimated BYOK FAL_KEY render cost (not revenue)',
      naiveLabel: '3 separate full renders',
      sharedLabel: 'Shared-body 3-hook matrix',
      savedLabel: 'BYOK savings',
      sharedBodyBadge: 'Shared Proof B-Roll Body · 2.8s–18.8s (16s)',
      copyScript: 'Copy Script',
      copiedScript: 'Script Copied',
      copySubId: 'Copy SubID',
      copiedSubId: 'SubID Copied',
      deadHookRuleBadge: 'Dead-hook auto-demotion: >= 30 clicks / 0 conversions',
      waterfallLauncherTitle: '1-Click Render Launcher: 1 Long (16:9) + 3 Shorts (9:16)',
      waterfallLauncherSubtitle:
        'Queue all 4 real MP4 campaigns directly for approval & rendering with distinct hook SubIDs.',
      productUrlLabel: 'Product URL (https://...)',
      productUrlPlaceholder: 'https://linear.app',
      affiliateCodeLabel: 'Affiliate Partner Code',
      affiliateCodePlaceholder: 'SOPHIA20',
      launchIdle: '🚀 Queue 1-Click Render: 1 Long Video (16:9) + 3 Shorts (9:16)',
      launchLoading: 'Queueing 4 waterfall videos...',
      launchSuccess: (count) =>
        `Queued ${count} videos (1 Long 16:9 + 3 Shorts 9:16) for approval & MP4 rendering!`,
      productUrlRequiredError: 'Enter a valid product URL starting with https:// or http://.',
      affiliateCodeRequiredError: 'Enter your Affiliate Partner Code before launching the 4-video pack.',
      launchFailedFallback: 'Failed to launch 1-Long + 3-Short waterfall pack. Please try again.',
      defaults: {
        productName: 'Sophia AI Studio',
        painPoint: 'spending 3 hours a day manually cutting demo clips',
        proofMetric: '3 testable 9:16 Shorts ready in 4 minutes',
        replacedTool: 'manual single-hook timeline edits',
        vanityCoupon: 'SOPHIA20',
        baseSubId: 'camp_q4_demo',
      },
    },
  },
};
