import type {
  AiProducerPresetId,
  SpeechEnhanceProfileId,
  VideoBrandTemplatePresetId,
} from '@/tree/video/ai-producer';

export interface AiProducerSuiteCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly producerSectionTitle: string;
  readonly directiveLabel: string;
  readonly directivePlaceholder: string;
  readonly quickRecipesLabel: string;
  readonly previewLabel: string;
  readonly applyPlanButton: string;
  readonly appliedPlanBadge: string;
  readonly speechSectionTitle: string;
  readonly enhanceSpeechToggleLabel: string;
  readonly enhanceSpeechHint: string;
  readonly speechProfiles: Readonly<Record<SpeechEnhanceProfileId, string>>;
  readonly brandSectionTitle: string;
  readonly brandPresets: Readonly<Record<VideoBrandTemplatePresetId, string>>;
  readonly presetLabels: Readonly<Record<AiProducerPresetId, string>>;
  readonly saveTemplateButton: string;
  readonly savingTemplateButton: string;
  readonly saveSuccessMessage: string;
  readonly saveErrorMessage: string;
  readonly planSummaryLabels: {
    readonly pause: string;
    readonly audio: string;
    readonly broll: string;
    readonly captions: string;
    readonly coupon: string;
    readonly pack: string;
    readonly noCoupon: string;
  };
}

export const AI_PRODUCER_SUITE_COPY: Readonly<Record<'vi' | 'en', AiProducerSuiteCopy>> = {
  vi: {
    title: 'AI Producer • Lọc Âm Phòng Thu • Thương Hiệu 1-Click',
    subtitle:
      'Chỉ đạo dựng video bằng ngôn ngữ tự nhiên, chuẩn hóa giọng nói -14 LUFS và khóa mẫu thương hiệu workspace.',
    producerSectionTitle: '1. AI Producer — Chỉ Đạo Dựng Hội Thoại',
    directiveLabel: 'Lệnh dựng video',
    directivePlaceholder:
      'Ví dụ: Biến video thô thành bản đăng ngay: cắt bỏ ờ à, bật lọc âm phòng thu -14 LUFS, chèn B-Roll bảng giá thật và khóa mã VOICE22',
    quickRecipesLabel: 'Công thức nhanh',
    previewLabel: 'Kế hoạch thực thi (Live Preview)',
    applyPlanButton: 'Áp dụng kế hoạch dựng',
    appliedPlanBadge: 'Đã áp dụng',
    speechSectionTitle: '2. Enhance Speech (-14 LUFS Studio Audio)',
    enhanceSpeechToggleLabel: 'Bật lọc âm phòng thu -14 LUFS',
    enhanceSpeechHint:
      'Loại bỏ ù nền 85Hz, khử nhiễu khoảng lặng và giới hạn đỉnh -1.0 dBTP trực tiếp trên thiết bị.',
    speechProfiles: {
      studio_podcast_warm: 'Podcast Ấm Phòng Thu',
      noisy_phone_rescue: 'Khử Ồn Quay Điện Thoại',
      crisp_broadcast_clarity: 'Chuẩn Phát Sóng Sắc Nét',
    },
    brandSectionTitle: '3. Mẫu Thương Hiệu Video (1-Click)',
    brandPresets: {
      sophia_emerald_founder: 'Sophia Emerald Founder',
      suntzu_imperial_gold: 'Sun Tzu Imperial Gold',
      clean_saas_slate: 'Clean SaaS Slate',
      creator_kinetic_bold: 'Creator Kinetic Bold',
    },
    presetLabels: {
      raw_to_viral_polish: 'Thô → Viral',
      saas_demo_split_conversion: 'SaaS Demo Split',
      podcast_studio_authority: 'Podcast Chuyên Gia',
      fast_flash_coupon_drop: 'Flash Coupon',
    },
    saveTemplateButton: 'Lưu mẫu thương hiệu',
    savingTemplateButton: 'Đang lưu...',
    saveSuccessMessage: 'Đã lưu mẫu thương hiệu vào workspace.',
    saveErrorMessage: 'Không thể lưu mẫu thương hiệu. Vui lòng thử lại.',
    planSummaryLabels: {
      pause: 'Khoảng lặng tối đa',
      audio: 'Chế độ âm thanh',
      broll: 'Mật độ B-Roll',
      captions: 'Kiểu phụ đề',
      coupon: 'Mã ưu đãi khóa',
      pack: 'Gói xuất bản',
      noCoupon: 'Không khóa',
    },
  },
  en: {
    title: 'AI Producer • Studio Speech Mastering • 1-Click Brand Template',
    subtitle:
      'Direct video edits in natural language, master speech to -14 LUFS, and persist your workspace brand identity.',
    producerSectionTitle: '1. AI Producer — Conversational Edit Director',
    directiveLabel: 'Producer directive',
    directivePlaceholder:
      'e.g. Turn raw footage into a publish-ready cut: strip filler words, enable -14 LUFS studio speech, insert pricing B-roll, and lock coupon VOICE22',
    quickRecipesLabel: 'Quick recipes',
    previewLabel: 'Execution plan (Live Preview)',
    applyPlanButton: 'Apply execution plan',
    appliedPlanBadge: 'Applied',
    speechSectionTitle: '2. Enhance Speech (-14 LUFS Studio Audio)',
    enhanceSpeechToggleLabel: 'Enable -14 LUFS studio speech mastering',
    enhanceSpeechHint:
      'Applies 85Hz rumble removal, soft-knee noise gating, and a -1.0 dBTP true-peak ceiling.',
    speechProfiles: {
      studio_podcast_warm: 'Warm Studio Podcast',
      noisy_phone_rescue: 'Noisy Phone Rescue',
      crisp_broadcast_clarity: 'Crisp Broadcast Clarity',
    },
    brandSectionTitle: '3. Video Brand Template (1-Click)',
    brandPresets: {
      sophia_emerald_founder: 'Sophia Emerald Founder',
      suntzu_imperial_gold: 'Sun Tzu Imperial Gold',
      clean_saas_slate: 'Clean SaaS Slate',
      creator_kinetic_bold: 'Creator Kinetic Bold',
    },
    presetLabels: {
      raw_to_viral_polish: 'Raw → Viral',
      saas_demo_split_conversion: 'SaaS Demo Split',
      podcast_studio_authority: 'Podcast Authority',
      fast_flash_coupon_drop: 'Flash Coupon',
    },
    saveTemplateButton: 'Save brand template',
    savingTemplateButton: 'Saving...',
    saveSuccessMessage: 'Brand template saved to workspace.',
    saveErrorMessage: 'Unable to save brand template. Please try again.',
    planSummaryLabels: {
      pause: 'Max pause',
      audio: 'Speech profile',
      broll: 'B-Roll density',
      captions: 'Caption style',
      coupon: 'Locked coupon',
      pack: 'Target pack',
      noCoupon: 'None',
    },
  },
};
