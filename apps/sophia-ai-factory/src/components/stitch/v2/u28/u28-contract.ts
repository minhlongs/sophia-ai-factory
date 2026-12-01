export type U28Locale = 'vi' | 'en';

export interface U28ChannelSummary {
  channel: string;
  revenueFormatted: string;
  costFormatted: string;
  roiFormatted: string;
  unitCount: number;
  revenueSharePercent: number;
}

export interface U28Metrics {
  totalRevenueCents: number;
  totalCostCents: number;
  netProfitCents: number;
  roi: number;
  unitCount: number;
  totalRevenueFormatted: string;
  totalCostFormatted: string;
  netProfitFormatted: string;
  avgRevenueFormatted: string;
  avgCostFormatted: string;
  roiFormatted: string;
  unitCountFormatted: string;
  revenueProgressPercent: number;
  costRatioPercent: number;
  tier: string;
  baseCostMCU: number;
  adjustedCostMCU: number;
  multiplier: number;
  topChannelCount: number;
  attributionCount: number;
  hasFinancialData: boolean;
}

export interface U28Content {
  locale: U28Locale;
  eyebrow: string;
  breadcrumbParent: string;
  breadcrumbCurrent: string;
  truthBadgeLabel: string;
  truthBadgeDetail: string;
  billingCtaLabel: string;
  setupCtaLabel: string;
  kpiRevenueLabel: string;
  kpiRevenueSub: string;
  kpiCostLabel: string;
  kpiCostSub: string;
  kpiRoiLabel: string;
  kpiRoiSub: string;
  kpiPricingLabel: string;
  kpiPricingSub: string;
  netResultLabel: string;
  avgPerUnitLabel: string;
  unitsLabel: string;
  tierLabel: string;
  baseMcuLabel: string;
  adjustedMcuLabel: string;
  multiplierLabel: string;
  overviewSectionTitle: string;
  overviewSectionDescription: string;
  ledgerSectionTitle: string;
  ledgerSectionDescription: string;
  topChannelsTitle: string;
  topChannelsEmpty: string;
  channelRevenueLabel: string;
  channelCostLabel: string;
  truthPanelTitle: string;
  truthLedgerTitle: string;
  truthLedgerDescription: string;
  truthLedgerTag: string;
  truthByokTitle: string;
  truthByokDescription: string;
  truthByokTag: string;
  paymentRailsTitle: string;
  paymentRailsNote: string;
  nowPaymentsTitle: string;
  nowPaymentsDescription: string;
  payOsTitle: string;
  payOsDescription: string;
  manageBillingLink: string;
  auditStripTitle: string;
  auditStripTag: string;
  auditRowLedger: string;
  auditRowPricing: string;
  auditRowChannels: string;
  statusActiveLabel: string;
  statusProtectedLabel: string;
  statusReadOnlyLabel: string;
  directChannelLabel: string;
}

const U28_VI_CONTENT: U28Content = {
  locale: 'vi',
  eyebrow: 'QUẢN LÝ THU NHẬP & CHI PHÍ',
  breadcrumbParent: 'Bảng điều khiển',
  breadcrumbCurrent: 'Thu nhập & Chi phí',
  truthBadgeLabel: 'Dữ liệu thực từ sổ cái',
  truthBadgeDetail: 'Chỉ hiển thị số liệu ghi nhận thực tế — không tạo doanh thu giả lập.',
  billingCtaLabel: 'Quản lý gói dịch vụ',
  setupCtaLabel: 'Thiết lập khóa AI',
  kpiRevenueLabel: 'Tổng doanh thu',
  kpiRevenueSub: 'Ghi nhận thực tế trên không gian làm việc',
  kpiCostLabel: 'Tổng chi phí',
  kpiCostSub: 'Chi phí sản xuất nội dung đã ghi nhận',
  kpiRoiLabel: 'Tỷ suất sinh lời (ROI)',
  kpiRoiSub: 'Hiệu quả thực tế sau khi trừ chi phí',
  kpiPricingLabel: 'Gói & Định mức tín dụng',
  kpiPricingSub: 'Áp dụng theo hạng thành viên hiện tại',
  netResultLabel: 'Chênh lệch ròng',
  avgPerUnitLabel: 'Trung bình / đơn vị',
  unitsLabel: 'đơn vị',
  tierLabel: 'Gói hiện tại',
  baseMcuLabel: 'Định mức gốc',
  adjustedMcuLabel: 'Định mức áp dụng',
  multiplierLabel: 'Hệ số quy đổi',
  overviewSectionTitle: 'Tổng quan chỉ số tài chính',
  overviewSectionDescription:
    'Theo dõi doanh thu, chi phí đơn vị và bảng giá động theo dữ liệu thực tế.',
  ledgerSectionTitle: 'Chi tiết theo kênh & Phân bổ doanh thu',
  ledgerSectionDescription:
    'Báo cáo hiệu quả từng kênh phân phối và mạng lưới tiếp thị liên kết.',
  topChannelsTitle: 'Kênh hiệu quả nổi bật',
  topChannelsEmpty:
    'Chưa có giao dịch theo kênh nào được ghi nhận. Khi nội dung phát sinh doanh thu, danh sách sẽ hiển thị tại đây.',
  channelRevenueLabel: 'Doanh thu',
  channelCostLabel: 'Chi phí',
  truthPanelTitle: 'Minh bạch số liệu & Bảo vệ khóa',
  truthLedgerTitle: 'Sổ cái đối soát thực tế',
  truthLedgerDescription: 'Mọi con số đều đồng bộ trực tiếp từ dữ liệu không gian làm việc.',
  truthLedgerTag: 'Xác thực',
  truthByokTitle: 'Khóa AI do bạn làm chủ',
  truthByokDescription: 'Khóa kết nối cá nhân được mã hóa và chỉ tính đúng mức sử dụng thực.',
  truthByokTag: 'Được bảo vệ',
  paymentRailsTitle: 'Kênh thanh toán hỗ trợ',
  paymentRailsNote: 'Chế độ xem thông tin — không tự động trừ tiền hay chi trả tại trang này.',
  nowPaymentsTitle: 'NOWPayments',
  nowPaymentsDescription: 'Thanh toán quốc tế qua tiền mã hóa trong trang Gói dịch vụ',
  payOsTitle: 'PayOS Việt Nam',
  payOsDescription: 'Chuyển khoản mã QR ngân hàng nội địa trong trang Gói dịch vụ',
  manageBillingLink: 'Mở trang Gói dịch vụ',
  auditStripTitle: 'Tóm tắt đối soát hiện tại',
  auditStripTag: 'Chỉ đọc · Không giả lập',
  auditRowLedger: 'Trạng thái sổ cái: chỉ hiển thị giao dịch thực đã lưu trong hệ thống.',
  auditRowPricing: 'Định mức chi phí: tính tự động theo gói thành viên và số lượng sản xuất.',
  auditRowChannels: 'Phân bổ kênh: tổng hợp từ các kênh nội dung và liên kết đang hoạt động.',
  statusActiveLabel: 'Đang hoạt động',
  statusProtectedLabel: 'An toàn',
  statusReadOnlyLabel: 'Chỉ xem',
  directChannelLabel: 'Trực tiếp',
};

