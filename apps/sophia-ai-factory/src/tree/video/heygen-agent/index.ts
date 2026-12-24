/**
 * HeyGen v3 Video Agent (Hyperframes) domain barrel.
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent
 */

export {
  HEYGEN_API_ORIGIN,
  assertHeyGenApiUrl,
  fetchHeyGenApi,
  resolveHeyGenBreakerKeyRef,
  shouldTripHeyGenBreaker,
  type HeyGenAgentError,
  type HeyGenAgentErrorCode,
} from './heygen-agent-types';

export {
  fetchBestModernTechUgcLook,
  isTruePortrait9x16Look,
  scoreModernTechUgcLook,
  type FetchBestModernTechUgcLookParams,
  type HeyGenPublicLookCandidate,
  type RankedHeyGenLook,
} from './heygen-ugc-casting-scorer';

export {
  compileHeyGenHyperframesPrompt,
  type HeyGenHyperframesPromptInput,
} from './heygen-hyperframes-prompt-compiler';

export {
  listHeyGenVideoAgentStyles,
  pollHeyGenVideoAgentOnce,
  submitHeyGenVideoAgentJob,
  type HeyGenVideoAgentPollResult,
  type HeyGenVideoAgentStyleItem,
  type HeyGenVideoAgentSubmission,
  type ListHeyGenVideoAgentStylesParams,
  type PollHeyGenVideoAgentOnceParams,
  type SubmitHeyGenVideoAgentJobParams,
} from './heygen-video-agent-client';
