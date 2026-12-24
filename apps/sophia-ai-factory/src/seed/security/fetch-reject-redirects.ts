/**
 * Cloudflare Workers-compatible fetch wrapper that rejects HTTP 3xx redirects.
 *
 * Cloudflare Workers rejects the unsupported `error` redirect mode at runtime
 * with `TypeError: Unsupported redirect mode`. This helper enforces
 * `redirect: 'manual'` and explicitly rejects any 3xx response after draining
 * or cancelling its body stream so SSRF redirect chains are blocked safely.
 *
 * Layer: seed/security
 * @module seed/security/fetch-reject-redirects
 */

export type FetchRejectRedirectsInit = RequestInit & {
  duplex?: 'half';
};

export interface FetchRejectRedirectsOptions {
  /**
   * Optional 3xx status codes explicitly allowed when the response carries no
   * `Location` header (e.g. YouTube Resumable Upload returns HTTP 308 Resume
   * Incomplete with a `Range` header and no `Location`).
   */
  readonly allowedStatuses?: readonly number[];
}

export async function fetchRejectRedirects(
  input: RequestInfo | URL,
  init?: FetchRejectRedirectsInit,
  options?: FetchRejectRedirectsOptions,
): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    redirect: 'manual',
  });

  if (res.status >= 300 && res.status < 400) {
    const isAllowedNonRedirect =
      options?.allowedStatuses?.includes(res.status) === true &&
      !res.headers.has('location');

    if (!isAllowedNonRedirect) {
      await res.body?.cancel().catch(() => undefined);
      throw new Error(`HTTP redirect rejected: ${res.status}`);
    }
  }

  return res;
}
