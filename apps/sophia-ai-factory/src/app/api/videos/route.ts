import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserOrOpenclawBearer } from "@/seed/auth/openclaw-token";
import { createServerClient, getD1 } from "@/seed/db/client";
import { resolveOrgId } from "@/seed/auth/resolve-org-id";
import { isInvalidTenantId } from "@/tree/queue/scheduler/job-lookup-cancel";
import { readWorkspaceVideoHistory } from "@/tree/video/history/workspace-video-history-reader";

const FORBIDDEN_TENANT_QUERY_PARAMS = new Set([
  "tenantid",
  "tenant_id",
  "orgid",
  "org_id",
  "orgidoverride",
  "tenantidoverride",
]);

function hasManipulatedTenantParam(url: URL): boolean {
  for (const key of url.searchParams.keys()) {
    if (FORBIDDEN_TENANT_QUERY_PARAMS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

const MAX_MERGED_FETCH_WINDOW = 200;

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(500).default(0),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url, "http://localhost");
    if (hasManipulatedTenantParam(url)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const user = await getCurrentUserOrOpenclawBearer(req.headers);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = createServerClient();
    const orgId = await resolveOrgId(user.id, db);
    if (isInvalidTenantId(orgId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parsed = listQuerySchema.safeParse({
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { limit, offset } = parsed.data;
    const fetchWindow = Math.min(offset + limit, MAX_MERGED_FETCH_WINDOW);
    const { data, error } = await db
      .from("videos")
      .select(
        "id, title, status, video_url, thumbnail_url, duration_sec, heygen_job_id, r2_key, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(0, fetchWindow - 1);

    if (error) {
      return NextResponse.json(
        { error: "Failed to list videos" },
        { status: 500 }
      );
    }

    // Prefer R2_PUBLIC_BASE_URL (full URL); fall back to R2_PUBLIC_HOSTNAME
    // (hostname-only, used by the AI-prompt Inngest pipeline). Either env
    // produces stable public URLs that outlive HeyGen CDN signed links.
    const r2BaseRaw = process.env.R2_PUBLIC_BASE_URL
      ?? (process.env.R2_PUBLIC_HOSTNAME ? `https://${process.env.R2_PUBLIC_HOSTNAME}` : null);
    const r2Base = r2BaseRaw?.replace(/\/$/, '') ?? null;
    const legacyVideos: Array<Record<string, unknown>> = (data ?? []).map((v: Record<string, unknown>) => {
      const resolvedUrl = r2Base && v.r2_key ? `${r2Base}/${v.r2_key}` : v.video_url;
      return { ...v, video_url: resolvedUrl, source: "video_studio" };
    });

    let sunTzuVideos: Array<Record<string, unknown>> = [];
    try {
      if (typeof getD1 === "function") {
        const d1 = await getD1();
        if (d1) {
          const history = await readWorkspaceVideoHistory(d1, user.id, {
            limit: fetchWindow,
            onlyWithVideo: true,
          });
          sunTzuVideos = history.map((item) => ({
            id: item.artifactId ?? item.runId,
            title: item.title,
            status: "completed",
            display_status: item.displayStatus,
            video_url: item.videoUrl,
            thumbnail_url: null,
            duration_sec: item.durationSec,
            byte_size: item.byteSize,
            campaign_id: item.campaignId,
            affiliate_target_url: item.affiliateTargetUrl,
            heygen_job_id: null,
            r2_key: null,
            created_at: new Date(item.verifiedAtMs ?? item.updatedAtMs).toISOString(),
            source: item.originSource === "zai_cli" ? "zai_cli" : "niche_studio",
          }));
        }
      }
    } catch {
      sunTzuVideos = [];
    }

    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();
    const combined = [...sunTzuVideos, ...legacyVideos].filter((v) => {
      const id = typeof v.id === "string" ? v.id : "";
      const videoUrl = typeof v.video_url === "string" ? v.video_url : "";
      if (id && seenIds.has(id)) return false;
      if (videoUrl && seenUrls.has(videoUrl)) return false;
      if (id) seenIds.add(id);
      if (videoUrl) seenUrls.add(videoUrl);
      return true;
    });

    combined.sort((a, b) => {
      const timeA = typeof a.created_at === "number"
        ? a.created_at
        : Date.parse(String(a.created_at ?? "")) || 0;
      const timeB = typeof b.created_at === "number"
        ? b.created_at
        : Date.parse(String(b.created_at ?? "")) || 0;
      return timeB - timeA;
    });

    const videos = combined.slice(offset, offset + limit);

    return NextResponse.json({
      videos,
      pagination: { limit, offset, count: videos.length },
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
