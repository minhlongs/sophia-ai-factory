/**
 * Video Audio & 4-Tier BYOK Voice Router Barrel Export
 *
 * Layer: tree (imports seed + relative modules only)
 * @module tree/video/audio
 */

export {
  CARTESIA_SONIC_36_MODEL,
  CARTESIA_TTS_BYTES_ENDPOINT,
  FISH_AUDIO_S3_PRO_MODEL,
  FISH_AUDIO_TTS_ENDPOINT,
  selectOptimalByokVoiceTier,
  trimAudioFirstSilenceWindow,
  type ByokAudioBytesOutput,
  type ByokVoiceClientError,
  type ByokVoiceKeyAvailability,
  type ByokVoiceTier,
  type ByokVoiceTierDecision,
  type ByokVoiceUseCase,
  type CartesiaSonic36PreviewInput,
  type FishAudioS3ProInput,
  type SelectOptimalByokVoiceTierInput,
  type TrimSilenceOptions,
  type TrimSilenceResult,
} from './byok-voice-tier-router';
