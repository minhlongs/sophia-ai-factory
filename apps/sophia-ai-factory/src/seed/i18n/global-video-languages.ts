/**
 * Global 12-Language Native Video Localization Registry
 *
 * Pure foundational registry mapping 12 global affiliate buyer languages and
 * 60+ ISO-3166-1 alpha-2 countries (Cloudflare `cf-ipcountry`) to native
 * director prompt rules, MiniMax TTS `language_boost`, Whisper subtitle sizing,
 * culturally authentic KOL descriptors, and commercial CTA copy.
 *
 * Layer: seed (zero external dependencies, zero side effects)
 * @module seed/i18n/global-video-languages
 */

export const GLOBAL_VIDEO_LOCALES = [
  'en',
  'vi',
  'es',
  'pt',
  'de',
  'fr',
  'ja',
  'ko',
  'id',
  'th',
  'hi',
  'zh',
] as const;

export type GlobalVideoLocale = (typeof GLOBAL_VIDEO_LOCALES)[number];

export interface GlobalVideoLanguageSpec {
  readonly code: GlobalVideoLocale;
  readonly nativeName: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly flagEmoji: string;
  readonly primaryCountries: readonly string[];
  readonly minimaxLanguageBoost: string;
  readonly whisperLanguageCode: GlobalVideoLocale;
  readonly wordsPerSubtitle: number;
  readonly directorPromptRule: string;
  readonly kolRegionalDescriptor: {
    readonly male: string;
    readonly female: string;
  };
  readonly spokenLinkPhrase: string;
  readonly toastHeadline: string;
  readonly toastSubline: string;
}

export const GLOBAL_VIDEO_LANGUAGE_SPECS: Readonly<
  Record<GlobalVideoLocale, GlobalVideoLanguageSpec>