const U28_EN_CONTENT: U28Content = {
  locale: 'en',
  eyebrow: 'REVENUE & COST INTELLIGENCE',
  breadcrumbParent: 'Dashboard',
  breadcrumbCurrent: 'Monetization',
  truthBadgeLabel: 'Verified Live Ledger',
  truthBadgeDetail: 'Displays recorded workspace figures only — zero synthetic revenue.',
  billingCtaLabel: 'Manage Plan & Billing',
  setupCtaLabel: 'Configure AI Keys',
  kpiRevenueLabel: 'Total Revenue',
  kpiRevenueSub: 'Recorded across this workspace',
  kpiCostLabel: 'Total Cost',
  kpiCostSub: 'Recorded content production cost',
  kpiRoiLabel: 'Return on Investment',
  kpiRoiSub: 'Actual performance after costs',
  kpiPricingLabel: 'Plan & Dynamic Pricing',
  kpiPricingSub: 'Calculated from your active tier',
  netResultLabel: 'Net Result',
  avgPerUnitLabel: 'Avg / unit',
  unitsLabel: 'units',
  tierLabel: 'Current Tier',
  baseMcuLabel: 'Base MCU',
  adjustedMcuLabel: 'Adjusted MCU',
  multiplierLabel: 'Multiplier',
  overviewSectionTitle: 'Financial Summary Cards',
  overviewSectionDescription:
    'Live workspace revenue, unit economics, and dynamic credit pricing.',
  ledgerSectionTitle: 'Channel Breakdown & Revenue Attribution',
  ledgerSectionDescription:
    'Recorded performance across distribution channels and affiliate networks.',
  topChannelsTitle: 'Top Performing Channels',
  topChannelsEmpty:
    'No channel revenue recorded yet. Channels will appear here as soon as tracked conversions arrive.',
  channelRevenueLabel: 'Revenue',
  channelCostLabel: 'Cost',
  truthPanelTitle: 'Financial Truth & Key Safety',
  truthLedgerTitle: 'Live Workspace Ledger',
  truthLedgerDescription: 'All figures come directly from recorded workspace entries.',
  truthLedgerTag: 'Verified',
  truthByokTitle: 'Customer-Owned AI Keys',
  truthByokDescription: 'Your personal API keys stay encrypted and track real usage only.',
  truthByokTag: 'Protected',
  paymentRailsTitle: 'Supported Payment Rails',
  paymentRailsNote: 'Read-only status — no charges or payouts are triggered from this page.',
  nowPaymentsTitle: 'NOWPayments',
  nowPaymentsDescription: 'Crypto checkout available in Billing',
  payOsTitle: 'PayOS Vietnam QR',
  payOsDescription: 'Domestic bank QR transfer available in Billing',
  manageBillingLink: 'Open Billing Portal',
  auditStripTitle: 'Current Reconciliation Summary',
  auditStripTag: 'Read-only · Zero Synthetic',
  auditRowLedger: 'Ledger policy: displays verified workspace entries only.',
  auditRowPricing: 'Dynamic pricing: derived from active tier and recorded unit volume.',
  auditRowChannels: 'Attribution scope: aggregates tracked channels and affiliate networks.',
  statusActiveLabel: 'Active',
  statusProtectedLabel: 'Protected',
  statusReadOnlyLabel: 'Read-only',
  directChannelLabel: 'Direct',
};

export function buildU28Content(locale: U28Locale): U28Content {
  return locale === 'vi' ? U28_VI_CONTENT : U28_EN_CONTENT;
}
