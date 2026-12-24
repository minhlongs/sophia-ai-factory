/**
 * Canonical DS-MKT-01 Cinema Dark Room palette for stateless Edge PNG render cards
 * (`next/og` ImageResponse cannot resolve CSS custom properties at rasterization time).
 *
 * Layer: seed/design-tokens (whitelisted Design Authority root)
 * @module seed/design-tokens/render-card-palette
 */

export const RENDER_CARD_PALETTE = {
  ctaBg: 'linear-gradient(180deg, #090A10 0%, #17153B 55%, #090A10 100%)',
  proofBg: 'linear-gradient(180deg, #090A10 0%, #11131F 50%, #1E1B4B 100%)',
  surfaceInk: '#090A10',
  textPrimary: '#F8F9FC',
  textWhite: '#FFFFFF',
  textMuted: '#94A3B8',
  indigoSoft: '#A5B4FC',
  indigoLight: '#E0E7FF',
  indigoBorder: '#6366F1',
  amberSolid: '#F59E0B',
  amberBright: '#FBBF24',
  amberLabel: '#FCD34D',
  amberText: '#FDE68A',
  amberCaption: '#FEF3C7',
  emeraldMetric: '#34D399',
  blueMetric: '#60A5FA',
  panelDark: 'rgba(17, 19, 31, 0.92)',
  panelProof: 'rgba(30, 27, 75, 0.78)',
  panelMuted: 'rgba(17, 19, 31, 0.9)',
  panelCaption: 'rgba(9, 10, 16, 0.92)',
  amberPillBg: 'rgba(245, 158, 11, 0.16)',
  amberPillBorder: 'rgba(245, 158, 11, 0.55)',
  amberCardBg: 'rgba(245, 158, 11, 0.14)',
  amberCardBorder: 'rgba(245, 158, 11, 0.5)',
  indigoPillBg: 'rgba(99, 102, 241, 0.18)',
  indigoPillBorder: 'rgba(99, 102, 241, 0.55)',
  indigoLinkBorder: 'rgba(99, 102, 241, 0.5)',
  slateBorder: 'rgba(148, 163, 184, 0.35)',
} as const;
