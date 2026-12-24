'use client';

/**
 * Zen Design OS V2.1.0 AI Producer, Enhance Speech (-14 LUFS) & Brand Template Card.
 *
 * Strictly semantic CSS tokens (0 raw hex literals), min-h-[44px] touch targets,
 * bilingual VI/EN copy, and 4-state async persistence feedback.
 *
 * @module components/video-studio/ai-producer-suite/ai-producer-suite-card
 */

import * as React from 'react';
import { saveWorkspaceVideoBrandTemplateAction } from '@/forest/actions/video-brand-template-actions';
import {
  AI_PRODUCER_PRESETS,
  DEFAULT_VIDEO_BRAND_TEMPLATE,
  compileAiProducerDirective,
  getVideoBrandTemplatePreset,
  type AiProducerExecutionPlan,
  type AiProducerPresetId,
  type SpeechEnhanceProfileId,
  type VideoBrandTemplate,
  type VideoBrandTemplatePresetId,
} from '@/tree/video/ai-producer';
import { AI_PRODUCER_SUITE_COPY } from './ai-producer-suite-copy';
import {
  BrandTemplateSection,
  EnhanceSpeechSection,
  ProducerDirectorSection,
  type SaveStatus,
} from './ai-producer-suite-sections';

export interface AiProducerSuiteCardProps {
  readonly locale?: 'vi' | 'en';
  readonly defaultCoupon?: string | null;
  readonly initialBrandTemplate?: VideoBrandTemplate;
  readonly onApplyPlan?: (plan: AiProducerExecutionPlan) => void;
}

export function AiProducerSuiteCard({
  locale = 'vi',
  defaultCoupon = null,
  initialBrandTemplate,
  onApplyPlan,
}: AiProducerSuiteCardProps) {
  const copy = AI_PRODUCER_SUITE_COPY[locale];

  const [directiveText, setDirectiveText] = React.useState<string>(() =>
    locale === 'vi'
      ? AI_PRODUCER_PRESETS.raw_to_viral_polish.promptVi
      : AI_PRODUCER_PRESETS.raw_to_viral_polish.promptEn,
  );
  const [planApplied, setPlanApplied] = React.useState(false);

  const [enhanceSpeechEnabled, setEnhanceSpeechEnabled] = React.useState<boolean>(
    initialBrandTemplate?.defaultEnhanceSpeech ?? DEFAULT_VIDEO_BRAND_TEMPLATE.defaultEnhanceSpeech,
  );
  const [speechProfile, setSpeechProfile] =
    React.useState<SpeechEnhanceProfileId>('studio_podcast_warm');

  const [selectedTemplate, setSelectedTemplate] = React.useState<VideoBrandTemplate>(
    () => initialBrandTemplate ?? { ...DEFAULT_VIDEO_BRAND_TEMPLATE },
  );
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>('idle');
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);

  const compiledPlan = React.useMemo<AiProducerExecutionPlan>(
    () =>
      compileAiProducerDirective({
        directiveText,
        locale,
        defaultCoupon,
        speechEnhanceProfileOverride: speechProfile,
        brandTemplateIdOverride: selectedTemplate.templateId,
      }),
    [defaultCoupon, directiveText, locale, selectedTemplate.templateId, speechProfile],
  );

  const handleSelectRecipe = (presetId: AiProducerPresetId) => {
    const preset = AI_PRODUCER_PRESETS[presetId];
    setDirectiveText(locale === 'vi' ? preset.promptVi : preset.promptEn);
    setSpeechProfile(preset.defaults.speechEnhanceProfile);
    setSelectedTemplate({
      ...getVideoBrandTemplatePreset(preset.defaults.brandTemplateId),
      defaultEnhanceSpeech: enhanceSpeechEnabled,
    });
    setPlanApplied(false);
    setSaveStatus('idle');
    setSaveMessage(null);
  };

  const handleApplyPlan = () => {
    setPlanApplied(true);
    onApplyPlan?.(compiledPlan);
  };

  const handleSelectSpeechProfile = (next: SpeechEnhanceProfileId) => {
    setSpeechProfile(next);
    setPlanApplied(false);
  };

  const handleSelectBrandPreset = (presetId: VideoBrandTemplatePresetId) => {
    const preset = getVideoBrandTemplatePreset(presetId);
    setSelectedTemplate({ ...preset, defaultEnhanceSpeech: enhanceSpeechEnabled });
    setPlanApplied(false);
    setSaveStatus('idle');
    setSaveMessage(null);
  };

  const handleToggleEnhanceSpeech = () => {
    const next = !enhanceSpeechEnabled;
    setEnhanceSpeechEnabled(next);
    setSelectedTemplate((tpl) => ({ ...tpl, defaultEnhanceSpeech: next }));
    setPlanApplied(false);
    setSaveStatus('idle');
    setSaveMessage(null);
  };

  const handleSaveTemplate = async () => {
    setSaveStatus('loading');
    setSaveMessage(null);
    try {
      const result = await saveWorkspaceVideoBrandTemplateAction({
        ...selectedTemplate,
        defaultEnhanceSpeech: enhanceSpeechEnabled,
      });
      if (result.success) {
        if (result.template) setSelectedTemplate(result.template);
        setSaveStatus('success');
        setSaveMessage(copy.saveSuccessMessage);
      } else {
        setSaveStatus('error');
        setSaveMessage(copy.saveErrorMessage);
      }
    } catch {
      setSaveStatus('error');
      setSaveMessage(copy.saveErrorMessage);
    }
  };

  return (
    <section
      aria-label={copy.title}
      className="space-y-5 rounded-2xl border border-border bg-card p-5 text-foreground shadow-sm"
    >
      <header className="space-y-1">
        <h3 className="text-base font-semibold tracking-tight text-foreground">{copy.title}</h3>
        <p className="text-sm text-muted-foreground">{copy.subtitle}</p>
      </header>

      <ProducerDirectorSection
        locale={locale}
        copy={copy}
        directiveText={directiveText}
        planApplied={planApplied}
        compiledPlan={compiledPlan}
        onDirectiveChange={(next) => {
          setDirectiveText(next);
          setPlanApplied(false);
        }}
        onSelectRecipe={handleSelectRecipe}
        onApplyPlan={handleApplyPlan}
      />

      <EnhanceSpeechSection
        copy={copy}
        enabled={enhanceSpeechEnabled}
        profile={speechProfile}
        onToggle={handleToggleEnhanceSpeech}
        onSelectProfile={handleSelectSpeechProfile}
      />

      <BrandTemplateSection
        copy={copy}
        activeTemplateId={selectedTemplate.templateId}
        saveStatus={saveStatus}
        saveMessage={saveMessage}
        onSelectPreset={handleSelectBrandPreset}
        onSave={() => void handleSaveTemplate()}
      />
    </section>
  );
}
