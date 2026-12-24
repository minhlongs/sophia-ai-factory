/**
 * Stateless HMAC-signed 1080x1920 PNG Card Renderer for Sun Tzu 4-Beat B-Roll.
 *
 * Generates pixel-sharp Proof/ROI cards (Beat 3) and Vanity Coupon + Link-in-Bio
 * CTA cards (Beat 5) directly on the Edge with 0 bytes stored on Sophia R2.
 *
 * @module app/api/render/card/route
 */

import { ImageResponse } from 'next/og';
import { NextResponse, type NextRequest } from 'next/server';
import { RENDER_CARD_PALETTE as P } from '@/seed/design-tokens/render-card-palette';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { verifyRenderCardRequest } from '@/seed/security/render-card-signature';

export const dynamic = 'force-dynamic';

const MAX_REMOTE_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_PREFIXES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];

function cleanParam(params: URLSearchParams, key: string, fallback = '', maxLen = 140): string {
  const val = params.get(key)?.trim();
  return val ? val.slice(0, maxLen) : fallback;
}

function cleanSafeHttpsUrlParam(params: URLSearchParams, key: string): string | null {
  const raw = params.get(key)?.trim();
  if (!raw || raw.length > 512) return null;
  try {
    return assertSafePublicHttpsUrl(raw).toString();
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function readBoundedBytes(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  const declaredLen = Number(res.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    await res.body?.cancel().catch(() => undefined);
    return null;
  }
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.byteLength > 0 && buf.byteLength <= maxBytes ? buf : null;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) return null;
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function resolveSafeImageDataUri(rawUrl: string | null): Promise<string | null> {
  if (!rawUrl) return null;
  try {
    const safeUrl = assertSafePublicHttpsUrl(rawUrl).toString();
    const res = await fetchRejectRedirects(safeUrl, {
      signal: AbortSignal.timeout(4_500),
      headers: { Accept: 'image/png,image/jpeg,image/gif,*/*;q=0.5' },
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    const mime = (res.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (!ALLOWED_IMAGE_MIME_PREFIXES.includes(mime)) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    const bytes = await readBoundedBytes(res, MAX_REMOTE_IMAGE_BYTES);
    if (!bytes) return null;
    const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
    return `data:${normalizedMime};base64,${bytesToBase64(bytes)}`;
  } catch {
    return null;
  }
}

function renderCreatorBadge(avatarUrl: string | null, label: string) {
  if (!avatarUrl) return null;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '18px',
        padding: '12px 24px 12px 12px',
        borderRadius: '999px',
        background: P.panelDark,
        border: `2px solid ${P.amberPillBorder}`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og ImageResponse requires native <img> */}
      <img
        src={avatarUrl}
        alt=""
        width={96}
        height={96}
        style={{
          width: '96px',
          height: '96px',
          borderRadius: '999px',
          objectFit: 'cover',
          border: `3px solid ${P.amberSolid}`,
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ fontSize: '24px', color: P.amberBright, fontWeight: 800, letterSpacing: '1px' }}>
          {label}
        </div>
      </div>
    </div>
  );
}

function renderSubtitleSafeSeam() {
  return (
    <div
      style={{
        width: '1080px',
        height: '170px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 56px',
        background: P.surfaceInk,
      }}
    >
      <div style={{ width: '100%', height: '2px', background: P.slateBorder }} />
    </div>
  );
}

function renderWorkflowMockupViewport(params: {
  feature1: string;
  feature2: string;
  isZoom2: boolean;
  isVi: boolean;
}) {
  const { feature1, feature2, isZoom2, isVi } = params;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '32px',
        padding: '56px 48px',
        background: P.panelProof,
        ...(isZoom2 ? { transform: 'scale(1.06)' } : {}),
      }}
    >
      <div
        style={{
          display: 'flex',
          alignSelf: 'flex-start',
          padding: '10px 22px',
          borderRadius: '999px',
          background: P.amberPillBg,
          border: `2px solid ${P.amberPillBorder}`,
          color: P.amberBright,
          fontSize: '24px',
          fontWeight: 800,
          letterSpacing: '1px',
        }}
      >
        {isVi ? 'QUY TRÌNH THỰC CHIẾN' : 'INTERACTIVE WORKFLOW'}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '24px',
          padding: '36px',
          borderRadius: '28px',
          background: P.panelDark,
          border: `2px solid ${isZoom2 ? P.slateBorder : P.emeraldMetric}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '72px',
            height: '72px',
            borderRadius: '20px',
            background: P.indigoPillBg,
            border: `2px solid ${P.indigoBorder}`,
            color: P.emeraldMetric,
            fontSize: '32px',
            fontWeight: 900,
          }}
        >
          01
        </div>
        <div style={{ display: 'flex', flex: 1, fontSize: '42px', fontWeight: 800, color: P.textPrimary, lineHeight: 1.2 }}>
          {feature1}
        </div>
      </div>

      {feature2 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '24px',
            padding: '36px',
            borderRadius: '28px',
            background: P.panelDark,
            border: `2px solid ${isZoom2 ? P.amberSolid : P.indigoBorder}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '72px',
              height: '72px',
              borderRadius: '20px',
              background: P.amberCardBg,
              border: `2px solid ${P.amberCardBorder}`,
              color: P.amberBright,
              fontSize: '32px',
              fontWeight: 900,
            }}
          >
            02
          </div>
          <div style={{ display: 'flex', flex: 1, fontSize: '40px', fontWeight: 800, color: P.blueMetric, lineHeight: 1.2 }}>
            {feature2}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function renderKolPresenterStrip(params: {
  title: string;
  price: string;
  feature1: string;
  avatarUrl: string | null;
}) {
  const { title, price, feature1, avatarUrl } = params;
  return (
    <div
      style={{
        width: '1080px',
        height: '690px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '20px 56px 140px 56px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '28px',
          padding: '32px',
          borderRadius: '32px',
          background: P.panelDark,
          border: `2px solid ${P.indigoBorder}`,
        }}
      >
        {avatarUrl ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og ImageResponse requires native <img> */}
            <img
              src={avatarUrl}
              alt=""
              width={168}
              height={168}
              style={{
                width: '168px',
                height: '168px',
                borderRadius: '32px',
                objectFit: 'cover',
                border: `4px solid ${P.emeraldMetric}`,
              }}
            />
            <div
              style={{
                display: 'flex',
                padding: '8px 16px',
                borderRadius: '999px',
                background: P.amberPillBg,
                border: `2px solid ${P.amberPillBorder}`,
                color: P.amberBright,
                fontSize: '18px',
                fontWeight: 800,
                letterSpacing: '1px',
              }}
            >
              CREATOR VERIFIED
            </div>
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
          <div style={{ fontSize: '56px', fontWeight: 900, lineHeight: 1.08, color: P.textWhite }}>
            {title}
          </div>

          <div
            style={{
              display: 'flex',
              alignSelf: 'flex-start',
              padding: '14px 24px',
              borderRadius: '20px',
              background: P.amberCardBg,
              border: `2px solid ${P.amberCardBorder}`,
              color: P.amberText,
              fontSize: '32px',
              fontWeight: 800,
            }}
          >
            {price}
          </div>

          <div
            style={{
              display: 'flex',
              padding: '18px 24px',
              borderRadius: '20px',
              background: P.panelProof,
              border: `2px solid ${P.indigoPillBorder}`,
              color: P.emeraldMetric,
              fontSize: '30px',
              fontWeight: 800,
              lineHeight: 1.2,
            }}
          >
            {feature1}
          </div>
        </div>
      </div>
    </div>
  );
}

