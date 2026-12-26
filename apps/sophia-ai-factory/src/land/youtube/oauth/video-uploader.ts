import {
  shouldAllowRequest,
  recordSuccess,
  recordFailure,
} from '@/seed/security/circuit-breaker';
import { fetchSafeBoundedBlob } from '@/seed/security/safe-bounded-fetch';
import { classifyError } from '@/seed/types/failure-kind';
import {
  assertYouTubeProvenanceAllowed,
  isProvenanceBlockedError,
  resolveSyntheticMediaDisclosure,
} from '@/tree/publishing/synthetic-media-disclosure';
import {
  YOUTUBE_PLAYLIST_ITEMS_URL,
  YOUTUBE_THUMBNAILS_UPLOAD_URL,
  YOUTUBE_UPLOAD_URL,
  type UploadVideoDetailedResult,
  type UploadVideoParams,
  type YouTubePrivacyStatus,
} from './types';
import { assertOk } from './credentials';

const YOUTUBE_MAX_TITLE_LENGTH = 100;
const YOUTUBE_MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;
const POST_UPLOAD_STEP_TIMEOUT_MS = 15_000;

function sanitizeYouTubeText(value: string): string {
  return value.replace(/[<>]/g, '');
}

function resolveThumbnailContentType(blobType: string, rawUrl: string): 'image/png' | 'image/jpeg' {
  const normalized = blobType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';
  if (normalized === 'image/png') return 'image/png';
  if (normalized && normalized !== 'application/octet-stream') {
    throw new Error(`Unsupported thumbnail Content-Type: ${normalized}`);
  }
  const parsed = new URL(rawUrl);
  return /\.jpe?g$/i.test(parsed.pathname) ? 'image/jpeg' : 'image/png';
}

