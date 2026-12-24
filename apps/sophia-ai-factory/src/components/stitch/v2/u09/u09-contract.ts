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

interface U09LocaleCopy {
  eyebrow: string;
  statusLabel: string;
  backToDashboardLabel: string;
  cockpitSectionTitle: string;
  cockpitSectionSubtitle: string;
  soundsLabel: string;
  soundsDelta: string;
  soundsFootnote: string;
  lineagesLabel: string;
  lineagesDelta: string;
  lineagesFootnote: string;
  completedLabel: string;
  completedFootnote: string;
  localesLabel: string;
  localesDelta: string;
  capabilitiesTitle: string;
  capabilitiesBadge: string;
  capabilities: readonly U09CapabilityItem[];
}

const U09_LOCALE_COPY: Record<U09Locale, U09LocaleCopy> = {
  vi: {
    eyebrow: 'MỞ RỘNG LAN TRUYỀN • U09',
    statusLabel: 'D1 Đồng bộ trực tiếp',
    backToDashboardLabel: 'Bảng điều khiển',
    cockpitSectionTitle: 'Kho âm thanh lan truyền & Lồng tiếng đa ngôn ngữ',
    cockpitSectionSubtitle:
      'MAB Audio Ducking động • Phụ đề Kinetic chuẩn Hormozi • Chuỗi lồng tiếng xuyên biên giới',
    soundsLabel: 'Âm thanh thịnh hành',
    soundsDelta: 'Danh mục D1',
    soundsFootnote: 'MAB Ducking sẵn sàng',
    lineagesLabel: 'Chuỗi lồng tiếng',
    lineagesDelta: 'Theo tài khoản',
    lineagesFootnote: 'Theo dõi tiến trình trực tiếp',
    completedLabel: 'Hoàn tất Lip-Sync',
    completedFootnote: 'Sẵn sàng xuất bản đa kênh',
    localesLabel: 'Thị trường mục tiêu',
    localesDelta: 'Ngôn ngữ',
    capabilitiesTitle: 'Khối xử lý mở rộng lan truyền',
    capabilitiesBadge: '3 Mô-đun',
    capabilities: [
      {
        id: 'audio-ducking',
        icon: 'graphic_eq',
        title: 'MAB Audio Ducking',
        description:
          'Tự động cân bằng nhạc nền thịnh hành theo ngưỡng dB để giọng đọc luôn rõ nét.',
        badge: 'Âm thanh',
        accent: 'primary',
      },
      {
        id: 'kinetic-captions',
        icon: 'subtitles',
        title: 'Phụ đề Kinetic',
        description:
          'Đồng bộ từng từ theo nhịp nói với các mẫu hiển thị tối ưu giữ chân người xem.',
        badge: 'Phụ đề',
        accent: 'tertiary',
      },
      {
        id: 'cross-border-dubbing',
        icon: 'public',
        title: 'Lồng tiếng xuyên biên giới',
        description:
          'Nhân bản video sang nhiều thị trường kèm CTA bản địa hóa và đồng bộ khẩu hình.',
        badge: 'Đa ngôn ngữ',
        accent: 'secondary',
      },
    ],
  },
  en: {
    eyebrow: 'VIRAL EXPANSION • U09',
    statusLabel: 'D1 Live Sync',
    backToDashboardLabel: 'Dashboard',
    cockpitSectionTitle: 'Viral Audio & Multilingual Dubbing Cockpit',
    cockpitSectionSubtitle:
      'Dynamic MAB Audio Ducking • Hormozi Kinetic Subtitles • Cross-Border Lip-Sync Lineages',
    soundsLabel: 'Viral Sound Tracks',
    soundsDelta: 'D1 Catalog',
    soundsFootnote: 'MAB Audio Ducking Ready',
    lineagesLabel: 'Dubbing Lineages',
    lineagesDelta: 'Workspace',
    lineagesFootnote: 'Live lineage tracking',
    completedLabel: 'Completed Lip-Sync',
    completedFootnote: 'Ready for distribution',
    localesLabel: 'Target Markets',
    localesDelta: 'Locales',
    capabilitiesTitle: 'Viral Expansion Modules',
    capabilitiesBadge: '3 Modules',
    capabilities: [
      {
        id: 'audio-ducking',
        icon: 'graphic_eq',
        title: 'Dynamic MAB Audio Ducking',
        description:
          'Automatically balances trending backing tracks against voiceover levels for crisp delivery.',
        badge: 'Audio',
        accent: 'primary',
      },
      {
        id: 'kinetic-captions',
        icon: 'subtitles',
        title: 'Kinetic Subtitle Presets',
        description:
          'Word-level timed captions with high-retention visual highlight presets.',
        badge: 'Captions',
        accent: 'tertiary',
      },
      {
        id: 'cross-border-dubbing',
        icon: 'public',
        title: 'Cross-Border Dubbing',
        description:
          'Localizes scripts, pacing, and CTAs across target markets with lip-sync lineage tracking.',
        badge: 'Dubbing',
        accent: 'secondary',
      },
    ],
  },
};

export function buildU09Content(
  locale: U09Locale,
  stats: U09TelemetryStats
): U09Content {
  const copy = U09_LOCALE_COPY[locale];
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
    eyebrow: copy.eyebrow,
    statusLabel: copy.statusLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    cockpitSectionTitle: copy.cockpitSectionTitle,
    cockpitSectionSubtitle: copy.cockpitSectionSubtitle,
    kpis: [
      {
        id: 'sounds',
        label: copy.soundsLabel,
        value: String(stats.soundsCount),
        delta: copy.soundsDelta,
        footnote: copy.soundsFootnote,
        icon: 'music_note',
        accent: 'primary',
        progressPercent: soundsCoverage,
      },
      {
        id: 'lineages',
        label: copy.lineagesLabel,
        value: String(stats.lineagesCount),
        delta: copy.lineagesDelta,
        footnote: copy.lineagesFootnote,
        icon: 'account_tree',
        accent: 'tertiary',
        progressPercent: lineagesActivity,
      },
      {
        id: 'completed',
        label: copy.completedLabel,
        value: String(stats.completedLineagesCount),
        delta: `${completionRate}%`,
        footnote: copy.completedFootnote,
        icon: 'verified',
        accent: 'secondary',
        progressPercent: completionRate,
      },
      {
        id: 'locales',
        label: copy.localesLabel,
        value: `${stats.activeLocalesCount}/${stats.supportedLocalesCount}`,
        delta: copy.localesDelta,
        footnote: 'EN • VI • ES • ID • JA',
        icon: 'translate',
        accent: 'primary',
        progressPercent: localeCoverage,
      },
    ],
    capabilitiesTitle: copy.capabilitiesTitle,
    capabilitiesBadge: copy.capabilitiesBadge,
    capabilities: copy.capabilities,
  };
}
