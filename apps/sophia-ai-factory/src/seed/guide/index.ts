/**
 * Barrel export for guide catalog and backend pillars.
 * Layer: seed/guide
 */

export type { BackendPillar, PipelineStage } from './guide-backend-pillars';
export { GUIDE_BACKEND_STATS, GUIDE_PIPELINE_STAGES } from './guide-backend-catalog';
export { GUIDE_BACKEND_PILLARS } from './guide-backend-pillars-data';
export type { GuideActiveTarget, GuidePillarNumber, GuideStageStep } from './guide-hash-codec';
export { formatGuideHash, GUIDE_PILLAR_ALIASES, parseGuideHash, stepGuideTarget } from './guide-hash-codec';
export type { GuideCircuitWire, GuidePillarCoord, GuideStationCoord } from './guide-circuit-topology';
export { GUIDE_CIRCUIT_WIRES, GUIDE_SVG_CHIPS, GUIDE_SVG_COORDS, GUIDE_SVG_STATIONS, crossPeer } from './guide-circuit-topology';
export type {
  GuideBeExecutionGate,
  GuideBilingualText,
  GuidePrerenderScenario,
  GuideScenarioCta,
  GuideScenarioFieldPreset,
  GuideScenarioPrerequisite,
  GuideStudioFieldContract,
} from './guide-prerender-scenarios';
export {
  GUIDE_BE_EXECUTION_GATES,
  GUIDE_PRERENDER_SCENARIOS,
  GUIDE_STUDIO_FIELD_CONTRACTS,
} from './guide-prerender-scenarios';