async function applyCustomThumbnail(
  videoId: string,
  thumbnailUrl: string,
  accessToken: string,
  warnings: string[],
): Promise<boolean> {
  try {
    const { blob, byteLength } = await fetchSafeBoundedBlob(thumbnailUrl, {
      maxBytes: YOUTUBE_MAX_THUMBNAIL_BYTES,
      timeoutMs: POST_UPLOAD_STEP_TIMEOUT_MS,
    });
    if (byteLength <= 0) {
      warnings.push('YouTube thumbnail payload is empty (0 bytes)');
      return false;
    }
    const contentType = resolveThumbnailContentType(blob.type, thumbnailUrl);
    const uploadRes = await fetch(
      `${YOUTUBE_THUMBNAILS_UPLOAD_URL}?videoId=${encodeURIComponent(videoId)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': contentType,
        },
        body: blob,
        signal: AbortSignal.timeout(POST_UPLOAD_STEP_TIMEOUT_MS),
      },
    );
    if (!uploadRes.ok) {
      const errBody = await uploadRes.text().catch(() => '');
      warnings.push(
        `YouTube thumbnails.set HTTP ${uploadRes.status}${errBody ? `: ${errBody.slice(0, 200)}` : ''}`,
      );
      return false;
    }
    return true;
  } catch (error) {
    warnings.push(
      `YouTube thumbnails.set failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
}

async function addVideoToPlaylist(
  videoId: string,
  playlistId: string,
  accessToken: string,
  warnings: string[],
): Promise<boolean> {
  try {
    const res = await fetch(`${YOUTUBE_PLAYLIST_ITEMS_URL}?part=snippet`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        snippet: {
          playlistId,
          resourceId: { kind: 'youtube#video', videoId },
        },
      }),
      signal: AbortSignal.timeout(POST_UPLOAD_STEP_TIMEOUT_MS),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      warnings.push(
        `YouTube playlistItems.insert HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 200)}` : ''}`,
      );
      return false;
    }
    return true;
  } catch (error) {
    warnings.push(
      `YouTube playlistItems.insert failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
}

/**
 * Upload a video via Official YouTube Data API v3 resumable upload with optional
 * scheduled publishAt, custom thumbnail (thumbnails.set), and playlist binding.
 * Post-upload thumbnail/playlist failures are non-fatal and recorded in `warnings`.
 */
export async function uploadVideoWithDetails(
  params: UploadVideoParams,
): Promise<UploadVideoDetailedResult> {
  const disclosure = resolveSyntheticMediaDisclosure({
    provenance: params.provenance,
    defaultContainsSyntheticMedia: params.containsSyntheticMedia ?? true,
  });
  assertYouTubeProvenanceAllowed(disclosure);

  let effectivePrivacyStatus: YouTubePrivacyStatus = params.privacyStatus ?? 'public';
  let normalizedPublishAtIso: string | undefined;
  if (params.publishAtIso !== undefined) {
    const parsedMs = Date.parse(params.publishAtIso);
    if (!Number.isFinite(parsedMs) || parsedMs <= Date.now()) {
      throw new Error(`Invalid or non-future YouTube publishAtIso timestamp: ${params.publishAtIso}`);
    }
    effectivePrivacyStatus = 'private';
    normalizedPublishAtIso = new Date(parsedMs).toISOString();
  }

  if (!shouldAllowRequest('youtube')) {
    throw new Error('Circuit open for youtube — upload blocked');
  }

  let videoId: string;
  try {
    const { accessToken, videoUrl, tags } = params;
    const sanitizedTitle = Array.from(sanitizeYouTubeText(params.title))
      .slice(0, YOUTUBE_MAX_TITLE_LENGTH)
      .join('');
    const sanitizedDescription = sanitizeYouTubeText(params.description);

    const videoRes = await fetch(videoUrl);
    await assertOk(videoRes, 'Video source fetch');
    const videoBlob = await videoRes.blob();
    const contentType = videoRes.headers.get('content-type') ?? 'video/mp4';

    const statusPayload: Record<string, unknown> = {
      privacyStatus: effectivePrivacyStatus,
      containsSyntheticMedia: disclosure.containsSyntheticMedia,
    };
    if (normalizedPublishAtIso) {
      statusPayload.publishAt = normalizedPublishAtIso;
    }

    const metadata = {
      snippet: { title: sanitizedTitle, description: sanitizedDescription, tags, categoryId: '22' },
      status: statusPayload,
    };

    const initRes = await fetch(
      `${YOUTUBE_UPLOAD_URL}?uploadType=resumable&part=snippet,status`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': contentType,
          'X-Upload-Content-Length': String(videoBlob.size),
        },
        body: JSON.stringify(metadata),
      },
    );
    await assertOk(initRes, 'YouTube upload initiation');

    const uploadUri = initRes.headers.get('Location');
    if (!uploadUri) throw new Error('YouTube did not return a resumable upload URI');

    const uploadRes = await fetch(uploadUri, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(videoBlob.size),
      },
      body: videoBlob,
    });
    await assertOk(uploadRes, 'YouTube video upload');

    const result = (await uploadRes.json()) as { id: string };
    videoId = result.id;
    recordSuccess('youtube');
  } catch (error) {
    if (!isProvenanceBlockedError(error)) {
      recordFailure('youtube', classifyError(error));
    }
    throw error;
  }

  const warnings: string[] = [];
  const thumbnailApplied = params.thumbnailUrl
    ? await applyCustomThumbnail(videoId, params.thumbnailUrl, params.accessToken, warnings)
    : false;
  const playlistAdded = params.playlistId
    ? await addVideoToPlaylist(videoId, params.playlistId, params.accessToken, warnings)
    : false;

  return {
    videoId,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    effectivePrivacyStatus,
    ...(normalizedPublishAtIso ? { publishAtIso: normalizedPublishAtIso } : {}),
    thumbnailApplied,
    playlistAdded,
    warnings,
  };
}

/** Upload a video via resumable upload and return the YouTube watch URL */
export async function uploadVideo(params: UploadVideoParams): Promise<string> {
  const result = await uploadVideoWithDetails(params);
  return result.watchUrl;
}
