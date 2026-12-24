/**
 * Unit tests for Inngest route HTTP response Content-Encoding normalization.
 *
 * Ensures unencoded responses carrying `Content-Encoding: identity` have that
 * header stripped so Inngest executors do not reject the response, while real
 * encodings (`gzip`, `br`), status codes, body bytes, and `x-inngest-*`
 * protocol headers are preserved verbatim.
 *
 * @module app/api/inngest/__tests__/response-encoding
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getHandler: vi.fn(),
  postHandler: vi.fn(),
  putHandler: vi.fn(),
}));

vi.mock("inngest/next", () => ({
  serve: vi.fn(() => ({
    GET: mocks.getHandler,
    POST: mocks.postHandler,
    PUT: mocks.putHandler,
  })),
}));

vi.mock("@/forest/inngest/client", () => ({
  inngest: {
    createFunction: vi.fn((_cfg: unknown, _evt: unknown, handler: unknown) => handler),
  },
}));

vi.mock("../serve/index", () => ({
  ALL_INNGEST_FUNCTIONS: [],
}));

const { GET, POST, PUT } = await import("../route");

function makeRequest(method: "GET" | "POST" | "PUT"): NextRequest {
  return new Request("http://127.0.0.1:8799/api/inngest?fnId=test-fn&stepId=step", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify({ ctx: { run_id: "01TEST" } }) : undefined,
  }) as unknown as NextRequest;
}

describe("Inngest route Content-Encoding normalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("strips Content-Encoding: identity on POST while preserving body, status, and x-inngest-* headers", async () => {
    const payload = JSON.stringify({ status: 200, body: { ok: true } });
    mocks.postHandler.mockResolvedValueOnce(
      new Response(payload, {
        status: 206,
        statusText: "Partial Content",
        headers: {
          "content-type": "application/json",
          "content-encoding": "identity",
          "x-inngest-sdk": "inngest-js:v3.54.2",
          "x-inngest-req-version": "1",
          "x-inngest-framework": "nextjs",
          "x-inngest-sdk-handled": "true",
        },
      }),
    );

    const res = await POST(makeRequest("POST"), {});

    expect(res.status).toBe(206);
    expect(res.statusText).toBe("Partial Content");
    expect(res.headers.get("content-encoding")).toBeNull();
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("x-inngest-sdk")).toBe("inngest-js:v3.54.2");
    expect(res.headers.get("x-inngest-req-version")).toBe("1");
    expect(res.headers.get("x-inngest-framework")).toBe("nextjs");
    expect(res.headers.get("x-inngest-sdk-handled")).toBe("true");
    expect(await res.text()).toBe(payload);
  });

  it("strips case-insensitive / padded Content-Encoding: Identity on POST", async () => {
    mocks.postHandler.mockResolvedValueOnce(
      new Response("ok", {
        status: 200,
        headers: {
          "content-encoding": "  Identity ",
          "x-inngest-req-version": "1",
        },
      }),
    );

    const res = await POST(makeRequest("POST"), {});

    expect(res.status).toBe(200);
    expect(res.headers.get("content-encoding")).toBeNull();
    expect(res.headers.get("x-inngest-req-version")).toBe("1");
    expect(await res.text()).toBe("ok");
  });

  it("preserves Content-Encoding: gzip on POST", async () => {
    const compressedBytes = new Uint8Array([0x1f, 0x8b, 0x08, 0x00]);
    mocks.postHandler.mockResolvedValueOnce(
      new Response(compressedBytes, {
        status: 200,
        headers: {
          "content-encoding": "gzip",
          "x-inngest-sdk": "inngest-js:v3.54.2",
        },
      }),
    );

    const res = await POST(makeRequest("POST"), {});

    expect(res.status).toBe(200);
    expect(res.headers.get("content-encoding")).toBe("gzip");
    expect(res.headers.get("x-inngest-sdk")).toBe("inngest-js:v3.54.2");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(compressedBytes);
  });

  it("preserves Content-Encoding: br on POST", async () => {
    const brotliBytes = new Uint8Array([0xce, 0xb2, 0xcf, 0x81]);
    mocks.postHandler.mockResolvedValueOnce(
      new Response(brotliBytes, {
        status: 200,
        headers: {
          "content-encoding": "br",
          "x-inngest-req-version": "1",
        },
      }),
    );

    const res = await POST(makeRequest("POST"), {});

    expect(res.status).toBe(200);
    expect(res.headers.get("content-encoding")).toBe("br");
    expect(res.headers.get("x-inngest-req-version")).toBe("1");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(brotliBytes);
  });

  it("passes through responses without Content-Encoding unchanged", async () => {
    const original = new Response('{"ok":true}', {
      status: 200,
      headers: {
        "content-type": "application/json",
        "x-inngest-sdk-handled": "true",
      },
    });
    mocks.postHandler.mockResolvedValueOnce(original);

    const res = await POST(makeRequest("POST"), {});

    expect(res).toBe(original);
    expect(res.headers.get("content-encoding")).toBeNull();
    expect(res.headers.get("x-inngest-sdk-handled")).toBe("true");
  });

  it("also strips Content-Encoding: identity on GET and PUT", async () => {
    mocks.getHandler.mockResolvedValueOnce(
      new Response('{"function_count":1}', {
        status: 200,
        headers: { "content-encoding": "identity", "x-inngest-sdk": "inngest-js:v3.54.2" },
      }),
    );
    mocks.putHandler.mockResolvedValueOnce(
      new Response('{"message":"synced"}', {
        status: 200,
        headers: { "content-encoding": "identity", "x-inngest-sync-kind": "out_of_band" },
      }),
    );

    const getRes = await GET(makeRequest("GET"), {});
    const putRes = await PUT(makeRequest("PUT"), {});

    expect(getRes.headers.get("content-encoding")).toBeNull();
    expect(getRes.headers.get("x-inngest-sdk")).toBe("inngest-js:v3.54.2");
    expect(putRes.headers.get("content-encoding")).toBeNull();
    expect(putRes.headers.get("x-inngest-sync-kind")).toBe("out_of_band");
  });
});
