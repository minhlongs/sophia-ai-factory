/**
 * guide-prerender-scenarios-data.ts
 * Composes all 5 verified Backend-Truth Pre-Render Setup Scenarios.
 * Layer: seed/guide
 */

import type { GuidePrerenderScenario } from './guide-prerender-types';
import { GUIDE_PRERENDER_SCENARIOS_PART1 } from './guide-prerender-scenarios-part1';
import { GUIDE_PRERENDER_SCENARIOS_PART2 } from './guide-prerender-scenarios-part2';
import { GUIDE_PRERENDER_SCENARIOS_PART3 } from './guide-prerender-scenarios-part3';

export const GUIDE_PRERENDER_SCENARIOS: readonly GuidePrerenderScenario[] = [
  ...GUIDE_PRERENDER_SCENARIOS_PART1,
  ...GUIDE_PRERENDER_SCENARIOS_PART2,
  ...GUIDE_PRERENDER_SCENARIOS_PART3,
];
