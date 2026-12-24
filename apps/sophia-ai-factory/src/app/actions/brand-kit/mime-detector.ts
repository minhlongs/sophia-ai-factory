/**
 * Magic bytes MIME type detector for brand kit assets
 *
 * @module app/actions/brand-kit/mime-detector
 */

interface MagicSignature {
  mime: string;
  checks: ReadonlyArray<{ offset: number; bytes: readonly number[] }>;
}

const MAGIC_SIGNATURES: readonly MagicSignature[] = [
  { mime: 'image/png', checks: [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47] }] },
  { mime: 'image/jpeg', checks: [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }] },
  {
    mime: 'image/webp',
    checks: [
      { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
      { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
    ],
  },
  { mime: 'image/gif', checks: [{ offset: 0, bytes: [0x47, 0x49, 0x46] }] },
  { mime: 'image/svg+xml', checks: [{ offset: 0, bytes: [0x3c, 0x3f, 0x78, 0x6d] }] },
  { mime: 'video/mp4', checks: [{ offset: 4, bytes: [0x66, 0x79, 0x70] }] },
  { mime: 'video/webm', checks: [{ offset: 0, bytes: [0x1a, 0x45, 0xdf, 0xa3] }] },
  { mime: 'font/ttf', checks: [{ offset: 0, bytes: [0x00, 0x01, 0x00, 0x00] }] },
  { mime: 'font/otf', checks: [{ offset: 0, bytes: [0x4f, 0x54, 0x54, 0x4f] }] },
  { mime: 'font/woff', checks: [{ offset: 0, bytes: [0x77, 0x4f, 0x46, 0x46] }] },
  { mime: 'font/woff2', checks: [{ offset: 0, bytes: [0x77, 0x4f, 0x46, 0x32] }] },
];

function matchesBytes(buffer: Buffer, offset: number, bytes: readonly number[]): boolean {
  for (let i = 0; i < bytes.length; i += 1) {
    if (buffer[offset + i] !== bytes[i]) return false;
  }
  return true;
}

/** Detect MIME type from file magic bytes (first 12 bytes). */
export function detectMimeType(buffer: Buffer): string | null {
  for (const sig of MAGIC_SIGNATURES) {
    if (sig.checks.every(({ offset, bytes }) => matchesBytes(buffer, offset, bytes))) {
      return sig.mime;
    }
  }
  return null;
}
