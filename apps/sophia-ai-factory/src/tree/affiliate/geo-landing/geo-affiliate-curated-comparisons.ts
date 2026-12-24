/**
 * Curated Sophia Comparison Entries (preserved for backward compatibility).
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-curated-comparisons
 */

export interface CuratedComparisonEntry {
  readonly h1Vi: string;
  readonly h1En: string;
  readonly tldrVi: readonly string[];
  readonly tldrEn: readonly string[];
  readonly faqQVi: string;
  readonly faqAVi: string;
  readonly faqQEn: string;
  readonly faqAEn: string;
  readonly evidenceDigestSha256: string;
}

export const CURATED_COMPARISONS: Readonly<Record<string, CuratedComparisonEntry>> = {
  'sophia-vs-heygen-saas': {
    h1Vi: 'Sophia AI Factory vs HeyGen SaaS: Chọn Nhà Máy BYOK Hay Trả Phí Credit?',
    h1En: 'Sophia AI Factory vs HeyGen SaaS: Wholesale BYOK Factory or Per-Minute Credits?',
    tldrVi: [
      'Mô hình chi phí: HeyGen thu phí gói tháng giới hạn phút/credit và hết tháng mất credit; Sophia dùng BYOK — trả đúng giá gốc API, 0đ phí biên nền tảng.',
      'Tự động hóa doanh thu: HeyGen chỉ dựng video đơn lẻ; Sophia tích hợp 39 động cơ từ kịch bản, kiểm duyệt luật 4 chiều, xuất 30fps trình duyệt đến sổ cái hoa hồng 70/20/10.',
      'Điều hành cho CEO: Ra lệnh trực tiếp qua Telegram (@Sophia_Bbot) và phân quyền VA Fail-Closed khóa cứng link affiliate.',
    ],
    tldrEn: [
      'Pricing Model: HeyGen charges recurring monthly plans tied to expiring minute/credit caps; Sophia uses BYOK wholesale provider rates with $0 platform AI markup.',
      'End-to-End Revenue Loop: HeyGen renders standalone clips; Sophia runs 39 engines covering 4-axis policy preflight, Zero-GPU 30fps browser rendering, and a 70/20/10 integer-cent ledger.',
      'Executive Control: Non-technical CEOs run campaigns from Telegram (@Sophia_Bbot) with Fail-Closed VA RBAC protecting affiliate links.',
    ],
    faqQVi: 'Sophia AI Factory khác gì HeyGen SaaS cho team affiliate?',
    faqAVi:
      'Sophia kết nối trực tiếp khóa AI giá gốc (BYOK), xuất video 30fps ngay trên trình duyệt không tốn GPU server và tích hợp sẵn 39 động cơ bảo vệ doanh thu cùng sổ cái chia hoa hồng 70/20/10.',
    faqQEn: 'How does Sophia AI Factory differ from HeyGen SaaS for affiliate teams?',
    faqAEn:
      'Sophia uses BYOK wholesale API keys, renders 30fps in-browser with $0 GPU COGS, and includes 34 revenue-guard engines plus an integer-cent 70/20/10 commission ledger.',
    evidenceDigestSha256: '11a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e01',
  },
  'sophia-vs-invideo': {
    h1Vi: 'Sophia AI Factory vs InVideo: Công Cụ Dựng Clip Hay Nhà Máy Doanh Thu Tự Động?',
    h1En: 'Sophia AI Factory vs InVideo: Single-Clip Prompt Editor or Automated Revenue Factory?',
    tldrVi: [
      'Mục đích cốt lõi: InVideo tập trung dựng từng clip rời; Sophia là nhà máy video không lộ mặt nối thẳng đến doanh thu affiliate.',
      'Chi phí & Quyền sở hữu: InVideo khóa hạn mức credit theo gói; Sophia dùng khóa AI của riêng bạn (BYOK), 100% quyền sở hữu tài khoản và dữ liệu.',
      'Bảo vệ doanh thu: 39 động cơ kiểm duyệt chính sách 4 chiều, chấm điểm 3 giây mở đầu và điều hành gọn nhẹ qua Telegram (@Sophia_Bbot).',
    ],
    tldrEn: [
      'Core Purpose: InVideo is a prompt-to-video editor for individual clips; Sophia is an end-to-end affiliate video factory wired to actual revenue.',
      'Cost & Ownership: InVideo caps monthly quotas; Sophia runs on BYOK wholesale economics with 100% account and data ownership.',
      'Revenue Protection: 34 built-in engines enforce regional compliance, 3-second hook quality, and one-tap Telegram (@Sophia_Bbot) operations.',
    ],
    faqQVi: 'Tại sao chủ kênh affiliate chuyển từ InVideo sang Sophia AI Factory?',
    faqAVi:
      'Vì InVideo dừng ở file MP4 và không biết video nào tạo ra hoa hồng; Sophia tích hợp sẵn kiểm duyệt chính sách, phân quyền VA khóa link và sổ cái doanh thu thực.',
    faqQEn: 'Why do affiliate channel owners switch from InVideo to Sophia AI Factory?',
    faqAEn:
      'InVideo stops at the MP4 export without revenue attribution; Sophia adds 4-axis policy preflight, Fail-Closed VA RBAC, and an integer-cent affiliate ledger.',
    evidenceDigestSha256: '22b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f02',
  },
  'byok-vs-credit-subscriptions': {
    h1Vi: 'BYOK vs Gói Thuê Bao Credit: Vì Sao Các CEO Bỏ Mô Hình Trả Tiền Theo Phút Video?',
    h1En: 'BYOK vs Credit Subscriptions: Why CEOs Are Leaving Per-Minute AI Video Plans Behind',
    tldrVi: [
      'Xóa bỏ thuế credit: Gói credit SaaS thường độn giá gốc AI gấp 3–5 lần và xóa credit dư cuối tháng; BYOK trả đúng giá gốc cho OpenRouter, ElevenLabs, D-ID.',
      'Mở rộng không giới hạn: Kết hợp BYOK với 39 động cơ giới hạn ngân sách ngày theo thời gian thực để không bao giờ có hóa đơn bất ngờ.',
      'Không cần biết code: Setup Wizard 5 phút và điều khiển qua Telegram (@Sophia_Bbot) thiết kế riêng cho CEO không rành công nghệ.',
    ],
    tldrEn: [
      'Eliminates the Credit Tax: Credit SaaS plans mark up underlying AI costs 3x–5x and expire unused credits; BYOK pays wholesale rates directly.',
      'Predictable Scaling: Pairs BYOK economics with 39 engines including hard daily cent spend caps so volume scales with zero surprise bills.',
      'Zero Technical Barrier: 5-minute Setup Wizard and Telegram (@Sophia_Bbot) control built specifically for non-technical CEOs.',
    ],
    faqQVi: 'CEO không rành công nghệ có tự cài đặt BYOK được không?',
    faqAVi:
      'Hoàn toàn được — Setup Wizard hướng dẫn từng bước trong 5 phút, chỉ cần dán khóa OpenRouter hoặc ElevenLabs để chạy ngay.',
    faqQEn: 'Can a non-technical CEO set up BYOK without developers?',
    faqAEn:
      'Yes — Sophia provides a 5-minute guided Setup Wizard where you paste your OpenRouter or ElevenLabs key and start shipping immediately.',
    evidenceDigestSha256: '33c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f9003',
  },
};
