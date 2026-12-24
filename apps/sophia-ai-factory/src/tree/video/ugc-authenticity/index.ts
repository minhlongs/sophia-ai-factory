/**
 * UGC Authenticity Module — De-AI Script Writer & Conversational Voice Matcher
 *
 * Layer: tree (domain reusable logic)
 * @module tree/video/ugc-authenticity
 */

export {
  synthesizeHumanUgcScriptWithByokLlm,
  clearUgcScriptSynthesisCache,
  OPENROUTER_UGC_MODEL_WATERFALL,
  ANTHROPIC_UGC_MODEL,
  type SynthesizeHumanUgcScriptParams,
} from './llm-ugc-script-writer';

export {
  buildAntiSlopDirectorSystemPrompt,
  buildUgcUserPrompt,
  parseLlmUgcScenesJson,
  mapLlmScenesToCampaignScript,
  type ParsedLlmScene,
} from './llm-ugc-prompt-builder';

export {
  AI_SLOP_CLICHE_PATTERNS,
  containsAiSlopCliche,
  pickNaturalUgcTemplate,
  buildNaturalSceneNarration,
  type NaturalUgcTemplate,
} from './ugc-natural-templates';

export {
  isTextCompatibleWithLocale,
  hasConsecutiveAsciiEnglishWords,
  countAsciiEnglishWords,
} from './locale-language-purity';

export {
  ELEVENLABS_VOICE_ID_PATTERN,
  OVERUSED_STOCK_VOICE_IDS,
  scoreConversationalUgcVoice,
  resolveMatchedConversationalVoiceId,
  getPresetElevenLabsVoiceId,
  clearElevenLabsVoiceMatchCache,
  type ElevenLabsVoiceLabels,
  type ElevenLabsVoiceRecord,
  type ScoreConversationalVoiceParams,
  type ResolveMatchedVoiceParams,
} from './elevenlabs-voice-matcher';
