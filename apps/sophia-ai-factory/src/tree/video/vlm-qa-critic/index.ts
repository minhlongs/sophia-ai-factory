/**
 * @module tree/video/vlm-qa-critic
 * Public barrel for the 5-Pass Independent Post-Render VLM Visual QA Critic.
 */

export {
  VLM_CRITIC_PASS_ORDER,
  type VlmCriticPassId,
  type VlmCriticMode,
  type VlmTargetPlatform,
  type VlmSceneFrameInput,
  type VlmPassFinding,
  type VlmPassResult,
  type VlmByokConfig,
  type FivePassVlmCriticInput,
  type FivePassVlmCriticReport,
} from './vlm-5pass-critic-types';

export {
  VLM_FIVE_PASS_PROMPT_PACK,
  buildIsolatedPassPrompt,
  type VlmPassPromptSpec,
  type BuiltIsolatedPassPrompt,
} from './vlm-5pass-prompt-pack';

export { runFivePassPostRenderVlmCritic } from './vlm-5pass-visual-critic';
