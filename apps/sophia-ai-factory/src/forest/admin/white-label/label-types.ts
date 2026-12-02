/**
 * White-Label Manager Preview, Branding Form, and Preset Swatch Types.
 *
 * Layer: forest (UI component composition)
 * @module forest/admin/white-label/label-types
 */

export interface ColorSwatch {
  name: string;
  nameVi?: string;
  hex: string;
}

export interface SidePreviewLabels {
  livePreviewTitle: string;
  livePreviewDescription: string;
  navHome: string;
  navCampaigns: string;
  badge: string;
  heroHeading: string;
  heroSubheading: string;
  primaryCta: string;
  secondaryCta: string;
  sampleCardTitle: string;
  sampleCardDesc: string;
}

export interface FullPreviewLabels {
  title: string;
  subtitle: string;
  navHome: string;
  navCampaigns: string;
  navAnalytics: string;
  badge: string;
  heroHeading: string;
  heroSubheading: string;
  primaryCta: string;
  secondaryCta: string;
  sampleCardTitle: string;
  sampleCardDesc: string;
}

export interface BrandingFormLabels {
  title: string;
  description: string;
  fields: {
    agencyName: string;
    agencyNamePlaceholder: string;
    logoUrl: string;
    logoUrlPlaceholder: string;
    faviconUrl: string;
    faviconUrlPlaceholder: string;
    primaryColor: string;
    primaryColorHelp: string;
    accentColor: string;
    accentColorHelp: string;
    pageTitle: string;
    pageTitlePlaceholder: string;
    footerText: string;
    footerTextPlaceholder: string;
  };
  actions: {
    reset: string;
    save: string;
    saving: string;
  };
}

export const PRESET_SWATCHES: ColorSwatch[] = [
  { name: 'Electric Indigo', nameVi: 'Tím Indigo Điện Quang', hex: '#4338CA' },
  { name: 'Purple Royalty', nameVi: 'Tím Hoàng Gia', hex: '#7C3AED' },
  { name: 'Emerald Mint', nameVi: 'Xanh Ngọc Lục Bảo', hex: '#047857' },
  { name: 'Crimson Rose', nameVi: 'Đỏ Hoa Hồng', hex: '#BE123C' },
  { name: 'Executive Amber', nameVi: 'Hổ Phách Doanh Nghiệp', hex: '#B45309' },
  { name: 'Neon Cyan', nameVi: 'Xanh Neon Cyan', hex: '#0E7490' },
];
