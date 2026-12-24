import { describe, it, expect, vi, beforeEach } from "vitest";
import { createFakeD1 } from "@/seed/testing/fake-d1-sqlite";
import { GET } from "./route";

vi.mock("@/seed/auth/openclaw-token", () => ({
  getCurrentUserOrOpenclawBearer: vi.fn(),
}));
vi.mock("@/seed/db/client", () => ({
  createServerClient: vi.fn(),
  getD1: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/seed/auth/resolve-org-id", () => ({
  resolveOrgId: vi.fn(),
}));

import { getCurrentUserOrOpenclawBearer } from "@/seed/auth/openclaw-token";
import { createServerClient, getD1 } from "@/seed/db/client";
import { resolveOrgId } from "@/seed/auth/resolve-org-id";

const mockedGetCurrentUser = vi.mocked(getCurrentUserOrOpenclawBearer);
const mockedCreateServerClient = vi.mocked(createServerClient);
const mockedGetD1 = vi.mocked(getD1);
const mockedResolveOrgId = vi.mocked(resolveOrgId);

function buildDbStub(result: { data?: unknown[]; error?: unknown }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue(result),
  };
  return {
    from: vi.fn().mockReturnValue(chain),
  } as unknown as ReturnType<typeof createServerClient>;
}

describe("GET /api/videos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedResolveOrgId.mockResolvedValue("org-1");
  });

  it("401 when no auth", async () => {
    mockedGetCurrentUser.mockResolvedValue(null);
    const res = await GET(new Request("http://localhost/api/videos"));
    expect(res.status).toBe(401);
  });

  it("403 when tenant context cannot be resolved", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "a@b.c",
      full_name: undefined,
      avatar_url: undefined,
      role: "user",
    });
    const stub = buildDbStub({ data: [] });
    mockedCreateServerClient.mockReturnValue(stub);
    mockedResolveOrgId.mockResolvedValueOnce(null);
    const res = await GET(new Request("http://localhost/api/videos"));
    expect(res.status).toBe(403);
    expect(stub.from).not.toHaveBeenCalled();
  });

  it.each(["", "   ", "all", "ALL", "*", "org_*", "all-tenants"])(
    "403 before DB access when resolved tenant is invalid or wildcard (%j)",
    async (badOrg) => {
      mockedGetCurrentUser.mockResolvedValue({
        id: "u1",
        email: "a@b.c",
        full_name: undefined,
        avatar_url: undefined,
        role: "user",
      });
      const stub = buildDbStub({ data: [] });
      mockedCreateServerClient.mockReturnValue(stub);
      mockedResolveOrgId.mockResolvedValueOnce(badOrg);
      const res = await GET(new Request("http://localhost/api/videos"));
      expect(res.status).toBe(403);
      expect(stub.from).not.toHaveBeenCalled();
    }
  );

  it.each([
    "http://localhost/api/videos?tenantId=org-2",
    "http://localhost/api/videos?orgId=org-2",
    "http://localhost/api/videos?org_id=all",
    "http://localhost/api/videos?tenant_id=*",
    "http://localhost/api/videos?orgIdOverride=org-2",
  ])("403 before DB access when request manipulates tenant query param (%s)", async (url) => {
    const res = await GET(new Request(url));
    expect(res.status).toBe(403);
    expect(mockedCreateServerClient).not.toHaveBeenCalled();
  });

  it("400 when limit invalid", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "a@b.c",
      full_name: undefined,
      avatar_url: undefined,
      role: "user",
    });
    const res = await GET(
      new Request("http://localhost/api/videos?limit=abc")
    );
    expect(res.status).toBe(400);
  });

  it("returns paginated list scoped to user", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "a@b.c",
      full_name: undefined,
      avatar_url: undefined,
      role: "user",
    });
    const stub = buildDbStub({
      data: [
        {
          id: "v1",
          title: "T",
          status: "completed",
          video_url: "https://x",
          thumbnail_url: null,
          duration_sec: 30,
          heygen_job_id: "h1",
          created_at: 1000,
        },
      ],
    });
    mockedCreateServerClient.mockReturnValue(stub);

    const res = await GET(
      new Request("http://localhost/api/videos?limit=10&offset=0")
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      videos: unknown[];
      pagination: { limit: number; offset: number; count: number };
    };
    expect(body.videos).toHaveLength(1);
    expect(body.pagination.limit).toBe(10);
  });

  it("500 when db error", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "a@b.c",
      full_name: undefined,
      avatar_url: undefined,
      role: "user",
    });
    mockedCreateServerClient.mockReturnValue(
      buildDbStub({ error: { message: "db down" } })
    );
    const res = await GET(new Request("http://localhost/api/videos"));
    expect(res.status).toBe(500);
  });

  it("unions org-scoped Sun Tzu affiliate_media_artifacts with videos table rows", async () => {
    const d1 = createFakeD1([
      `CREATE TABLE org_members (org_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'owner');
       CREATE TABLE agent_campaign_approvals (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL, niche TEXT, jurisdiction TEXT, payload_json TEXT, dispatch_json TEXT);
       CREATE TABLE affiliate_execution_runs (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, campaign_id TEXT NOT NULL, approval_id TEXT, state TEXT NOT NULL, failure_reason TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
       CREATE TABLE affiliate_media_artifacts (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, run_id TEXT NOT NULL, storage_key TEXT NOT NULL, duration_sec INTEGER, byte_size INTEGER, verified_at INTEGER NOT NULL);`,
    ]) as unknown as D1Database;

    await d1.prepare("INSERT INTO org_members (org_id, user_id) VALUES ('org-1', 'u1')").run();
    await d1
      .prepare(
        "INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, state, created_at, updated_at) VALUES ('run_1', 'org-1', 'nvp_1', 'blocked', 1766000000000, 1766000005000)"
      )
      .run();
    await d1
      .prepare(
        "INSERT INTO affiliate_media_artifacts (id, tenant_id, run_id, storage_key, duration_sec, byte_size, verified_at) VALUES ('art_1', 'org-1', 'run_1', 'https://v3b.fal.media/out.mp4', 25, 2048000, 1766000004000)"
      )
      .run();

    mockedGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "a@b.c",
      full_name: undefined,
      avatar_url: undefined,
      role: "user",
    });
    mockedCreateServerClient.mockReturnValue(buildDbStub({ data: [] }));
    mockedGetD1.mockResolvedValueOnce(d1);

    const res = await GET(new Request("http://localhost/api/videos?limit=10&offset=0"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      videos: Array<{ id: string; video_url: string; source: string; display_status: string }>;
    };
    expect(body.videos).toHaveLength(1);
    expect(body.videos[0]).toMatchObject({
      id: "art_1",
      video_url: "https://v3b.fal.media/out.mp4",
      source: "niche_studio",
      display_status: "rendered_pending_publish",
    });
  });
});
