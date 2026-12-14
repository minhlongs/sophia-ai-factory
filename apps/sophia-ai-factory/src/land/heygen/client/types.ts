export const HEYGEN_API_URL = "https://api.heygen.com/v3";
export const HEYGEN_V1_STATUS_URL = "https://api.heygen.com/v3/videos";

export interface HeyGenAvatar {
  avatar_id: string;
  name: string;
  preview_image_url: string;
  gender: string;
}

export interface HeyGenVoice {
  voice_id: string;
  name: string;
  gender: string;
  language: string;
  preview_audio: string;
}

export interface HeyGenVideoStatus {
  status: "processing" | "completed" | "failed" | "pending";
  video_url?: string;
  thumbnail_url?: string;
  duration?: number;
  error?: string;
  id: string;
}

export interface HeyGenVideoStatusResponse {
  data?: {
    status?: HeyGenVideoStatus['status'];
    video_url?: string;
    thumbnail_url?: string;
    duration?: number;
    error?: string | { message?: string };
  };
}

export interface HeyGenCreateVideoParams {
  avatarId: string;
  voiceId: string;
  script: string;
  title?: string;
}

export function buildCreateVideoPayload(params: HeyGenCreateVideoParams) {
  return {
    type: 'avatar',
    avatar_id: params.avatarId,
    voice_id: params.voiceId,
    script: params.script,
    resolution: '1080p',
    aspect_ratio: '16:9',
    ...(params.title ? { title: params.title } : {}),
  };
}
