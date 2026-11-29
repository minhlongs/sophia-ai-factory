import { serve } from "inngest/next";
import { inngest } from "@/forest/inngest/client";
import { ALL_INNGEST_FUNCTIONS } from "./serve/index";

const handlers = serve({
  client: inngest,
  functions: ALL_INNGEST_FUNCTIONS,
});

type InngestRouteHandler = typeof handlers.POST;

function normalizeInngestResponse(response: Response): Response {
  const contentEncoding = response.headers.get("content-encoding");
  if (!contentEncoding || contentEncoding.trim().toLowerCase() !== "identity") {
    return response;
  }

  const headers = new Headers();
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "content-encoding") {
      headers.append(key, value);
    }
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function withNormalizedEncoding(handler: InngestRouteHandler): InngestRouteHandler {
  return async (...args: Parameters<InngestRouteHandler>) => {
    const response = await handler(...args);
    return normalizeInngestResponse(response);
  };
}

export const GET = withNormalizedEncoding(handlers.GET);
export const POST = withNormalizedEncoding(handlers.POST);
export const PUT = withNormalizedEncoding(handlers.PUT);
