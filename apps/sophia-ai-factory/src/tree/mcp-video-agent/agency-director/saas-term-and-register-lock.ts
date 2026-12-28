/**
 * 12-Locale B2B SaaS Pronoun-Register & Immutable UI-Term Lock
 *
 * Pure deterministic director prompt lock and cross-slot consistency auditor
 * for 1-Long + 3-Short affiliate video funnels across all 12 Global Video Locales.
 *
 * Prevents:
 * 1. Cross-slot or intra-slot pronoun/politeness register drift (e.g. mixing
 *    Vietnamese "mình/bạn" with corporate "tôi/quý khách", German "du" with
 *    formal "Sie", or Thai "ครับ" with "ค่ะ" in the same single-KOL pack).
 * 2. Awkward machine-translated literal SaaS UI labels (e.g. Vietnamese
 *    "móc web" instead of "Webhook", or "khóa giao diện lập trình" instead of
 *    "API Key").
 *
 * Layer: tree (imports @/seed/i18n/global-video-languages only; zero external deps)
 * @module tree/mcp-video-agent/agency-director/saas-term-and-register-lock
 */

import {
  normalizeGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';

export const DEFAULT_IMMUTABLE_SAAS_UI_TERMS = [
  'Dashboard',
  'Webhook',
  'Webhooks',
  'API Key',
  'Sub-ID',
  'Workspace',
  'SSO',
  'OAuth',
  'Attribution',
  'UTM',
] as const;

export interface MistranslationRule {
  readonly expectedTerm: string;
  readonly pattern: RegExp;
  readonly sample: string;
}

export interface LocaleRegisterSpec {
  readonly locale: GlobalVideoLocale;
  readonly preferredRegisterLabel: string;
  readonly conflictingRegisterLabel: string;
  readonly promptRule: string;
  readonly primaryPattern: RegExp;
  readonly secondaryPattern: RegExp;
  readonly bannedMistranslations: readonly MistranslationRule[];
}

export const LOCALE_REGISTER_SPECS: Readonly<Record<GlobalVideoLocale, LocaleRegisterSpec>> = {
  en: {
    locale: 'en',
    preferredRegisterLabel: 'direct-second-person-creator',
    conflictingRegisterLabel: 'third-person-corporate-press-release',
    promptRule:
      'Use direct second-person creator address ("you/your"); avoid stiff third-person press-release phrasing ("one must", "customers are advised").',
    primaryPattern: /\b(you|your|you're|you've)\b/i,
    secondaryPattern: /\b(one must|customers are advised|users are advised|the customer shall)\b/i,
    bannedMistranslations: [],
  },
  vi: {
    locale: 'vi',
    preferredRegisterLabel: 'peer-creator-minh-ban',
    conflictingRegisterLabel: 'stiff-corporate-toi-quy-khach',
    promptRule:
      'Lock Vietnamese peer creator register ("mình/bạn") consistently across all 4 slots; never switch to stiff corporate "tôi/quý khách/quý vị".',
    primaryPattern: /(?<![\p{L}\p{N}_])(mình|bạn)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(tôi|quý khách|quý vị)(?![\p{L}\p{N}_])/iu,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /móc\s*web/iu, sample: 'móc web' },
      { expectedTerm: 'Webhook', pattern: /móc\s*nối\s*web/iu, sample: 'móc nối web' },
      {
        expectedTerm: 'API Key',
        pattern: /khóa\s+giao\s+diện\s+lập\s+trình/iu,
        sample: 'khóa giao diện lập trình',
      },
    ],
  },
  es: {
    locale: 'es',
    preferredRegisterLabel: 'informal-tu',
    conflictingRegisterLabel: 'formal-usted',
    promptRule:
      'Lock informal creator Spanish ("tú/tu/tus/contigo") across all slots; never mix formal "usted/ustedes".',
    primaryPattern: /(?<![\p{L}\p{N}_])(tú|tu|tus|contigo)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(usted|ustedes)(?![\p{L}\p{N}_])/iu,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /gancho\s+web/iu, sample: 'gancho web' },
      {
        expectedTerm: 'API Key',
        pattern: /clave\s+de\s+interfaz\s+de\s+programaci[oó]n/iu,
        sample: 'clave de interfaz de programación',
      },
    ],
  },
  pt: {
    locale: 'pt',
    preferredRegisterLabel: 'brazilian-peer-voce',
    conflictingRegisterLabel: 'archaic-vos',
    promptRule:
      'Lock Brazilian creator register ("você/seu/sua") across all slots; never use stiff archaic "vós/vosso".',
    primaryPattern: /(?<![\p{L}\p{N}_])(você|seu|sua)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(vós|vosso|vossa)(?![\p{L}\p{N}_])/iu,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /gancho\s+da\s+web/iu, sample: 'gancho da web' },
      {
        expectedTerm: 'API Key',
        pattern: /chave\s+de\s+interface\s+de\s+programa[cç][aã]o/iu,
        sample: 'chave de interface de programação',
      },
    ],
  },
  de: {
    locale: 'de',
    preferredRegisterLabel: 'informal-du',
    conflictingRegisterLabel: 'formal-Sie',
    promptRule:
      'Lock informal German creator address ("du/dein/dir/dich") across all slots; never switch to formal "Sie/Ihr/Ihnen".',
    primaryPattern: /(?<![\p{L}\p{N}_])(du|dein|deine|deinem|deinen|deiner|dir|dich)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(Sie|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihnen)(?![\p{L}\p{N}_])/u,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /webhaken/iu, sample: 'Webhaken' },
      {
        expectedTerm: 'API Key',
        pattern: /programmierschnittstellenschl[uü]ssel/iu,
        sample: 'Programmierschnittstellenschlüssel',
      },
    ],
  },
  fr: {
    locale: 'fr',
    preferredRegisterLabel: 'informal-tu',
    conflictingRegisterLabel: 'formal-vous',
    promptRule:
      'Lock informal French creator tutoiement ("tu/ton/ta/tes/toi") across all slots; never mix formal "vous/votre/vos".',
    primaryPattern: /(?<![\p{L}\p{N}_])(tu|ton|ta|tes|toi)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(vous|votre|vos)(?![\p{L}\p{N}_])/iu,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /crochet\s+web/iu, sample: 'crochet web' },
      {
        expectedTerm: 'API Key',
        pattern: /cl[eé]\s+d['’]interface\s+de\s+programmation/iu,
        sample: "clé d'interface de programmation",
      },
    ],
  },
  ja: {
    locale: 'ja',
    preferredRegisterLabel: 'polite-desu-masu',
    conflictingRegisterLabel: 'rough-ore-omae-daze',
    promptRule:
      'Lock polite Japanese creator register ("です/ます/ましょう") across all slots; never drift into rough slang ("俺/お前/だぜ").',
    primaryPattern: /(です|ます|ましょう)/,
    secondaryPattern: /(俺|お前|だぜ)/,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /ウェブフックの鉤/, sample: 'ウェブフックの鉤' },
    ],
  },
  ko: {
    locale: 'ko',
    preferredRegisterLabel: 'polite-haeyoche',
    conflictingRegisterLabel: 'stiff-hapsyoche',
    promptRule:
      'Lock natural Korean creator register (해요체: "해요/예요/세요/봐요") across all slots; avoid mixing stiff formal 합쇼체 ("습니다/입니다/십시오").',
    primaryPattern: /(해요|예요|세요|봐요)/,
    secondaryPattern: /(습니다|입니다|십시오)/,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /웹\s*갈고리/, sample: '웹 갈고리' },
    ],
  },
  id: {
    locale: 'id',
    preferredRegisterLabel: 'creator-kamu-aku',
    conflictingRegisterLabel: 'stiff-formal-Anda-Bapak-Ibu',
    promptRule:
      'Lock casual Indonesian creator address ("kamu/aku") across all slots; avoid mixing stiff formal "Anda/Bapak/Ibu".',
    primaryPattern: /(?<![\p{L}\p{N}_])(kamu|aku)(?![\p{L}\p{N}_])/iu,
    secondaryPattern: /(?<![\p{L}\p{N}_])(Anda|Bapak|Ibu)(?![\p{L}\p{N}_])/u,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /kait\s+web/iu, sample: 'kait web' },
    ],
  },
  th: {
    locale: 'th',
    preferredRegisterLabel: 'consistent-thai-polite-particle',
    conflictingRegisterLabel: 'mixed-khrap-kha-particle',
    promptRule:
      'Keep one consistent Thai polite ending particle ("ครับ" OR "ค่ะ") for the single KOL across all 4 slots; never mix both.',
    primaryPattern: /ครับ/,
    secondaryPattern: /ค่ะ/,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /ตะขอเว็บ/, sample: 'ตะขอเว็บ' },
    ],
  },
  hi: {
    locale: 'hi',
    preferredRegisterLabel: 'respectful-aap',
    conflictingRegisterLabel: 'abrupt-tu',
    promptRule:
      'Keep consistent respectful Hindi address ("आप") across all slots; never mix abrupt "तू".',
    primaryPattern: /(?<![\p{L}\p{M}\p{N}_])आप(?![\p{L}\p{M}\p{N}_])/u,
    secondaryPattern: /(?<![\p{L}\p{M}\p{N}_])तू(?![\p{L}\p{M}\p{N}_])/u,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /वेब\s*हुक\s*कांटा/u, sample: 'वेब हुक कांटा' },
    ],
  },
  zh: {
    locale: 'zh',
    preferredRegisterLabel: 'peer-ni',
    conflictingRegisterLabel: 'formal-nin',
    promptRule:
      'Keep consistent Mandarin creator address ("你") across all slots; never mix formal "您" mid-pack.',
    primaryPattern: /你/,
    secondaryPattern: /您/,
    bannedMistranslations: [
      { expectedTerm: 'Webhook', pattern: /网络钩子/, sample: '网络钩子' },
      { expectedTerm: 'API Key', pattern: /應用程式介面金鑰/, sample: '應用程式介面金鑰' },
    ],
  },
};