> = {
  en: {
    code: 'en',
    nativeName: 'English',
    labelVi: 'Tiếng Anh',
    labelEn: 'English',
    flagEmoji: '🇺🇸',
    primaryCountries: ['US', 'GB', 'CA', 'AU', 'SG'],
    minimaxLanguageBoost: 'English',
    whisperLanguageCode: 'en',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write natural spoken English like a real handheld-camera creator talking to a friend over their laptop.',
    kolRegionalDescriptor: {
      male: 'young American tech creator man in casual crewneck at a bright home desk',
      female: 'young American tech creator woman in casual knit sweater at a sunlit desk',
    },
    spokenLinkPhrase: 'via the link in the pinned comment',
    toastHeadline: 'Free Partner Trial',
    toastSubline: 'Link pinned in first comment & bio',
  },
  vi: {
    code: 'vi',
    nativeName: 'Tiếng Việt',
    labelVi: 'Tiếng Việt',
    labelEn: 'Vietnamese',
    flagEmoji: '🇻🇳',
    primaryCountries: ['VN'],
    minimaxLanguageBoost: 'Vietnamese',
    whisperLanguageCode: 'vi',
    wordsPerSubtitle: 4,
    directorPromptRule:
      'Write natural spoken Vietnamese (như creator thật quay handheld nói chuyện với bạn bè, không văn quảng cáo dịch máy).',
    kolRegionalDescriptor: {
      male: 'young Vietnamese tech creator man in smart-casual shirt at a modern Saigon desk',
      female: 'young Vietnamese tech creator woman in clean minimalist top at a sunlit desk',
    },
    spokenLinkPhrase: 'qua link ghim ở bình luận đầu',
    toastHeadline: 'Dùng thử miễn phí qua đối tác',
    toastSubline: 'Link ghim ở bình luận đầu & bio',
  },
  es: {
    code: 'es',
    nativeName: 'Español',
    labelVi: 'Tiếng Tây Ban Nha',
    labelEn: 'Spanish',
    flagEmoji: '🇪🇸',
    primaryCountries: ['ES', 'MX', 'CO', 'AR', 'CL'],
    minimaxLanguageBoost: 'Spanish',
    whisperLanguageCode: 'es',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken Spanish (Español) like a real handheld creator chatting with a friend — never stiff machine-translated corporate ad copy. Both narrationText and onScreenText MUST be strictly in native Español (es).',
    kolRegionalDescriptor: {
      male: 'young Spanish-speaking tech creator man in casual tee at a daylight studio desk',
      female: 'young Spanish-speaking tech creator woman in relaxed blazer at a bright desk',
    },
    spokenLinkPhrase: 'en el enlace del comentario fijado',
    toastHeadline: 'Prueba gratis de socio',
    toastSubline: 'Enlace fijado en comentario y bio',
  },
  pt: {
    code: 'pt',
    nativeName: 'Português (BR)',
    labelVi: 'Tiếng Bồ Đào Nha (BR)',
    labelEn: 'Portuguese (BR)',
    flagEmoji: '🇧🇷',
    primaryCountries: ['BR', 'PT'],
    minimaxLanguageBoost: 'Portuguese',
    whisperLanguageCode: 'pt',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken Brazilian Portuguese (Português BR) like a real creator talking casually on smartphone video — zero stiff corporate translation. Both narrationText and onScreenText MUST be strictly in native Português (pt).',
    kolRegionalDescriptor: {
      male: 'young Brazilian creator man in casual overshirt at a bright São Paulo home desk',
      female: 'young Brazilian creator woman in casual cotton top at a sunlit home workspace',
    },
    spokenLinkPhrase: 'pelo link no comentário fixado',
    toastHeadline: 'Teste grátis de parceiro',
    toastSubline: 'Link fixado no comentário e bio',
  },
  de: {
    code: 'de',
    nativeName: 'Deutsch',
    labelVi: 'Tiếng Đức',
    labelEn: 'German',
    flagEmoji: '🇩🇪',
    primaryCountries: ['DE', 'AT', 'CH'],
    minimaxLanguageBoost: 'German',
    whisperLanguageCode: 'de',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken German (Deutsch, lockeres Du) like a real Berlin/Munich tech creator filming handheld — never stiff machine-translated marketing prose. Both narrationText and onScreenText MUST be strictly in native Deutsch (de).',
    kolRegionalDescriptor: {
      male: 'young German tech creator man in minimalist hoodie at a daylight Berlin desk',
      female: 'young German tech creator woman in clean knit sweater at a bright modern desk',
    },
    spokenLinkPhrase: 'über den Link im angepinnten Kommentar',
    toastHeadline: 'Kostenloser Partner-Test',
    toastSubline: 'Link im angepinnten Kommentar & Bio',
  },
  fr: {
    code: 'fr',
    nativeName: 'Français',
    labelVi: 'Tiếng Pháp',
    labelEn: 'French',
    flagEmoji: '🇫🇷',
    primaryCountries: ['FR', 'BE'],
    minimaxLanguageBoost: 'French',
    whisperLanguageCode: 'fr',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken French (Français courant, tutoiement naturel) like a real creator filming handheld for a friend — zero stiff translated ad jargon. Both narrationText and onScreenText MUST be strictly in native Français (fr).',
    kolRegionalDescriptor: {
      male: 'young French tech creator man in casual overshirt at a sunlit Paris apartment desk',
      female: 'young French tech creator woman in effortless casual cardigan at a bright desk',
    },
    spokenLinkPhrase: 'via le lien en commentaire épinglé',
    toastHeadline: 'Essai partenaire gratuit',
    toastSubline: 'Lien en commentaire épinglé et bio',
  },
  ja: {
    code: 'ja',
    nativeName: '日本語',
    labelVi: 'Tiếng Nhật',
    labelEn: 'Japanese',
    flagEmoji: '🇯🇵',
    primaryCountries: ['JP'],
    minimaxLanguageBoost: 'Japanese',
    whisperLanguageCode: 'ja',
    wordsPerSubtitle: 1,
    directorPromptRule:
      'Write 100% natural spoken Japanese (日本語, 親しみやすい話し言葉) like a real Japanese tech creator filming handheld — avoid stiff machine-translated corporate phrasing. Both narrationText and onScreenText MUST be strictly in native 日本語 (ja).',
    kolRegionalDescriptor: {
      male: 'young Japanese tech creator man in clean casual shirt at a tidy daylight Tokyo desk',
      female: 'young Japanese tech creator woman in soft casual knit at a bright minimalist desk',
    },
    spokenLinkPhrase: '固定コメントのリンクから',
    toastHeadline: 'パートナー無料トライアル',
    toastSubline: '固定コメントとプロフィールリンクへ',
  },
  ko: {
    code: 'ko',
    nativeName: '한국어',
    labelVi: 'Tiếng Hàn',
    labelEn: 'Korean',
    flagEmoji: '🇰🇷',
    primaryCountries: ['KR'],
    minimaxLanguageBoost: 'Korean',
    whisperLanguageCode: 'ko',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken Korean (한국어, 자연스러운 해요체) like a real Seoul creator filming handheld — zero stiff machine-translated ad copy. Both narrationText and onScreenText MUST be strictly in native 한국어 (ko).',
    kolRegionalDescriptor: {
      male: 'young Korean tech creator man in clean crewneck at a sunlit Seoul studio desk',
      female: 'young Korean tech creator woman in minimalist blouse at a bright Seoul desk',
    },
    spokenLinkPhrase: '고정 댓글 링크에서',
    toastHeadline: '파트너 무료 체험',
    toastSubline: '고정 댓글 및 프로필 링크 확인',
  },
  id: {
    code: 'id',
    nativeName: 'Bahasa Indonesia',
    labelVi: 'Tiếng Indonesia',
    labelEn: 'Indonesian',
    flagEmoji: '🇮🇩',
    primaryCountries: ['ID'],
    minimaxLanguageBoost: 'Indonesian',
    whisperLanguageCode: 'id',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken Bahasa Indonesia (santai seperti kreator sungguhan) like a real handheld creator talking to a friend — zero stiff corporate translation. Both narrationText and onScreenText MUST be strictly in native Bahasa Indonesia (id).',
    kolRegionalDescriptor: {
      male: 'young Indonesian tech creator man in casual polo at a bright Jakarta home desk',
      female: 'young Indonesian tech creator woman in casual smart top at a sunlit desk',
    },
    spokenLinkPhrase: 'lewat tautan di komentar tersemat',
    toastHeadline: 'Uji Coba Partner Gratis',
    toastSubline: 'Link disematkan di komentar & bio',
  },
  th: {
    code: 'th',
    nativeName: 'ภาษาไทย',
    labelVi: 'Tiếng Thái',
    labelEn: 'Thai',
    flagEmoji: '🇹🇭',
    primaryCountries: ['TH'],
    minimaxLanguageBoost: 'Thai',
    whisperLanguageCode: 'th',
    wordsPerSubtitle: 1,
    directorPromptRule:
      'Write 100% natural spoken Thai (ภาษาไทยแบบเป็นกันเองเหมือนครีเอเตอร์ตัวจริง) like a real handheld creator — avoid stiff machine-translated ad phrasing. Both narrationText and onScreenText MUST be strictly in native ภาษาไทย (th).',
    kolRegionalDescriptor: {
      male: 'young Thai tech creator man in casual shirt at a bright Bangkok workspace desk',
      female: 'young Thai tech creator woman in clean casual top at a sunlit Bangkok desk',
    },
    spokenLinkPhrase: 'จากลิงก์ที่ปักหมุดในคอมเมนต์',
    toastHeadline: 'ทดลองใช้ฟรีผ่านพาร์ทเนอร์',
    toastSubline: 'ลิงก์ปักหมุดในคอมเมนต์แรกและไบโอ',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    labelVi: 'Tiếng Hindi',
    labelEn: 'Hindi',
    flagEmoji: '🇮🇳',
    primaryCountries: ['IN'],
    minimaxLanguageBoost: 'Hindi',
    whisperLanguageCode: 'hi',
    wordsPerSubtitle: 3,
    directorPromptRule:
      'Write 100% natural spoken Hindi (सहज बोलचाल की हिन्दी) like a real Indian tech creator talking handheld to a friend — never stiff machine-translated corporate copy. Both narrationText and onScreenText MUST be strictly in native हिन्दी (hi).',
    kolRegionalDescriptor: {
      male: 'young Indian tech creator man in casual henley at a bright Bengaluru home desk',
      female: 'young Indian tech creator woman in casual kurta-shirt at a sunlit desk',
    },
    spokenLinkPhrase: 'पिन किए गए कमेंट के लिंक से',
    toastHeadline: 'मुफ्त पार्टनर ट्रायल',
    toastSubline: 'पिन कमेंट और बायो में लिंक देखें',
  },
  zh: {
    code: 'zh',
    nativeName: '中文',
    labelVi: 'Tiếng Trung',
    labelEn: 'Chinese',
    flagEmoji: '🇹🇼',
    primaryCountries: ['TW', 'HK', 'MY'],
    minimaxLanguageBoost: 'Chinese',
    whisperLanguageCode: 'zh',
    wordsPerSubtitle: 1,
    directorPromptRule:
      'Write 100% natural spoken Mandarin Chinese (自然口語中文，像真實創作者手持鏡頭分享) — strictly avoid stiff machine-translated ad jargon. Both narrationText and onScreenText MUST be strictly in native 中文 (zh).',
    kolRegionalDescriptor: {
      male: 'young East Asian Mandarin-speaking tech creator man in casual tee at a bright Taipei desk',
      female: 'young East Asian Mandarin-speaking tech creator woman in casual knit at a sunlit desk',
    },
    spokenLinkPhrase: '透過置頂留言連結',
    toastHeadline: '合作夥伴免費試用',
    toastSubline: '置頂留言與個人簡介連結',
  },
};

