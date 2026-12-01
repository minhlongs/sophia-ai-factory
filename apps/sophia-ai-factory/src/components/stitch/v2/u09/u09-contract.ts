export type U09Locale = 'vi' | 'en';

export interface U09TelemetryStats {
  soundsCount: number;
  lineagesCount: number;
  completedLineagesCount: number;
  activeLocalesCount: number;
  supportedLocalesCount: number;
}

export interface U09KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'tertiary' | 'secondary';
  progressPercent: number;
}

export interface U09CapabilityItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
  accent: 'primary' | 'tertiary' | 'secondary';
}

export interface U09Content {
  locale: U09Locale;
  eyebrow: string;
  statusLabel: string;
  backToDashboardLabel: string;
  cockpitSectionTitle: string;
  cockpitSectionSubtitle: string;
  kpis: readonly U09KpiCard[];
  capabilitiesTitle: string;
  capabilitiesBadge: string;
  capabilities: readonly U09CapabilityItem[];
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

export function buildU09Content(
  locale: U09Locale,
  stats: U09TelemetryStats
): U09Content {
  const isVi = locale === 'vi';
  const completionRate =
    stats.lineagesCount > 0
      ? clampPercent((stats.completedLineagesCount / stats.lineagesCount) * 100)
      : 0;
  const localeCoverage =
    stats.supportedLocalesCount > 0
      ? clampPercent((stats.activeLocalesCount / stats.supportedLocalesCount) * 100)
      : 0;
  const soundsCoverage = clampPercent((stats.soundsCount / 20) * 100);
  const lineagesActivity = clampPercent((stats.lineagesCount / 50) * 100);

  return {
    locale,
    eyebrow: isVi ? 'MỞ RỘNG LAN TRUYỀN • U09' : 'VIRAL EXPANSION • U09',
    statusLabel: isVi ? 'D1 Đồng bộ trực tiếp' : 'D1 Live Sync',
    backToDashboardLabel: isVi ? 'Bảng điều khiển' : 'Dashboard',
    cockpitSectionTitle: isVi
      ? 'Kho âm thanh lan truyền & Lồng tiếng đa ngôn ngữ'
      : 'Viral Audio & Multilingual Dubbing Cockpit',
    cockpitSectionSubtitle: isVi
      ? 'MAB Audio Ducking động • Phụ đề Kinetic chuẩn Hormozi • Chuỗi lồng tiếng xuyên biên giới'
      : 'Dynamic MAB Audio Ducking • Hormozi Kinetic Subtitles • Cross-Border Lip-Sync Lineages',
    kpis: [
      {
        id: 'sounds',
        label: isVi ? 'Âm thanh thịnh hành' : 'Viral Sound Tracks',
        value: String(stats.soundsCount),
        delta: isVi ? 'Danh mục D1' : 'D1 Catalog',
        footnote: isVi ? 'MAB Ducking sẵn sàng' : 'MAB Audio Ducking Ready',
        icon: 'music_note',
        accent: 'primary',
        progressPercent: soundsCoverage,
      },
      {
        id: 'lineages',
        label: isVi ? 'Chuỗi lồng tiếng' : 'Dubbing Lineages',
        value: String(stats.lineagesCount),
        delta: isVi ? 'Theo tài khoản' : 'Workspace',
        footnote: isVi ? 'Theo dõi tiến trình trực tiếp' : 'Live lineage tracking',
        icon: 'account_tree',
        accent: 'tertiary',
        progressPercent: lineagesActivity,
      },
      {
        id: 'completed',
        label: isVi ? 'Hoàn tất Lip-Sync' : 'Completed Lip-Sync',
        value: String(stats.completedLineagesCount),
        delta: `${completionRate}%`,
        footnote: isVi ? 'Sẵn sàng xuất bản đa kênh' : 'Ready for distribution',
        icon: 'verified',
        accent: 'secondary',
        progressPercent: completionRate,
      },
      {
        id: 'locales',
        label: isVi ? 'Thị trường mục tiêu' : 'Target Markets',
        value: `${stats.activeLocalesCount}/${stats.supportedLocalesCount}`,
        delta: isVi ? 'Ngôn ngữ' : 'Locales',
        footnote: 'EN • VI • ES • ID • JA',
        icon: 'translate',
        accent: 'primary',
        progressPercent: localeCoverage,
      },
    ],
    capabilitiesTitle: isVi ? 'Khối xử lý mở rộng lan truyền' : 'Viral Expansion Modules',
    capabilitiesBadge: isVi ? '3 Mô-đun' : '3 Modules',
    capabilities: [
      {
        id: 'audio-ducking',
        icon: 'graphic_eq',
        title: isVi ? 'MAB Audio Ducking' : 'Dynamic MAB Audio Ducking',
        description: isVi
          ? 'Tự động cân bằng nhạc nền thịnh hành theo ngưỡng dB để giọng đọc luôn rõ nét.'
          : 'Automatically balances trending backing tracks against voiceover levels for crisp delivery.',
        badge: isVi ? 'Âm thanh' : 'Audio',
        accent: 'primary',
      },
      {
        id: 'kinetic-captions',
        icon: 'subtitles',
        title: isVi ? 'Phụ đề Kinetic' : 'Kinetic Subtitle Presets',
        description: isVi
          ? 'Đồng bộ từng từ theo nhịp nói với các mẫu hiển thị tối ưu giữ chân người xem.'
          : 'Word-level timed captions with high-retention visual highlight presets.',
        badge: isVi ? 'Phụ đề' : 'Captions',
        accent: 'tertiary',
      },
      {
        id: 'cross-border-dubbing',
        icon: 'public',
        title: isVi ? 'Lồng tiếng xuyên biên giới' : 'Cross-Border Dubbing',
        description: isVi
          ? 'Nhân bản video sang nhiều thị trường kèm CTA bản địa hóa và đồng bộ khẩu hình.'
          : 'Localizes scripts, pacing, and CTAs across target markets with lip-sync lineage tracking.',
        badge: isVi ? 'Đa ngôn ngữ' : 'Dubbing',
        accent: 'secondary',
      },
    ],
  };
}
