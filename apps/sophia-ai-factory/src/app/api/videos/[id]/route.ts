import { NextResponse } from "next/server";
import { getCurrentUser } from "@/seed/auth/better-auth-session";
import { createServerClient } from "@/seed/db/client";
import { resolveOrgId } from "@/seed/auth/resolve-org-id";
import { isInvalidTenantId } from "@/tree/queue/scheduler/job-lookup-cancel";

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

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const url = new URL(req.url, "http://localhost");
    if (hasManipulatedTenantParam(url)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = createServerClient();
    const orgId = await resolveOrgId(user.id, db);
    if (isInvalidTenantId(orgId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const { data, error } = await db
      .from("videos")
      .select(
        "id, user_id, title, status, video_url, thumbnail_url, duration_sec, heygen_job_id, r2_key, script_request_id, error, created_at, updated_at"
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch video" },
        { status: 500 }
      );
    }
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // F15: Rewrite expiring provider URLs to stable R2 public URL (or private stream route)
    // whenever r2_key is populated, matching GET /api/videos.
    const record = data as Record<string, unknown>;
    const r2BaseRaw =
      process.env.R2_PUBLIC_BASE_URL ??
      (process.env.R2_PUBLIC_HOSTNAME ? `https://${process.env.R2_PUBLIC_HOSTNAME}` : null);
    const r2Base = r2BaseRaw?.replace(/\/$/, "") ?? null;
    const r2Key = typeof record.r2_key === "string" && record.r2_key.trim()
      ? record.r2_key.trim().replace(/^\/+/, "")
      : null;

    const video = r2Key
      ? { ...record, video_url: r2Base ? `${r2Base}/${r2Key}` : `/api/videos/${id}/url` }
      : record;

    return NextResponse.json({ video });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