export const GLOBAL_VIDEO_LANGUAGE_LIST: readonly GlobalVideoLanguageSpec[] =
  GLOBAL_VIDEO_LOCALES.map((code) => GLOBAL_VIDEO_LANGUAGE_SPECS[code]);

const GLOBAL_VIDEO_LOCALE_SET: ReadonlySet<string> = new Set(GLOBAL_VIDEO_LOCALES);

export function isGlobalVideoLocale(value: unknown): value is GlobalVideoLocale {
  return typeof value === 'string' && GLOBAL_VIDEO_LOCALE_SET.has(value);
}

export function normalizeGlobalVideoLocale(
  value: unknown,
  fallback: GlobalVideoLocale = 'en',
): GlobalVideoLocale {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return fallback;
  if (isGlobalVideoLocale(cleaned)) return cleaned;
  const primarySubtag = cleaned.split('-')[0] ?? '';
  return isGlobalVideoLocale(primarySubtag) ? primarySubtag : fallback;
}

export function getGlobalVideoLanguageSpec(locale: unknown): GlobalVideoLanguageSpec {
  return GLOBAL_VIDEO_LANGUAGE_SPECS[normalizeGlobalVideoLocale(locale, 'en')];
}

export const COUNTRY_TO_VIDEO_LOCALE: Readonly<Record<string, GlobalVideoLocale>> = {
  // English-speaking & global high-ARPU markets
  US: 'en',
  GB: 'en',
  CA: 'en',
  AU: 'en',
  NZ: 'en',
  IE: 'en',
  SG: 'en',
  PH: 'en',
  NG: 'en',
  ZA: 'en',
  GH: 'en',
  KE: 'en',
  JM: 'en',
  TT: 'en',
  MT: 'en',
  // Vietnamese
  VN: 'vi',
  // Spanish (Spain + LATAM)
  ES: 'es',
  MX: 'es',
  AR: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  VE: 'es',
  EC: 'es',
  UY: 'es',
  PY: 'es',
  BO: 'es',
  CR: 'es',
  PA: 'es',
  DO: 'es',
  GT: 'es',
  HN: 'es',
  SV: 'es',
  NI: 'es',
  PR: 'es',
  // Portuguese (Brazil + Lusophone)
  BR: 'pt',
  PT: 'pt',
  AO: 'pt',
  MZ: 'pt',
  CV: 'pt',
  // German (DACH)
  DE: 'de',
  AT: 'de',
  CH: 'de',
  LI: 'de',
  // French (France + Francophone)
  FR: 'fr',
  BE: 'fr',
  LU: 'fr',
  MC: 'fr',
  SN: 'fr',
  CI: 'fr',
  CM: 'fr',
  MA: 'fr',
  TN: 'fr',
  DZ: 'fr',
  // East & Southeast & South Asia
  JP: 'ja',
  KR: 'ko',
  ID: 'id',
  TH: 'th',
  IN: 'hi',
  TW: 'zh',
  HK: 'zh',
  MO: 'zh',
  CN: 'zh',
  MY: 'zh',
};

export function resolveVideoLanguageForCountry(
  countryCode: string | null | undefined,
): GlobalVideoLocale {
  if (typeof countryCode !== 'string') return 'en';
  const normalized = countryCode.trim().toUpperCase();
  if (normalized.length !== 2) return 'en';
  return COUNTRY_TO_VIDEO_LOCALE[normalized] ?? 'en';
}