export interface BuildSaasRegisterPromptLockInput {
  locale: unknown;
  brandName: string;
  customImmutableTerms?: readonly string[];
}

export function buildSaasGlossaryAndRegisterPromptLock(
  input: BuildSaasRegisterPromptLockInput,
): string {
  const locale = normalizeGlobalVideoLocale(input.locale, 'en');
  const spec = LOCALE_REGISTER_SPECS[locale];
  const brand = input.brandName.trim();
  const terms = Array.from(
    new Set([
      ...(brand ? [brand] : []),
      ...DEFAULT_IMMUTABLE_SAAS_UI_TERMS,
      ...(input.customImmutableTerms ?? []).map((t) => t.trim()).filter(Boolean),
    ]),
  );
  return [
    `[SaaS Register & UI-Term Lock (${locale})]`,
    spec.promptRule,
    `Keep exact English B2B SaaS UI terms and brand verbatim (never literally translate): ${terms.join(', ')}.`,
  ].join(' ');
}

export interface SlotTranscriptInput {
  slotId: string;
  text: string;
}

export interface MistranslatedUiTermFinding {
  slotId: string;
  mistranslation: string;
  expectedTerm: string;
}

export interface SaasTermAndRegisterAuditInput {
  locale: unknown;
  brandName: string;
  slotTranscripts: readonly SlotTranscriptInput[];
  customImmutableTerms?: readonly string[];
}

