import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";

vi.mock("@/seed/auth/better-auth-session", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("@/seed/db/client", () => ({
  createServerClient: vi.fn(),
}));
vi.mock("@/seed/auth/resolve-org-id", () => ({
  resolveOrgId: vi.fn(),
}));

import { getCurrentUser } from "@/seed/auth/better-auth-session";
import { createServerClient } from "@/seed/db/client";
import { resolveOrgId } from "@/seed/auth/resolve-org-id";

const mockedGetCurrentUser = vi.mocked(getCurrentUser);
const mockedCreateServerClient = vi.mocked(createServerClient);
const mockedResolveOrgId = vi.mocked(resolveOrgId);

function buildDbStub(result: { data?: unknown; error?: unknown }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return {
    from: vi.fn().mockReturnValue(chain),
  } as unknown as ReturnType<typeof createServerClient>;
}

const mockUser = {
  id: "u1",
  email: "a@b.c",
  full_name: undefined,
  avatar_url: undefined,
  role: "user",
};

const baseReq = new Request("http://localhost/api/videos/v1");

describe("GET /api/videos/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedResolveOrgId.mockResolvedValue("org-1");
  });

  it("401 when no auth", async () => {
    mockedGetCurrentUser.mockResolvedValue(null);
    const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(401);
  });

  it("403 when tenant context cannot be resolved", async () => {
    mockedGetCurrentUser.mockResolvedValue(mockUser);
    mockedResolveOrgId.mockResolvedValueOnce(null);
    const stub = buildDbStub({ data: null });
    mockedCreateServerClient.mockReturnValue(stub);
    const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(403);
    expect(stub.from).not.toHaveBeenCalled();
  });

  it.each(["", "all", "*", "all-tenants"])(
    "403 before DB access when resolved tenant is invalid or wildcard (%j)",
    async (badOrg) => {
      mockedGetCurrentUser.mockResolvedValue(mockUser);
      mockedResolveOrgId.mockResolvedValueOnce(badOrg);
      const stub = buildDbStub({ data: null });
      mockedCreateServerClient.mockReturnValue(stub);
      const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
      expect(res.status).toBe(403);
      expect(stub.from).not.toHaveBeenCalled();
    }
  );

  it.each([
    "http://localhost/api/videos/v1?tenantId=org-2",
    "http://localhost/api/videos/v1?orgId=org-2",
    "http://localhost/api/videos/v1?orgIdOverride=org-2",
  ])("403 before DB access when request manipulates tenant query param (%s)", async (url) => {
    const res = await GET(new Request(url), { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(403);
    expect(mockedCreateServerClient).not.toHaveBeenCalled();
  });

  it("404 when not found", async () => {
    mockedGetCurrentUser.mockResolvedValue(mockUser);
    mockedCreateServerClient.mockReturnValue(buildDbStub({ data: null }));
    const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(404);
  });

  it("404 without existence leak when user_id filter matches no row", async () => {
    mockedGetCurrentUser.mockResolvedValue(mockUser);
    const stub = buildDbStub({ data: null });
    mockedCreateServerClient.mockReturnValue(stub);
    const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(404);
    const chain = (stub.from as ReturnType<typeof vi.fn>).mock.results[0].value;
    expect(chain.eq).toHaveBeenCalledWith("id", "v1");
    expect(chain.eq).toHaveBeenCalledWith("user_id", "u1");
  });

  it("returns video when owner matches", async () => {
    mockedGetCurrentUser.mockResolvedValue(mockUser);
    mockedCreateServerClient.mockReturnValue(
      buildDbStub({
        data: {
          id: "v1",
          user_id: "u1",
          title: "T",
          status: "completed",
          video_url: "https://x",
          thumbnail_url: null,
          duration_sec: 30,
          heygen_job_id: "h1",
          script_request_id: null,
          error: null,
          created_at: 1000,
          updated_at: "2026-04-28",
        },
      })
    );
    const res = await GET(baseReq, { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { video: { id: string } };
    expect(body.video.id).toBe("v1");
  });
});
