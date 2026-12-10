/**
 * Viral Hook Generator input form (niche, archetype, topic, submit)
 *
 * Layer: Forest (UI components & coordinators)
 *
 * @module forest/growth/viral-funnel/hook-generator-form
 */

import React from 'react';
import type { ViralNiche, HookArchetype } from '@/seed/types/growth';

export interface HookGeneratorFormProps {
  isVi: boolean;
  genNiche: ViralNiche;
  setGenNiche: (niche: ViralNiche) => void;
  genArchetype: HookArchetype;
  setGenArchetype: (archetype: HookArchetype) => void;
  genTopic: string;
  setGenTopic: (topic: string) => void;
  isGenerating: boolean;
  handleGenerateHooks: () => Promise<void>;
}

const FIELD_CLASS =
  'w-full px-3 py-2 rounded-lg text-sm bg-neutral-800 border border-neutral-700 text-white focus:outline-none focus:ring-1 focus:ring-emerald-500';
const LABEL_CLASS = 'block text-xs font-medium text-neutral-400 mb-1.5';

const HOOK_FORM_COPY = {
  vi: {
    targetNiche: 'Lĩnh Vực Mục Tiêu',
    nicheAiAutomation: 'Tự Động Hóa AI',
    nicheEcommerce: 'Thương Mại Điện Tử',
    nicheSolopreneur: 'Kinh Doanh Độc Lập',
    hookArchetype: 'Loại Hook (Tâm Lý)',
    archetypeCuriosityGap: 'Khoảng Trống Tò Mò',
    archetypeShockStat: 'Số Liệu Gây Sốc',
    archetypeDirectQuestion: 'Câu Hỏi Trực Diện',
    archetypeProblemSolution: 'Đảo Ngược Vấn Đề',
    archetypeContrarian: 'Quan Điểm Ngược Dòng',
    topicLabel: 'Chủ Đề Hoặc Ưu Đãi',
    topicPlaceholder: 'Ví dụ: Khóa học AI 1 người...',
    generating: 'Đang Tạo...',
    generate: 'Tạo Biến Thể Hook',
  },
  en: {
    targetNiche: 'Target Niche',
    nicheAiAutomation: 'AI Automation',
    nicheEcommerce: 'E-commerce',
    nicheSolopreneur: 'Solopreneur',
    hookArchetype: 'Hook Archetype',
    archetypeCuriosityGap: 'Curiosity Gap',
    archetypeShockStat: 'Shocking Stat',
    archetypeDirectQuestion: 'Direct Question',
    archetypeProblemSolution: 'Problem-Solution',
    archetypeContrarian: 'Contrarian',
    topicLabel: 'Custom Topic / Offer',
    topicPlaceholder: 'e.g. 1-person AI stack...',
    generating: 'Generating...',
    generate: 'Generate Hook Variants',
  },
} as const;

export function HookGeneratorForm({
  isVi,
  genNiche,
  setGenNiche,
  genArchetype,
  setGenArchetype,
  genTopic,
  setGenTopic,
  isGenerating,
  handleGenerateHooks,
}: HookGeneratorFormProps) {
  const copy = isVi ? HOOK_FORM_COPY.vi : HOOK_FORM_COPY.en;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className={LABEL_CLASS}>{copy.targetNiche}</label>
          <select
            value={genNiche}
            onChange={(e) => setGenNiche(e.target.value as ViralNiche)}
            className={FIELD_CLASS}
          >
            <option value="ai_automation">{copy.nicheAiAutomation}</option>
            <option value="ecommerce">{copy.nicheEcommerce}</option>
            <option value="solopreneur">{copy.nicheSolopreneur}</option>
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>{copy.hookArchetype}</label>
          <select
            value={genArchetype}
            onChange={(e) => setGenArchetype(e.target.value as HookArchetype)}
            className={FIELD_CLASS}
          >
            <option value="curiosity_gap">{copy.archetypeCuriosityGap}</option>
            <option value="shock_stat">{copy.archetypeShockStat}</option>
            <option value="direct_question">{copy.archetypeDirectQuestion}</option>
            <option value="problem_solution">{copy.archetypeProblemSolution}</option>
            <option value="contrarian">{copy.archetypeContrarian}</option>
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>{copy.topicLabel}</label>
          <input
            type="text"
            placeholder={copy.topicPlaceholder}
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
            className={`${FIELD_CLASS} placeholder-neutral-500`}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleGenerateHooks}
          disabled={isGenerating}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
        >
          {isGenerating ? copy.generating : copy.generate}
        </button>
      </div>
    </>
  );
}