export interface SaasTermAndRegisterAuditResult {
  passed: boolean;
  locale: GlobalVideoLocale;
  registerLock: string;
  registerDriftDetected: boolean;
  detectedRegisters: string[];
  conflictingSlots: string[];
  mistranslatedUiTerms: MistranslatedUiTermFinding[];
  preservedUiTerms: string[];
  brandPreserved: boolean;
  promptLockDirective: string;
}

function collectMistranslationsForSlot(
  slotId: string,
  text: string,
  rules: readonly MistranslationRule[],
): MistranslatedUiTermFinding[] {
  const findings: MistranslatedUiTermFinding[] = [];
  for (const rule of rules) {
    const match = text.match(rule.pattern);
    if (match) {
      findings.push({
        slotId,
        mistranslation: match[0],
        expectedTerm: rule.expectedTerm,
      });
    }
  }
  return findings;
}

function findPreservedUiTerms(
  combinedText: string,
  customImmutableTerms?: readonly string[],
): string[] {
  const allTerms = Array.from(
    new Set([
      ...DEFAULT_IMMUTABLE_SAAS_UI_TERMS,
      ...(customImmutableTerms ?? []).map((t) => t.trim()).filter(Boolean),
    ]),
  );
  return allTerms.filter((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, 'i').test(combinedText);
  });
}

export function auditSaasTermAndRegisterConsistency(
  input: SaasTermAndRegisterAuditInput,
): SaasTermAndRegisterAuditResult {
  const locale = normalizeGlobalVideoLocale(input.locale, 'en');
  const spec = LOCALE_REGISTER_SPECS[locale];
  const promptLockDirective = buildSaasGlossaryAndRegisterPromptLock({
    locale,
    brandName: input.brandName,
    customImmutableTerms: input.customImmutableTerms,
  });

  const primarySlots: string[] = [];
  const secondarySlots: string[] = [];
  const mistranslatedUiTerms: MistranslatedUiTermFinding[] = [];
  const combinedTextParts: string[] = [];

  for (const slot of input.slotTranscripts) {
    const text = typeof slot.text === 'string' ? slot.text.normalize('NFC') : '';
    combinedTextParts.push(text);
    if (spec.primaryPattern.test(text)) primarySlots.push(slot.slotId);
    if (spec.secondaryPattern.test(text)) secondarySlots.push(slot.slotId);
    mistranslatedUiTerms.push(
      ...collectMistranslationsForSlot(slot.slotId, text, spec.bannedMistranslations),
    );
  }

  const detectedRegisters: string[] = [];
  if (primarySlots.length > 0) detectedRegisters.push(spec.preferredRegisterLabel);
  if (secondarySlots.length > 0) detectedRegisters.push(spec.conflictingRegisterLabel);

  const registerDriftDetected = primarySlots.length > 0 && secondarySlots.length > 0;
  const conflictingSlots = registerDriftDetected ? Array.from(new Set(secondarySlots)) : [];
  const combinedText = combinedTextParts.join('\n');
  const preservedUiTerms = findPreservedUiTerms(combinedText, input.customImmutableTerms);
  const brandTrimmed = input.brandName.trim();
  const brandPreserved =
    !brandTrimmed || combinedText.toLowerCase().includes(brandTrimmed.toLowerCase());
  const passed = !registerDriftDetected && mistranslatedUiTerms.length === 0;

  return {
    passed,
    locale,
    registerLock: spec.preferredRegisterLabel,
    registerDriftDetected,
    detectedRegisters,
    conflictingSlots,
    mistranslatedUiTerms,
    preservedUiTerms,
    brandPreserved,
    promptLockDirective,
  };
}