function renderUiShowcaseCard(params: {
  title: string;
  domain: string;
  ogImageUrl: string | null;
  avatarUrl: string | null;
  feature1: string;
  feature2: string;
  price: string;
  zoom: '1' | '2';
  isVi: boolean;
}) {
  const { title, domain, ogImageUrl, avatarUrl, feature1, feature2, price, zoom, isVi } = params;
  const isZoom2 = zoom === '2';

  return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1920px',
          display: 'flex',
          flexDirection: 'column',
          background: P.proofBg,
          color: P.textPrimary,
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top 56% (y = 0..1060px): Live SaaS Browser Frame + Progressive Zoom Viewport */}
        <div
          style={{
            width: '1080px',
            height: '1060px',
            display: 'flex',
            flexDirection: 'column',
            padding: '56px 56px 24px 56px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              borderRadius: '36px',
              background: P.panelDark,
              border: `3px solid ${P.indigoBorder}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '22px 30px',
                background: P.panelCaption,
                borderBottom: `2px solid ${P.slateBorder}`,
              }}
            >
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ width: '18px', height: '18px', borderRadius: '999px', background: P.amberSolid }} />
                <div style={{ width: '18px', height: '18px', borderRadius: '999px', background: P.emeraldMetric }} />
                <div style={{ width: '18px', height: '18px', borderRadius: '999px', background: P.indigoBorder }} />
              </div>
              <div style={{ fontSize: '26px', color: P.indigoLight, fontWeight: 700 }}>{domain}</div>
              <div
                style={{
                  display: 'flex',
                  padding: '8px 18px',
                  borderRadius: '999px',
                  background: P.indigoPillBg,
                  border: `2px solid ${P.indigoPillBorder}`,
                  color: P.indigoSoft,
                  fontSize: '20px',
                  fontWeight: 800,
                  letterSpacing: '1px',
                }}
              >
                {isVi ? 'GIAO DIỆN THẬT' : 'LIVE UI'}
              </div>
            </div>

            <div
              style={{
                width: '100%',
                height: '860px',
                display: 'flex',
                overflow: 'hidden',
                background: P.surfaceInk,
              }}
            >
              {ogImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element -- next/og ImageResponse requires native <img> */
                <img
                  src={ogImageUrl}
                  alt=""
                  width={962}
                  height={860}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: isZoom2 ? 'center 38%' : 'top center',
                    ...(isZoom2 ? { transform: 'scale(1.18)' } : {}),
                  }}
                />
              ) : (
                renderWorkflowMockupViewport({ feature1, feature2, isZoom2, isVi })
              )}
            </div>
          </div>
        </div>

        {/* Center Seam Band (y = 1060..1230px): Unobstructed high-contrast caption safe zone */}
        {renderSubtitleSafeSeam()}

        {/* Bottom 36% (y = 1230..1920px): 60/40 Creator KOL Presenter & Deal Strip */}
        {renderKolPresenterStrip({
          title,
          price,
          feature1: isZoom2 && feature2 ? feature2 : feature1,
          avatarUrl,
        })}
      </div>
    ),
    { width: 1080, height: 1920, headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}

function renderCtaCard(params: {
  title: string;
  coupon: string;
  link: string;
  caption: string;
  disclosure: string;
  avatarUrl: string | null;
  isVi: boolean;
}) {
  const { title, coupon, link, caption, disclosure, avatarUrl, isVi } = params;
  return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1920px',
          display: 'flex',
          flexDirection: 'column',
          background: P.ctaBg,
          color: P.textPrimary,
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top 56% (y = 0..1060px): Header + Giant Coupon Box above center-seam subtitles */}
        <div
          style={{
            width: '1080px',
            height: '1060px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '100px 72px 44px 72px',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  alignSelf: 'flex-start',
                  padding: '14px 28px',
                  borderRadius: '999px',
                  background: P.amberPillBg,
                  border: `2px solid ${P.amberPillBorder}`,
                  color: P.amberBright,
                  fontSize: '28px',
                  fontWeight: 700,
                  letterSpacing: '2px',
                }}
              >
                {isVi ? 'ƯU ĐÃI ĐỐI TÁC ĐỘC QUYỀN' : 'EXCLUSIVE PARTNER OFFER'}
              </div>
              <div style={{ fontSize: '76px', fontWeight: 900, lineHeight: 1.08 }}>{title}</div>
            </div>
            {renderCreatorBadge(avatarUrl, 'CREATOR PICK')}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '24px',
              padding: '44px 48px',
              borderRadius: '36px',
              background: P.panelDark,
              border: `3px solid ${P.indigoBorder}`,
            }}
          >
            {coupon ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ fontSize: '30px', color: P.indigoSoft, fontWeight: 700 }}>
                  {isVi ? 'NHẬP MÃ ƯU ĐÃI' : 'USE PARTNER CODE'}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '32px',
                    borderRadius: '24px',
                    background: P.amberSolid,
                    color: P.surfaceInk,
                    fontSize: '78px',
                    fontWeight: 900,
                    letterSpacing: '4px',
                  }}
                >
                  {coupon}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ fontSize: '30px', color: P.indigoSoft, fontWeight: 700 }}>
                  {isVi ? 'LINK ĐỐI TÁC CHÍNH THỨC' : 'VERIFIED PARTNER OFFER'}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '28px',
                    borderRadius: '24px',
                    background: P.amberCardBg,
                    border: `2px solid ${P.amberCardBorder}`,
                    color: P.amberText,
                    fontSize: '46px',
                    fontWeight: 900,
                  }}
                >
                  {link}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center Seam Band (y = 1060..1230px): Unobstructed subtitle zone */}
        {renderSubtitleSafeSeam()}

        {/* Bottom 36% (y = 1230..1920px): Pinned-comment link & disclosure */}
        <div
          style={{
            width: '1080px',
            height: '690px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '24px',
            padding: '24px 72px 150px 72px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              padding: '32px 36px',
              borderRadius: '28px',
              background: P.panelDark,
              border: `2px solid ${P.indigoLinkBorder}`,
            }}
          >
            <div style={{ fontSize: '28px', color: P.textMuted, fontWeight: 700 }}>
              {isVi ? 'LINK TRONG BIO / BÌNH LUẬN ĐẦU' : 'TAP LINK IN BIO / FIRST COMMENT'}
            </div>
            <div
              style={{
                display: 'flex',
                padding: '22px 28px',
                borderRadius: '20px',
                background: P.indigoPillBg,
                border: `2px solid ${P.indigoLinkBorder}`,
                color: P.indigoLight,
                fontSize: '38px',
                fontWeight: 700,
              }}
            >
              {link}
            </div>
          </div>

          {caption ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '24px 32px',
                borderRadius: '24px',
                background: P.panelCaption,
                border: `2px solid ${P.amberCardBorder}`,
                color: P.amberCaption,
                fontSize: '38px',
                fontWeight: 800,
                textAlign: 'center',
              }}
            >
              {caption}
            </div>
          ) : null}

          <div style={{ fontSize: '26px', color: P.textMuted, textAlign: 'center' }}>
            {disclosure}
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}

function renderProofCard(params: {
  title: string;
  category: string;
  metric1: string;
  metric2: string;
  metric3: string;
  caption: string;
  isVi: boolean;
}) {
  const { title, category, metric1, metric2, metric3, caption, isVi } = params;
  return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1920px',
          display: 'flex',
          flexDirection: 'column',
          background: P.proofBg,
          color: P.textPrimary,
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top 56% (y = 0..1060px): Title + Proof Points above center-seam subtitles */}
        <div
          style={{
            width: '1080px',
            height: '1060px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '100px 72px 40px 72px',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                padding: '12px 26px',
                borderRadius: '999px',
                background: P.indigoPillBg,
                border: `2px solid ${P.indigoPillBorder}`,
                color: P.indigoSoft,
                fontSize: '28px',
                fontWeight: 700,
                letterSpacing: '2px',
              }}
            >
              {category.toUpperCase()} • {isVi ? 'CHỨNG THỰC ROI' : 'VERIFIED PROOF CARD'}
            </div>
            <div style={{ fontSize: '74px', fontWeight: 900, lineHeight: 1.08 }}>{title}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                padding: '38px 42px',
                borderRadius: '30px',
                background: P.panelProof,
                border: `2px solid ${P.indigoBorder}`,
              }}
            >
              <div style={{ fontSize: '26px', color: P.indigoSoft, fontWeight: 700 }}>
                {isVi ? 'HIỆU QUẢ NỔI BẬT' : 'KEY PROOF POINT'}
              </div>
              <div style={{ fontSize: '46px', fontWeight: 800, color: P.emeraldMetric, lineHeight: 1.2 }}>
                {metric1}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                padding: '38px 42px',
                borderRadius: '30px',
                background: P.panelMuted,
                border: `2px solid ${P.slateBorder}`,
              }}
            >
              <div style={{ fontSize: '26px', color: P.textMuted, fontWeight: 700 }}>
                {isVi ? 'TỐI ƯU VẬN HÀNH' : 'EFFICIENCY IMPACT'}
              </div>
              <div style={{ fontSize: '44px', fontWeight: 800, color: P.blueMetric, lineHeight: 1.2 }}>
                {metric2}
              </div>
            </div>
          </div>
        </div>

        {/* Center Seam Band (y = 1060..1230px): Unobstructed subtitle zone */}
        {renderSubtitleSafeSeam()}

        {/* Bottom 36% (y = 1230..1920px): Pricing & Caption below subtitles */}
        <div
          style={{
            width: '1080px',
            height: '690px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '24px',
            padding: '24px 72px 150px 72px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              padding: '38px 42px',
              borderRadius: '30px',
              background: P.amberCardBg,
              border: `2px solid ${P.amberCardBorder}`,
            }}
          >
            <div style={{ fontSize: '26px', color: P.amberLabel, fontWeight: 700 }}>
              {isVi ? 'CHI PHÍ & ƯU ĐÃI' : 'PRICING & PARTNER VALUE'}
            </div>
            <div style={{ fontSize: '44px', fontWeight: 800, color: P.amberText, lineHeight: 1.2 }}>
              {metric3}
            </div>
          </div>

          {caption ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '26px 34px',
                borderRadius: '24px',
                background: P.panelCaption,
                border: `2px solid ${P.indigoLinkBorder}`,
                color: P.textWhite,
                fontSize: '38px',
                fontWeight: 800,
                textAlign: 'center',
              }}
            >
              {caption}
            </div>
          ) : null}
        </div>
      </div>
    ),
    { width: 1080, height: 1920, headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}

function renderWidescreenCard(params: {
  cardType: 'ui_showcase' | 'cta' | 'proof';
  title: string;
  badge: string;
  primaryLine: string;
  secondaryLine: string;
  accentLine: string;
  footerLine: string;
  ogImageUrl: string | null;
  avatarUrl: string | null;
  isVi: boolean;
}) {
  const {
    cardType,
    title,
    badge,
    primaryLine,
    secondaryLine,
    accentLine,
    footerLine,
    ogImageUrl,
    avatarUrl,
    isVi,
  } = params;
  const bg = cardType === 'cta' ? P.ctaBg : P.proofBg;
  return new ImageResponse(
    (
      <div
        style={{
          width: '1920px',
          height: '1080px',
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'stretch',
          gap: '48px',
          padding: '64px 72px',
          background: bg,
          color: P.textPrimary,
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            flex: 1,
            gap: '24px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
              <div
                style={{
                  display: 'flex',
                  padding: '10px 24px',
                  borderRadius: '999px',
                  background: P.indigoPillBg,
                  border: `2px solid ${P.indigoPillBorder}`,
                  color: P.indigoSoft,
                  fontSize: '24px',
                  fontWeight: 700,
                  letterSpacing: '2px',
                }}
              >
                {badge}
              </div>
              {renderCreatorBadge(avatarUrl, isVi ? 'ĐỐI TÁC XÁC THỰC' : 'VERIFIED PARTNER')}
            </div>
            <div style={{ fontSize: '68px', fontWeight: 900, lineHeight: 1.08 }}>{title}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '28px 34px',
                borderRadius: '24px',
                background: P.panelProof,
                border: `2px solid ${P.indigoBorder}`,
                fontSize: '38px',
                fontWeight: 800,
                color: P.emeraldMetric,
              }}
            >
              {primaryLine}
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '26px 34px',
                borderRadius: '24px',
                background: P.amberCardBg,
                border: `2px solid ${P.amberCardBorder}`,
                fontSize: '36px',
                fontWeight: 800,
                color: P.amberText,
              }}
            >
              {accentLine}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '26px', color: P.textMuted }}>
            <span>{secondaryLine}</span>
            <span>{footerLine}</span>
          </div>
        </div>

        {ogImageUrl ? (
          <div
            style={{
              width: '780px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '32px',
              background: P.panelDark,
              border: `2px solid ${P.indigoBorder}`,
              overflow: 'hidden',
              padding: '20px',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og ImageResponse requires native <img> */}
            <img
              src={ogImageUrl}
              alt=""
              width={740}
              height={912}
              style={{ width: '740px', height: '912px', objectFit: 'cover', borderRadius: '20px' }}
            />
          </div>
        ) : null}
      </div>
    ),
    { width: 1920, height: 1080, headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}

async function handleUiShowcaseCard(
  searchParams: URLSearchParams,
  title: string,
  rawAvatarUrl: string | null,
  isVi: boolean,
  isWidescreen: boolean,
) {
  const rawOgImageUrl = cleanSafeHttpsUrlParam(searchParams, 'ogImage');
  const zoom: '1' | '2' = cleanParam(searchParams, 'zoom', '1', 4) === '2' ? '2' : '1';
  const [ogImageDataUri, avatarDataUri] = await Promise.all([
    resolveSafeImageDataUri(rawOgImageUrl),
    resolveSafeImageDataUri(rawAvatarUrl),
  ]);
  const domain = cleanParam(searchParams, 'domain', 'partner.saas', 80);
  const feature1 = cleanParam(searchParams, 'feature1', 'Verified Workflow Automation', 110);
  const feature2 = cleanParam(searchParams, 'feature2', 'Fast Setup & Clean Output', 110);
  const price = cleanParam(searchParams, 'price', 'Partner Trial Available', 80);
  if (isWidescreen) {
    return renderWidescreenCard({
      cardType: 'ui_showcase',
      title,
      badge: `${domain.toUpperCase()} • 16:9 HD`,
      primaryLine: feature1,
      secondaryLine: feature2,
      accentLine: price,
      footerLine: isVi ? 'Giao diện thực tế' : 'Live Product Showcase',
      ogImageUrl: ogImageDataUri,
      avatarUrl: avatarDataUri,
      isVi,
    });
  }
  return renderUiShowcaseCard({
    title,
    domain,
    ogImageUrl: ogImageDataUri,
    avatarUrl: avatarDataUri,
    feature1,
    feature2,
    price,
    zoom,
    isVi,
  });
}

async function handleCtaCard(
  searchParams: URLSearchParams,
  title: string,
  caption: string,
  rawAvatarUrl: string | null,
  isVi: boolean,
  isWidescreen: boolean,
) {
  const avatarDataUri = await resolveSafeImageDataUri(rawAvatarUrl);
  const coupon = cleanParam(searchParams, 'coupon', '', 40);
  const link = cleanParam(searchParams, 'link', 'Link in Bio & First Comment', 64);
  const disclosure = cleanParam(searchParams, 'disclosure', '#ad • Affiliate Partner', 80);
  if (isWidescreen) {
    return renderWidescreenCard({
      cardType: 'cta',
      title,
      badge: isVi ? 'ƯU ĐÃI ĐỐI TÁC 16:9' : 'PARTNER OFFER 16:9',
      primaryLine: coupon ? `${isVi ? 'MÃ ƯU ĐÃI' : 'CODE'}: ${coupon}` : link,
      secondaryLine: caption || link,
      accentLine: link,
      footerLine: disclosure,
      ogImageUrl: null,
      avatarUrl: avatarDataUri,
      isVi,
    });
  }
  return renderCtaCard({ title, coupon, link, caption, disclosure, avatarUrl: avatarDataUri, isVi });
}

function handleProofCard(
  searchParams: URLSearchParams,
  title: string,
  caption: string,
  isVi: boolean,
  isWidescreen: boolean,
) {
  const category = cleanParam(searchParams, 'category', 'B2B SaaS', 40);
  const metric1 = cleanParam(searchParams, 'metric1', 'Verified ROI Automation', 120);
  const metric2 = cleanParam(searchParams, 'metric2', '10+ hrs/week saved', 100);
  const metric3 = cleanParam(searchParams, 'metric3', 'Partner trial available', 100);
  if (isWidescreen) {
    return renderWidescreenCard({
      cardType: 'proof',
      title,
      badge: `${category.toUpperCase()} • ${isVi ? 'CHỨNG THỰC ROI' : 'VERIFIED PROOF'}`,
      primaryLine: metric1,
      secondaryLine: metric2,
      accentLine: metric3,
      footerLine: caption || (isVi ? 'Báo cáo hiệu quả 16:9' : '16:9 Proof Card'),
      ogImageUrl: null,
      avatarUrl: null,
      isVi,
    });
  }
  return renderProofCard({ title, category, metric1, metric2, metric3, caption, isVi });
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const verified = await verifyRenderCardRequest(searchParams);
  if (!verified.valid) {
    return NextResponse.json(
      { error: verified.reason ?? 'UNAUTHORIZED_CARD_REQUEST' },
      { status: 401 },
    );
  }

  const cardType = cleanParam(searchParams, 'type', 'proof', 24);
  const title = cleanParam(searchParams, 'title', 'Partner SaaS', 80);
  const caption = cleanParam(searchParams, 'caption', '', 120);
  const isVi = cleanParam(searchParams, 'locale', 'en', 8) === 'vi';
  const isWidescreen = cleanParam(searchParams, 'aspectRatio', '9:16', 8) === '16:9';
  const rawAvatarUrl = cleanSafeHttpsUrlParam(searchParams, 'avatar');

  if (cardType === 'ui_showcase') {
    return handleUiShowcaseCard(searchParams, title, rawAvatarUrl, isVi, isWidescreen);
  }
  if (cardType === 'cta') {
    return handleCtaCard(searchParams, title, caption, rawAvatarUrl, isVi, isWidescreen);
  }
  return handleProofCard(searchParams, title, caption, isVi, isWidescreen);
}
