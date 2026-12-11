/**
 * GET /api/videos/[id]/url
 *
 * Streams video bytes directly from R2 after auth + ownership check.
 * Strategy: C4 streaming (no presigned URLs — CF R2 binding has no createSignedUrl).
 *
 * Security:
 *   - Requires authenticated session (getCurrentUser)
 *   - Verifies ownership (user_id match on videos row)
 *   - Blocks revoked access (access_revoked = 1 means purchase refunded)
 *
 * Error cases:
 *   401 — not authenticated
 *   403 — access revoked (refund applied)
 *   404 — video not found or not owned by caller
 *   425 — video not yet stored in R2 (render incomplete)
 *   503 — R2 binding unavailable
 *
 * @module app/api/videos/[id]/url
 */

import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/seed/auth/better-auth-session'
import { authorizeVideoAccess } from '@/land/video/publishing/video-access-control'
import { logger } from '@/seed/utils/logger-utility'

export const dynamic = 'force-dynamic'

const STREAM_CACHE_MAX_AGE = 300 // 5 minutes, private (not shared/CDN)

interface ParsedByteRange {
  start: number
  end: number
  length: number
}

type RangeParseResult =
  | { kind: 'ok'; range: ParsedByteRange }
  | { kind: 'unsatisfiable' }
  | { kind: 'invalid' }

function parseSuffixRange(rawEnd: string, fileSize: number): RangeParseResult {
  const suffix = Number.parseInt(rawEnd, 10)
  if (!Number.isFinite(suffix) || suffix <= 0) return { kind: 'unsatisfiable' }
  const start = Math.max(0, fileSize - suffix)
  const end = fileSize - 1
  return { kind: 'ok', range: { start, end, length: end - start + 1 } }
}

/**
 * Parse a single RFC 9110 byte range (`bytes=start-end`, `bytes=start-`, `bytes=-suffix`).
 * Distinguishes syntactically invalid/multi-range headers (`invalid` -> 200 full body per RFC 9110 §14.2)
 * from out-of-bounds single ranges (`unsatisfiable` -> 416 Range Not Satisfiable).
 */
function parseByteRange(rangeHeader: string, fileSize: number): RangeParseResult {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim())
  if (!match) return { kind: 'invalid' }
  if (fileSize <= 0) return { kind: 'unsatisfiable' }

  const [, rawStart, rawEnd] = match
  if (!rawStart) return rawEnd ? parseSuffixRange(rawEnd, fileSize) : { kind: 'invalid' }

  const start = Number.parseInt(rawStart, 10)
  const rawEndNum = rawEnd ? Number.parseInt(rawEnd, 10) : fileSize - 1
  if (!Number.isFinite(start) || !Number.isFinite(rawEndNum)) return { kind: 'invalid' }
  if (start < 0 || start >= fileSize) return { kind: 'unsatisfiable' }
  const end = Math.min(rawEndNum, fileSize - 1)
  if (start > end) return { kind: 'unsatisfiable' }
  return { kind: 'ok', range: { start, end, length: end - start + 1 } }
}

async function serveRangedObject(
  r2Bucket: R2Bucket,
  r2Key: string,
  videoId: string,
  rangeHeader: string,
): Promise<Response | null> {
  const head = await r2Bucket.head(r2Key)
  if (!head) {
    logger.error('[VideoUrlRoute] R2 object not found after auth', undefined, { videoId, r2Key })
    return NextResponse.json({ error: 'not_ready' }, { status: 425 })
  }

  const parsed = parseByteRange(rangeHeader, head.size)
  if (parsed.kind === 'invalid') {
    return null // Per RFC 9110 §14.2, ignore invalid/multi-range header and serve 200 OK
  }
  if (parsed.kind === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${head.size}` },
    })
  }

  const rangedObject = await r2Bucket.get(r2Key, {
    range: { offset: parsed.range.start, length: parsed.range.length },
  })
  if (!rangedObject) {
    logger.error('[VideoUrlRoute] R2 ranged object not found after head', undefined, { videoId, r2Key })
    return NextResponse.json({ error: 'not_ready' }, { status: 425 })
  }

  const headers = new Headers()
  headers.set('Content-Type', rangedObject.httpMetadata?.contentType ?? head.httpMetadata?.contentType ?? 'video/mp4')
  headers.set('Cache-Control', `private, max-age=${STREAM_CACHE_MAX_AGE}`)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Range', `bytes ${parsed.range.start}-${parsed.range.end}/${head.size}`)
  headers.set('Content-Length', String(parsed.range.length))

  return new Response(rangedObject.body, { status: 206, headers })
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { id: videoId } = await params

  const authResult = await authorizeVideoAccess(videoId, user.id)

  if ('denied' in authResult) {
    const statusMap: Record<string, number> = {
      not_found: 404,
      unauthorized: 404, // Don't leak existence to unauthorized callers
      revoked: 403,
      not_ready: 425,
      r2_unavailable: 503,
      db_error: 503, // D1 threw — upstream database error, not a missing resource
    }

    if (authResult.reason === 'revoked') {
      logger.error('[VideoUrlRoute] Access denied — revoked', undefined, {
        videoId,
        userId: user.id,
      })
    }

    return NextResponse.json(
      { error: authResult.reason },
      { status: statusMap[authResult.reason] ?? 404 },
    )
  }

  const { r2Key, r2Bucket, publicBaseUrl } = authResult.access

  // If bucket has a public base URL, redirect — no streaming overhead needed
  if (publicBaseUrl) {
    return NextResponse.redirect(`${publicBaseUrl}/${r2Key}`, { status: 302 })
  }

  // Private bucket: stream bytes through this Worker route (with RFC 9110 Range -> 206 support — F29)
  try {
    const rangeHeader = req.headers.get('range')
    if (rangeHeader) {
      const rangedResponse = await serveRangedObject(r2Bucket, r2Key, videoId, rangeHeader)
      if (rangedResponse) return rangedResponse
    }

    const object = await r2Bucket.get(r2Key)
    if (!object) {
      logger.error('[VideoUrlRoute] R2 object not found after auth', undefined, { videoId, r2Key })
      return NextResponse.json({ error: 'not_ready' }, { status: 425 })
    }

    const headers = new Headers()
    headers.set('Content-Type', object.httpMetadata?.contentType ?? 'video/mp4')
    headers.set('Cache-Control', `private, max-age=${STREAM_CACHE_MAX_AGE}`)
    if (object.size) {
      headers.set('Content-Length', String(object.size))
    }
    // Allow <video> element to seek
    headers.set('Accept-Ranges', 'bytes')

    return new Response(object.body, { status: 200, headers })
  } catch (err) {
    logger.error('[VideoUrlRoute] R2 get failed', err instanceof Error ? err : undefined, { videoId, r2Key })
    return NextResponse.json({ error: 'r2_unavailable' }, { status: 503 })
  }
}
