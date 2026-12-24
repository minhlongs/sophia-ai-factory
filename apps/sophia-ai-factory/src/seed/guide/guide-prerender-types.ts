/**
 * guide-prerender-types.ts
 * Types for the Backend-Truth Pre-Render Scenario Playbook, 14-Field Studio Contract,
 * and 7-Gate Backend Execution Reference.
 * Layer: seed/guide
 */

export interface GuideBilingualText {
  readonly vi: string;
  readonly en: string;
}

export interface GuideScenarioPrerequisite {
  readonly item: GuideBilingualText;
  readonly status: 'required' | 'optional' | 'leave-blank';
  readonly location: string;
}

export interface GuideScenarioFieldPreset {
  readonly fieldKey: string;
  readonly value: string;
  readonly note: GuideBilingualText;
}

export interface GuideScenarioCta {
  readonly label: GuideBilingualText;
  readonly href: string;
}

export interface GuidePrerenderScenario {
  readonly id:
    | 'scenario-1-newbie-1key'
    | 'scenario-2-custom-saas-mieu-toan'
    | 'scenario-3-crypto-jurisdiction'
    | 'scenario-4-persona-motion-pro-ladder'
    | 'scenario-5-fleet-triad-r2-s2s';
  readonly stepNumber: string;
  readonly shortTab: GuideBilingualText;
  readonly badge: GuideBilingualText;
  readonly title: GuideBilingualText;
  readonly profile: GuideBilingualText;
  readonly costSummary: GuideBilingualText;
  readonly prerequisites: readonly GuideScenarioPrerequisite[];
  readonly studioFields: readonly GuideScenarioFieldPreset[];
  readonly beTrace: readonly GuideBilingualText[];
  readonly expectedOutput: GuideBilingualText;
  readonly ctas: readonly GuideScenarioCta[];
}

export interface GuideStudioFieldContract {
  readonly order: number;
  readonly fieldKey: string;
  readonly uiLabel: GuideBilingualText;
  readonly required: 'mandatory' | 'conditional' | 'optional';
  readonly backendRule: GuideBilingualText;
  readonly validExample: string;
  readonly errorCodeAndFix: GuideBilingualText;
}

export interface GuideBeExecutionGate {
  readonly step: number;
  readonly gateName: GuideBilingualText;
  readonly cost: string;
  readonly sourceRef: string;
  readonly guardRule: GuideBilingualText;
  readonly passState: GuideBilingualText;
  readonly failCodeAndFix: GuideBilingualText;
}
