import { describe, it, expect } from 'vitest'
import { isPreviewOrCrawlerBot } from '@/land/tracking/link/click-ops'
import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  PROBE_BOT_USER_AGENT,
  REAL_BROWSER_USER_AGENT,
  buildMutationHeaders,
  buildTrackProbeUserAgent,
  evaluatePipelineOutcome,
  extractCookieValue,
  mergeCookies,
} from '../verify-suntzu-flow-live.mjs'

describe('verify-suntzu-flow-live helpers', () => {
  describe('mergeCookies', () => {
    it('merges Set-Cookie headers into an existing cookie jar and overwrites updated keys', () => {
      const merged = mergeCookies('better-auth.session_token=sess_old; theme=dark', [
        'better-auth.session_token=sess_new; Path=/; HttpOnly; Secure',
        'csrf-token=tok_abc123; Path=/; SameSite=Strict; Secure',
      ])

      expect(extractCookieValue(merged, 'better-auth.session_token')).toBe('sess_new')
      expect(extractCookieValue(merged, 'theme')).toBe('dark')
      expect(extractCookieValue(merged, CSRF_COOKIE_NAME)).toBe('tok_abc123')
    })

    it('preserves base64 padding and equals signs in cookie values', () => {
      const merged = mergeCookies('', [
        'session=abc==def=; Path=/; HttpOnly',
        'csrf-token=hex9876543210; Path=/',
      ])

      expect(extractCookieValue(merged, 'session')).toBe('abc==def=')
      expect(extractCookieValue(merged, 'csrf-token')).toBe('hex9876543210')
    })

    it('accepts a single Set-Cookie string and removes cookies cleared with an empty value', () => {
      const initial = mergeCookies('a=1; b=2', 'b=; Path=/; Max-Age=0')
      expect(initial).toBe('a=1')
    })

    it('handles empty or nullish inputs without throwing', () => {
      expect(mergeCookies('', [])).toBe('')
      expect(mergeCookies(undefined, undefined)).toBe('')
    })
  })

  describe('extractCookieValue', () => {
    it('extracts csrf-token by exact cookie name without partial-prefix collisions', () => {
      const jar = 'alt-csrf-token=wrong; csrf-token=exact_token_value; csrf-token-extra=other'
      expect(extractCookieValue(jar, CSRF_COOKIE_NAME)).toBe('exact_token_value')
    })

    it('returns null when the cookie is absent or empty', () => {
      expect(extractCookieValue('session=abc', CSRF_COOKIE_NAME)).toBeNull()
      expect(extractCookieValue('csrf-token=', CSRF_COOKIE_NAME)).toBeNull()
      expect(extractCookieValue('', CSRF_COOKIE_NAME)).toBeNull()
      expect(extractCookieValue(null, CSRF_COOKIE_NAME)).toBeNull()
    })
  })

  describe('buildTrackProbeUserAgent', () => {
    it('returns a crawler/probe User-Agent when recordRealClick is false so tracking_clicks is not polluted', () => {
      const ua = buildTrackProbeUserAgent(false)
      expect(ua).toBe(PROBE_BOT_USER_AGENT)
      expect(ua).toContain('HeadlessChrome')
      expect(isPreviewOrCrawlerBot(ua)).toBe(true)
    })

    it('returns a standard browser User-Agent when recordRealClick is true', () => {
      const ua = buildTrackProbeUserAgent(true)
      expect(ua).toBe(REAL_BROWSER_USER_AGENT)
      expect(isPreviewOrCrawlerBot(ua)).toBe(false)
    })
  })

  describe('buildMutationHeaders', () => {
    it('assembles authenticated JSON headers with x-csrf-token echoed from the cookie jar', () => {
      const cookieJar = mergeCookies('session=tok_1', [
        'csrf-token=deadbeef01234567; Path=/; SameSite=Strict',
      ])
      const csrfToken = extractCookieValue(cookieJar, CSRF_COOKIE_NAME)
      expect(csrfToken).toBe('deadbeef01234567')

      const headers = buildMutationHeaders({
        baseUrl: 'https://sophia-ai-factory.minhlong-rice.workers.dev',
        cookieHeader: cookieJar,
        csrfToken,
      })

      expect(headers).toEqual({
        'Content-Type': 'application/json',
        Cookie: cookieJar,
        Origin: 'https://sophia-ai-factory.minhlong-rice.workers.dev',
        [CSRF_HEADER_NAME]: 'deadbeef01234567',
      })
    })

    it('throws when csrfToken is missing or whitespace-only', () => {
      expect(() =>
        buildMutationHeaders({
          baseUrl: 'https://sophia-ai-factory.minhlong-rice.workers.dev',
          cookieHeader: 'session=tok_1',
          csrfToken: '',
        })
      ).toThrow(/csrf-token/i)

      expect(() =>
        buildMutationHeaders({
          baseUrl: 'https://sophia-ai-factory.minhlong-rice.workers.dev',
          cookieHeader: 'session=tok_1',
          csrfToken: '   ',
        })
      ).toThrow(/csrf-token/i)
    })
  })

  describe('evaluatePipelineOutcome', () => {
    it('fails on timeout or terminal approval/campaign/publish failures', () => {
      expect(
        evaluatePipelineOutcome({ skipped: false, timedOut: true, elapsedMs: 600000, polls: 60 }).ok
      ).toBe(false)
      expect(
        evaluatePipelineOutcome({ skipped: false, timedOut: false, approvalStatus: 'rejected' }).ok
      ).toBe(false)
      expect(
        evaluatePipelineOutcome({ skipped: false, timedOut: false, campaignStatus: 'video_timeout' }).ok
      ).toBe(false)
      expect(
        evaluatePipelineOutcome({ skipped: false, timedOut: false, publishJobStatus: 'failed' }).ok
      ).toBe(false)
      expect(
        evaluatePipelineOutcome({
          skipped: false,
          timedOut: false,
          executionRunId: 'run_1',
          executionRunState: 'failed',
          executionFailureReason: 'PROVIDER_FAILED',
        }).ok
      ).toBe(false)
      expect(
        evaluatePipelineOutcome({
          skipped: false,
          timedOut: false,
          executionRunId: 'run_2',
          executionRunState: 'blocked',
        }).ok
      ).toBe(false)
    })

    it('passes when skipped, rendered self-serve with artifact URL, or published live', () => {
      expect(evaluatePipelineOutcome({ skipped: true }).ok).toBe(true)
      expect(
        evaluatePipelineOutcome({
          skipped: false,
          timedOut: false,
          approvalStatus: 'executed',
          executionRunId: 'run_rendered_1',
          executionRunState: 'rendered',
          executionFailureReason: 'publish_skipped_no_channel',
          videoCompleted: true,
          renderedVideoUrl: 'https://v3b.fal.media/files/b/final.mp4',
        }).ok
      ).toBe(true)
      expect(
        evaluatePipelineOutcome({
          skipped: false,
          timedOut: false,
          approvalStatus: 'executed',
          campaignStatus: 'completed',
          publishJobStatus: 'live',
        }).ok
      ).toBe(true)
      expect(
        evaluatePipelineOutcome({
          skipped: false,
          timedOut: false,
          approvalStatus: 'executed',
          campaignStatus: 'completed',
          publishJobStatus: 'live_private',
        }).ok
      ).toBe(true)
    })
  })
})
