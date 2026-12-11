import { NextResponse } from "next/server";
import { ServiceFactory } from "@/land/services/factory";
import { downloadAndStore } from "@/land/video/storage/video-storage-service";
import { getCurrentUser } from "@/seed/auth/better-auth-session";
import { createServerClient } from "@/seed/db/client";
import { isSafePublicHttpsUrl } from "@/seed/security/public-url-ssrf-guard";
import { logger } from "@/seed/utils/logger-utility";

interface HeygenStatus {
  status?: string;
  video_url?: string | null;
  thumbnail_url?: string | null;
  duration?: number | null;
  error?: string | null;
}

interface StatusResponse {
  status: string | undefined;
  video_url: string | null;
  thumbnail_url: string | null;
  duration_sec: number | null;
  error: string | null;
}

const TERMINAL = new Set(["completed", "failed"]);

async function mirrorVideoBestEffort(
  videoUrl: string,
  userId: string,
  heygenJobId: string,
): Promise<{ videoUrl: string | null; r2Key: string | null }> {
  if (!isSafePublicHttpsUrl(videoUrl)) {
    logger.warn("[status] Rejected unsafe non-public-HTTPS provider video URL", {
      heygenJobId,
      userId,
    });
    return { videoUrl: null, r2Key: null };
  }
  try {
    const stored = await downloadAndStore(
      videoUrl,
      heygenJobId,
      `videos/${userId}/${heygenJobId}.mp4`,
    );
    return {
      videoUrl: stored.permanentUrl || videoUrl,
      r2Key: stored.path || null,
    };
  } catch (mirrorErr) {
    logger.error(
      "[status] Best-effort R2 mirror failed — preserving validated HeyGen URL",
      mirrorErr instanceof Error ? mirrorErr : undefined,
      { heygenJobId, userId },
    );
    return { videoUrl, r2Key: null };
  }
}

async function persistTerminalVideoStatus(
  db: ReturnType<typeof createServerClient>,
  id: string,
  userId: string,
  effectiveStatus: string,
  response: StatusResponse,
  r2Key: string | null,
): Promise<void> {
  try {
    await db
      .from("videos")
      .update({
        status: effectiveStatus,
        video_url: response.video_url,
        thumbnail_url: response.thumbnail_url,
        duration_sec: response.duration_sec,
        error: response.error,
        ...(r2Key ? { r2_key: r2Key } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("heygen_job_id", id)
      .eq("user_id", userId);
    logger.info(
      "[status] Terminal state persisted to D1",
      { heygenJobId: id, status: effectiveStatus, userId, mirroredToR2: Boolean(r2Key) }
    );
  } catch (dbErr) {
    // Log but don't fail the request — client still gets the status.
    logger.error(
      "[status] D1 UPDATE failed for terminal state",
      dbErr instanceof Error ? dbErr : undefined,
      { heygenJobId: id, status: effectiveStatus, userId }
    );
  }
}

async function resolveCompletedVideoMirror(params: {
  effectiveStatus: string | undefined;
  rawVideoUrl: string | null;
  existingR2Key: string | null;
  existingVideoUrl: string | null;
  userId: string;
  heygenJobId: string;
}): Promise<{ videoUrl: string | null; r2Key: string | null }> {
  const { effectiveStatus, rawVideoUrl, existingR2Key, existingVideoUrl, userId, heygenJobId } = params;
  if (effectiveStatus !== "completed") {
    return { videoUrl: rawVideoUrl, r2Key: existingR2Key };
  }
  if (existingR2Key && existingVideoUrl) {
    return { videoUrl: existingVideoUrl, r2Key: existingR2Key };
  }
  if (!rawVideoUrl) {
    return { videoUrl: null, r2Key: existingR2Key };
  }
  return mirrorVideoBestEffort(rawVideoUrl, userId, heygenJobId);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { error: "Video ID is required" },
        { status: 400 }
      );
    }

    const db = createServerClient();
    const { data: ownership } = await db
      .from("videos")
      .select("user_id, r2_key, video_url")
      .eq("heygen_job_id", id)
      .maybeSingle();

    // F31a: Fail closed (404) when no D1 ownership row exists or caller is not the owner.
    const row = ownership as { user_id?: string; r2_key?: string | null; video_url?: string | null } | null;
    const owner = row?.user_id;
    if (!owner || owner !== user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const existingR2Key = typeof row?.r2_key === "string" && row.r2_key.trim() ? row.r2_key : null;
    const existingVideoUrl = typeof row?.video_url === "string" && row.video_url.trim() ? row.video_url : null;

    const videoService = await ServiceFactory.getVideoService(user.id);
    const raw = (await videoService.getVideoStatus(id)) as HeygenStatus;

    // Coerce HeyGen error responses to terminal 'failed' status before persisting.
    const effectiveStatus =
      raw?.error && raw.status && !TERMINAL.has(raw.status)
        ? "failed"
        : raw?.status;

    const mirrored = await resolveCompletedVideoMirror({
      effectiveStatus,
      rawVideoUrl: raw?.video_url ?? null,
      existingR2Key,
      existingVideoUrl,
      userId: user.id,
      heygenJobId: id,
    });
    const finalVideoUrl = mirrored.videoUrl;
    const mirroredR2Key = mirrored.r2Key;

    const response: StatusResponse = {
      status: effectiveStatus,
      video_url: finalVideoUrl,
      thumbnail_url: raw?.thumbnail_url ?? null,
      duration_sec:
        typeof raw?.duration === "number" ? raw.duration : null,
      error: raw?.error ?? null,
    };

    if (effectiveStatus && TERMINAL.has(effectiveStatus)) {
      await persistTerminalVideoStatus(db, id, user.id, effectiveStatus, response, mirroredR2Key);
    }

    return NextResponse.json(response);
  } catch (err) {
    logger.error("[status] Unhandled error", err instanceof Error ? err : undefined);
    return NextResponse.json(
      { error: "Failed to fetch video status" },
      { status: 500 }
    );
  }
}
