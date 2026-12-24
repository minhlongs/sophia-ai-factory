/**
 * Re-export facade for Authorized Private Media Resolver.
 * Core implementation lives in `@/tree/publishing/private-media-resolver`
 * to respect layer boundaries (`src/tree/*` cannot import `@/land/*`).
 *
 * @module land/video/publishing/private-media-resolver
 */

export {
  MAX_RESOLVED_PRIVATE_MEDIA_BYTES,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  isCanonicalPrivateR2Uri,
  parseCanonicalPrivateR2Uri,
  resolveMediaBucketFromRuntime,
  resolvePrivateMediaMeta,
  resolvePrivateMediaStream,
  readPrivateMediaRange,
  resolvePrivateMediaFromR2,
  computeMediaApprovalDigest,
} from '@/tree/publishing/private-media-resolver';

export type {
  ParsedCanonicalPrivateR2Uri,
  ResolvePrivateMediaArgs,
  ResolvedPrivateMediaMeta,
  ResolvedPrivateMediaStream,
  ResolvedPrivateMedia,
  MediaApprovalBindingInput,
} from '@/tree/publishing/private-media-resolver';
