export type GeoBlockLocale = 'vi' | 'en';

export interface GeoBlockEntry {
  cidr: string;
  label?: string;
  addedAt?: string;
}

export interface GeoBlockPass {
  id: string;
  label: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface GeoBlockApiState {
  enabled: boolean;
  allowlist: GeoBlockEntry[];
  passes?: GeoBlockPass[];
  seedCount: number;
  blockAffiliateRedirects: boolean;
  currentIp: string | null;
  currentCountry: string | null;
  currentIpAllowed: boolean;
}

export interface GeoBlockCopy {
  title: string;
  subtitle: string;
  statusBannerTitle: string;
  detectedIpLabel: string;
  detectedCountryLabel: string;
  seedCountLabel: string;
  unknownValue: string;
  whitelistedBadge: string;
  notWhitelistedBadge: string;
  toggleTitle: string;
  toggleDescription: string;
  toggleOn: string;
  toggleOff: string;
  affiliateToggleTitle: string;
  affiliateToggleDescription: string;
  addCurrentIpButton: string;
  addCurrentIpAlreadyAdded: string;
  addFormTitle: string;
  cidrPlaceholder: string;
  labelPlaceholder: string;
  addButton: string;
  invalidCidrError: string;
  listTitle: string;
  emptyList: string;
  colCidr: string;
  colLabel: string;
  colAddedAt: string;
  colAction: string;
  removeButton: string;
  selfRemoveWarning: string;
  savingLabel: string;
  savedNotice: string;
  loadError: string;
  saveError: string;
  loadingState: string;
  passesTitle: string;
  passesSubtitle: string;
  passLabelPlaceholder: string;
  passExpiryLabel: string;
  passExpiry30: string;
  passExpiry90: string;
  passExpiry365: string;
  passExpiryNever: string;
  createPassButton: string;
  creatingPassLabel: string;
  passCreatedNotice: string;
  passGeneratedLabel: string;
  passCopyButton: string;
  passCopiedLabel: string;
  passEmptyList: string;
  passColLabel: string;
  passColStatus: string;
  passColExpires: string;
  passColAction: string;
  passStatusActive: string;
  passStatusRevoked: string;
  passStatusExpired: string;
  passNeverExpires: string;
  passRevokeButton: string;
  passRevokedNotice: string;
  passCreateError: string;
  passRevokeError: string;
}

export const GEO_BLOCK_COPY: Record<GeoBlockLocale, GeoBlockCopy> = {
  vi: {
    title: 'Chặn IP Việt Nam (Geo-Block) & Danh sách IP Ngoại lệ',
    subtitle:
      'Kiểm soát truy cập theo quốc gia Cloudflare (cf-ipcountry = VN) với danh sách IP/CIDR ngoại lệ và cơ chế chống tự khóa.',
    statusBannerTitle: 'Trạng thái kết nối hiện tại',
    detectedIpLabel: 'IP của bạn (cf-connecting-ip)',
    detectedCountryLabel: 'Quốc gia (cf-ipcountry)',
    seedCountLabel: 'IP hạt giống bất biến (ENV)',
    unknownValue: 'Không xác định (Local)',
    whitelistedBadge: 'Đã trong danh sách ngoại lệ',
    notWhitelistedBadge: 'Chưa có trong danh sách ngoại lệ',
    toggleTitle: 'Bật chặn truy cập từ Việt Nam (VN Geo-Block)',
    toggleDescription:
      'Khi bật từ Việt Nam, hệ thống tự động thêm IP hiện tại của bạn vào danh sách ngoại lệ để tránh tự khóa.',
    toggleOn: 'Đang bật',
    toggleOff: 'Đang tắt',
    affiliateToggleTitle: 'Chặn cả liên kết chuyển hướng Affiliate (/api/r/*)',
    affiliateToggleDescription:
      'Mặc định tắt để đảm bảo liên kết rút gọn /api/r/* luôn hoạt động bình thường cho mọi khách truy cập.',
    addCurrentIpButton: 'Thêm IP hiện tại của tôi',
    addCurrentIpAlreadyAdded: 'IP hiện tại đã có sẵn',
    addFormTitle: 'Thêm IP hoặc dải mạng CIDR vào danh sách ngoại lệ',
    cidrPlaceholder: 'Ví dụ: 14.161.22.10 hoặc 14.161.22.0/24 hoặc 2402:800::/32',
    labelPlaceholder: 'Nhãn ghi chú (tùy chọn, ví dụ: Văn phòng HCM)',
    addButton: 'Thêm vào danh sách',
    invalidCidrError: 'Địa chỉ IP hoặc dải CIDR không hợp lệ (hỗ trợ IPv4 và IPv6).',
    listTitle: 'Danh sách IP / CIDR được phép truy cập',
    emptyList: 'Chưa có IP hoặc dải CIDR nào trong danh sách ngoại lệ.',
    colCidr: 'IP / CIDR',
    colLabel: 'Ghi chú',
    colAddedAt: 'Thời điểm thêm',
    colAction: 'Thao tác',
    removeButton: 'Xóa',
    selfRemoveWarning:
      'Cảnh báo: Đây là IP hiện tại của bạn. Nếu xóa khi VN Geo-Block đang bật, hệ thống sẽ chặn thao tác tự khóa.',
    savingLabel: 'Đang lưu thay đổi...',
    savedNotice: 'Đã cập nhật cấu hình VN Geo-Block thành công.',
    loadError: 'Không thể tải cấu hình VN Geo-Block.',
    saveError: 'Không thể lưu cấu hình VN Geo-Block.',
    loadingState: 'Đang tải trạng thái Geo-Block...',
    passesTitle: 'Link Mở Khóa VN Có Thể Thu Hồi (Bypass Pass)',
    passesSubtitle:
      'Tạo liên kết ký số HMAC-SHA256 để cấp quyền truy cập tạm thời qua cookie HttpOnly mà không cần mở IP cố định.',
    passLabelPlaceholder: 'locnguyen - Mỹ Tho',
    passExpiryLabel: 'Thời hạn hiệu lực',
    passExpiry30: '30 ngày',
    passExpiry90: '90 ngày',
    passExpiry365: '365 ngày',
    passExpiryNever: 'Không giới hạn',
    createPassButton: 'Tạo Link Mở Khóa VN',
    creatingPassLabel: 'Đang tạo liên kết...',
    passCreatedNotice: 'Đã tạo liên kết mở khóa VN. Sao chép và gửi trực tiếp cho người nhận.',
    passGeneratedLabel: 'Liên kết mở khóa vừa tạo (chỉ hiển thị một lần)',
    passCopyButton: 'Copy Link',
    passCopiedLabel: 'Đã sao chép!',
    passEmptyList: 'Chưa có liên kết mở khóa VN nào được tạo.',
    passColLabel: 'Người nhận / Nhãn',
    passColStatus: 'Trạng thái',
    passColExpires: 'Hết hạn',
    passColAction: 'Thao tác',
    passStatusActive: 'Active',
    passStatusRevoked: 'Revoked',
    passStatusExpired: 'Expired',
    passNeverExpires: 'Không giới hạn',
    passRevokeButton: 'Thu hồi',
    passRevokedNotice: 'Đã thu hồi liên kết mở khóa VN.',
    passCreateError: 'Không thể tạo liên kết mở khóa VN.',
    passRevokeError: 'Không thể thu hồi liên kết mở khóa VN.',
  },
  en: {
    title: 'Vietnam IP Geo-Block & Admin IP/CIDR Allowlist',
    subtitle:
      'Restrict Cloudflare-verified Vietnam traffic (cf-ipcountry = VN) with deterministic IPv4/IPv6 CIDR allowlisting and anti-self-lockout protection.',
    statusBannerTitle: 'Current Connection Status',
    detectedIpLabel: 'Your IP (cf-connecting-ip)',
    detectedCountryLabel: 'Country (cf-ipcountry)',
    seedCountLabel: 'Immutable Seed IPs (ENV)',
    unknownValue: 'Unavailable (Local)',
    whitelistedBadge: 'Whitelisted',
    notWhitelistedBadge: 'Not Whitelisted',
    toggleTitle: 'Enable Vietnam Geo-Block',
    toggleDescription:
      'When enabling from a VN IP, your current IP is automatically added to the allowlist so you can never lock yourself out.',
    toggleOn: 'Enabled',
    toggleOff: 'Disabled',
    affiliateToggleTitle: 'Also block Affiliate Redirects (/api/r/*)',
    affiliateToggleDescription:
      'Disabled by default so /api/r/* short links continue serving affiliate clicks cleanly.',
    addCurrentIpButton: 'Add My Current IP',
    addCurrentIpAlreadyAdded: 'Current IP Already Added',
    addFormTitle: 'Add IP or CIDR Range to Allowlist',
    cidrPlaceholder: 'e.g. 14.161.22.10, 14.161.22.0/24, or 2402:800::/32',
    labelPlaceholder: 'Optional label (e.g. Founder Office)',
    addButton: 'Add to Allowlist',
    invalidCidrError: 'Invalid IPv4/IPv6 address or CIDR range.',
    listTitle: 'Whitelisted IPs & CIDR Ranges',
    emptyList: 'No IP or CIDR entries configured yet.',
    colCidr: 'IP / CIDR',
    colLabel: 'Label',
    colAddedAt: 'Added At',
    colAction: 'Action',
    removeButton: 'Remove',
    selfRemoveWarning:
      'Warning: This entry matches your current IP. Removing it while VN Geo-Block is enabled is blocked to prevent self-lockout.',
    savingLabel: 'Saving changes...',
    savedNotice: 'VN Geo-Block configuration updated.',
    loadError: 'Failed to load VN Geo-Block configuration.',
    saveError: 'Failed to save VN Geo-Block configuration.',
    loadingState: 'Loading Geo-Block status...',
    passesTitle: 'Revocable VN Geo-Bypass Links (Pass)',
    passesSubtitle:
      'Generate HMAC-SHA256 signed invite links that grant HttpOnly cookie bypass without requiring a static IP.',
    passLabelPlaceholder: 'locnguyen - My Tho',
    passExpiryLabel: 'Expiry',
    passExpiry30: '30 days',
    passExpiry90: '90 days',
    passExpiry365: '365 days',
    passExpiryNever: 'No expiry',
    createPassButton: 'Create Bypass Link',
    creatingPassLabel: 'Creating link...',
    passCreatedNotice: 'Bypass link created. Copy and share it directly with the recipient.',
    passGeneratedLabel: 'Newly generated bypass link (shown once)',
    passCopyButton: 'Copy Link',
    passCopiedLabel: 'Copied!',
    passEmptyList: 'No geo-bypass passes created yet.',
    passColLabel: 'Label / ID',
    passColStatus: 'Status',
    passColExpires: 'Expires',
    passColAction: 'Action',
    passStatusActive: 'Active',
    passStatusRevoked: 'Revoked',
    passStatusExpired: 'Expired',
    passNeverExpires: 'Never',
    passRevokeButton: 'Revoke',
    passRevokedNotice: 'Geo-bypass pass revoked.',
    passCreateError: 'Failed to create geo-bypass link.',
    passRevokeError: 'Failed to revoke geo-bypass pass.',
  },
};
