/**
 * AffiliateCockpitCopy — Bilingual copy and currency formatter for AffiliateCockpitView
 * Layer: land/affiliates/dashboard/components
 */

export function formatCockpitCurrency(cents: number, currency = 'USD'): string {
  const normalized = (currency || 'USD').toUpperCase();
  const amount = (cents / 100).toFixed(2);
  if (normalized === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);
  }
  return `${amount} ${normalized}`;
}

export interface AffiliateCockpitCopy {
  title: string;
  subtitle: string;
  gross: string;
  holdback: string;
  netPayable: string;
  refundRate: string;
  riskWarning: string;
  winners: string;
  pruned: string;
  killSwitch: string;
  killSwitchActiveText: string;
  killSwitchNormalText: string;
  topHooksTitle: string;
  hookCol: string;
  cadenceCol: string;
  actionCol: string;
  updating: string;
  emptyLedgerText: string;
  emptyHooksText: string;
  currencyGroupTitle: string;
}

const COCKPIT_COPY_BY_LOCALE: Record<'en' | 'vi', AffiliateCockpitCopy> = {
  vi: {
    title: 'Bảng Đối Soát Doanh Thu $ Affiliate Trực Tiếp (Không Payout Qua Sophia)',
    subtitle:
      'Chỉ đối soát Click, SubID & hoa hồng $ từ hãng SaaS — 0% phí nền tảng, không giữ tiền, bạn tự rút 100% trực tiếp tại cổng đối tác của hãng SaaS',
    gross: 'Tổng $ Hoa Hồng Ghi Nhận (Gross)',
    holdback: 'Đang Chờ Hãng SaaS Duyệt ($ Pending)',
    netPayable: 'Đã Khớp — Tự Rút Trực Tiếp Tại Hãng ($)',
    refundRate: 'Tỷ Lệ Hoàn Tiền',
    riskWarning: 'Cảnh báo: Tỷ lệ hoàn đơn vượt ngưỡng 15%',
    winners: 'Hook Đột Phá (Scale 4x)',
    pruned: 'Hook Cắt Tỉa (0x)',
    killSwitch: 'Khóa Dừng Khẩn Cấp (Kill Switch)',
    killSwitchActiveText: 'ĐANG KÍCH HOẠT (ĐÃ DỪNG SẢN XUẤT)',
    killSwitchNormalText: 'BÌNH THƯỜNG (TỰ ĐỘNG CHẠY)',
    topHooksTitle: 'Xếp Hạng Video Hook Theo Hiệu Suất (EPC)',
    hookCol: 'Tên Hook',
    cadenceCol: 'Tần Suất / Ngày',
    actionCol: 'Trạng Thái',
    updating: 'Đang cập nhật...',
    emptyLedgerText: 'Chưa có dữ liệu hoa hồng Domain B được ghi nhận cho Workspace này.',
    emptyHooksText: 'Chưa có dữ liệu chiến dịch hoặc video hook được ghi nhận.',
    currencyGroupTitle: 'Sổ cái theo đơn vị tiền tệ / tài sản (Chưa quy đổi FX)',
  },
  en: {
    title: 'Direct SaaS Affiliate $ Reconciliation Cockpit (Zero Sophia Payout)',
    subtitle:
      'Reconciles clicks, SubIDs & direct SaaS $ commissions — 0% fee, non-custodial, self-withdraw 100% directly on each SaaS vendor portal',
    gross: 'Total Recorded Commission ($ Gross)',
    holdback: 'Pending SaaS Vendor Clearance ($)',
    netPayable: 'Reconciled — Self-Withdraw on SaaS ($)',
    refundRate: 'Refund Rate',
    riskWarning: 'Alert: Refund rate exceeds 15% threshold',
    winners: 'Scaling Winners (4x/day)',
    pruned: 'Pruned Hooks (0/day)',
    killSwitch: 'Emergency Kill Switch',
    killSwitchActiveText: 'ACTIVE (ALL PRODUCTION PAUSED)',
    killSwitchNormalText: 'NORMAL (RUNNING AUTONOMOUSLY)',
    topHooksTitle: 'Video Hook Ranking by EPC',
    hookCol: 'Hook Name',
    cadenceCol: 'Daily Pace',
    actionCol: 'Status',
    updating: 'Updating...',
    emptyLedgerText: 'No Domain B commission records recorded for this workspace yet.',
    emptyHooksText: 'No campaign or video hook performance data recorded yet.',
    currencyGroupTitle: 'Ledger Breakdown by Currency / Asset (Unconverted)',
  },
};

export function getAffiliateCockpitCopy(locale: 'en' | 'vi'): AffiliateCockpitCopy {
  return COCKPIT_COPY_BY_LOCALE[locale];
}
