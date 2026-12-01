"use client";

import { useState, useMemo } from "react";
import { DocumentSection, type DocumentGroup } from "./document-section";

type DocumentCategory = "corporate" | "financial" | "legal" | "team" | "product" | "market";

const DOCUMENT_GROUPS: Record<DocumentCategory, DocumentGroup> = {
  corporate: {
    label: { vi: "Doanh nghiệp", en: "Corporate" },
    icon: "shield_lock",
    docs: [
      {
        name: { vi: "Kế hoạch Kinh doanh", en: "Business Plan" },
        description: { vi: "Kế hoạch chiến lược toàn diện và các cột mốc tăng trưởng", en: "Full strategic plan and milestones" },
        path: "/docs/investors/business-plan.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Bảng Cơ cấu Vốn (Cap Table)", en: "Cap Table" },
        description: { vi: "Cơ cấu cổ đông và tỷ lệ sở hữu hiện tại", en: "Current cap table with shareholder breakdown" },
        path: "/docs/investors/cap-table.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Thỏa thuận Cổ đông", en: "Shareholder Agreements" },
        description: { vi: "Các điều khoản thỏa thuận và quyền biểu quyết", en: "Agreements and voting rights" },
        path: "/docs/investors/shareholder-agreements.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Hồ sơ Gọi vốn (12 trang)", en: "Investor Deck (12 slides)" },
        description: { vi: "Bản trình bày gọi vốn cho nhà đầu tư", en: "Pitch deck for fundraising" },
        path: "/docs/investors/investor-deck.pdf",
        access: "nda",
      },
    ],
  },
  financial: {
    label: { vi: "Tài chính", en: "Financial" },
    icon: "monitoring",
    docs: [
      {
        name: { vi: "Báo cáo Lãi Lỗ (12 tháng gần nhất)", en: "P&L Statement (last 12 mo)" },
        description: { vi: "Tổng hợp doanh thu, chi phí và kết quả kinh doanh", en: "Income statement summary" },
        path: "/docs/investors/pnl.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Bảng Cân đối Kế toán", en: "Balance Sheet" },
        description: { vi: "Tài sản, công nợ và vốn chủ sở hữu", en: "Assets, liabilities, equity" },
        path: "/docs/investors/balance-sheet.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Kinh tế Đơn vị (Unit Economics)", en: "Unit Economics" },
        description: { vi: "Phân tích CAC, LTV và tỷ lệ rời bỏ (churn)", en: "CAC, LTV, churn analysis" },
        path: "/docs/investors/unit-economics.pdf",
        access: "nda",
      },
      {
        name: { vi: "Nhật ký Kiểm toán (Chuẩn SOX)", en: "Audit Trail (SOX-compliant)" },
        description: { vi: "Nhật ký giao dịch có chuỗi băm toàn vẹn", en: "Transaction logs with hash chain" },
        path: "/docs/investors/audit-trail.pdf",
        access: "restricted",
      },
    ],
  },
  legal: {
    label: { vi: "Pháp lý", en: "Legal" },
    icon: "gavel",
    docs: [
      {
        name: { vi: "Giấy chứng nhận Thành lập", en: "Certificate of Incorporation" },
        description: { vi: "Hồ sơ đăng ký pháp nhân doanh nghiệp", en: "Entity registration" },
        path: "/docs/investors/certificate-of-incorporation.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Thỏa thuận Chuyển nhượng Sở hữu Trí tuệ", en: "IP Assignment Agreements" },
        description: { vi: "Cam kết chuyển nhượng quyền SHTT của nhà sáng lập và nhân sự", en: "Founder and employee IP assignments" },
        path: "/docs/investors/ip-assignments.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Kiến trúc Bảo mật & Mã hóa BYOK", en: "Security & BYOK Encryption Architecture" },
        description: { vi: "Cô lập khóa AES-256-GCM và quản trị Cloudflare D1", en: "AES-256-GCM key isolation & Cloudflare D1 governance" },
        path: "/docs/investors/security-architecture.pdf",
        access: "nda",
      },
      {
        name: { vi: "Mẫu Điều khoản Đầu tư (Term Sheet)", en: "Term Sheet Template" },
        description: { vi: "Bản thảo điều khoản đầu tư vòng Series A", en: "Series A term sheet (draft)" },
        path: "/docs/investors/term-sheet-template.pdf",
        access: "restricted",
      },
    ],
  },
  team: {
    label: { vi: "Đội ngũ", en: "Team" },
    icon: "groups",
    docs: [
      {
        name: { vi: "Sơ đồ Tổ chức", en: "Org Chart" },
        description: { vi: "Cấu trúc tổ chức và phân bổ nhân sự hiện tại", en: "Current organizational structure" },
        path: "/docs/investors/org-chart.pdf",
        access: "public",
      },
      {
        name: { vi: "Hồ sơ Nhà sáng lập", en: "Founder Bios" },
        description: { vi: "Kinh nghiệm và nền tảng của đội ngũ sáng lập", en: "Background of founding team" },
        path: "/docs/investors/founder-bios.pdf",
        access: "nda",
      },
      {
        name: { vi: "Hội đồng Cố vấn", en: "Board Advisors (track)" },
        description: { vi: "Hồ sơ các chuyên gia cố vấn trong ngành", en: "Track of industry veterans" },
        path: "/docs/investors/board-advisors.pdf",
        access: "nda",
      },
    ],
  },
  product: {
    label: { vi: "Sản phẩm", en: "Product" },
    icon: "inventory_2",
    docs: [
      {
        name: { vi: "Lộ trình Sản phẩm", en: "Product Roadmap" },
        description: { vi: "Kế hoạch phát triển sản phẩm trong 12 tháng tới", en: "Next 12-month roadmap" },
        path: "/docs/investors/product-roadmap.pdf",
        access: "nda",
      },
      {
        name: { vi: "Kiến trúc Kỹ thuật", en: "Technical Architecture" },
        description: { vi: "Tổng quan hệ thống và nền tảng công nghệ", en: "System overview and tech stack" },
        path: "/docs/investors/tech-architecture.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Tính năng Gói MASTER Doanh nghiệp", en: "MASTER Enterprise Features" },
        description: { vi: "Đặc tả tính năng dành cho gói doanh nghiệp", en: "Enterprise tier feature spec" },
        path: "/docs/investors/master-enterprise.pdf",
        access: "restricted",
      },
      {
        name: { vi: "Bản giới thiệu Chợ Quy trình SOP", en: "SOP Marketplace Demo" },
        description: { vi: "Hướng dẫn trải nghiệm chợ quy trình công khai", en: "Public-facing marketplace walkthrough" },
        path: "/docs/investors/sop-marketplace-demo.pdf",
        access: "public",
      },
    ],
  },
  market: {
    label: { vi: "Thị trường", en: "Market" },
    icon: "trending_up",
    docs: [
      {
        name: { vi: "Phân tích Quy mô Thị trường TAM/SAM/SOM", en: "TAM/SAM/SOM Analysis" },
        description: { vi: "Ước tính tổng quy mô thị trường mục tiêu", en: "Total addressable market sizing" },
        path: "/docs/investors/tam-sam-som.pdf",
        access: "nda",
      },
      {
        name: { vi: "Kế hoạch Mở rộng Đa ngôn ngữ", en: "Multi-language Expansion Plan" },
        description: { vi: "Chiến lược thâm nhập thị trường Tây Ban Nha và Thái Lan", en: "ES/TH market entry strategy" },
        path: "/docs/investors/multi-lang-expansion.pdf",
        access: "nda",
      },
      {
        name: { vi: "Kết quả Thử nghiệm Kênh Phân phối", en: "Channel Testing Results" },
        description: { vi: "Dữ liệu hiệu suất triển khai trên YouTube và TikTok", en: "YouTube/TikTok performance data" },
        path: "/docs/investors/channel-testing.pdf",
        access: "restricted",
      },
    ],
  },
};

type TabKey = DocumentCategory;

const TABS = (Object.keys(DOCUMENT_GROUPS) as TabKey[]).map((key) => ({
  key,
  label: DOCUMENT_GROUPS[key].label,
  icon: DOCUMENT_GROUPS[key].icon,
}));

export default function DataRoom({ locale = "vi" }: { locale?: "vi" | "en" }) {
  const [activeTab, setActiveTab] = useState<TabKey>("corporate");
  const [searchQuery, setSearchQuery] = useState("");
  const isVi = locale === "vi";

  const visibleTabs = useMemo(() => {
    if (!searchQuery.trim()) return TABS;
    const q = searchQuery.toLowerCase();
    return TABS.filter((t) => {
      const group = DOCUMENT_GROUPS[t.key];
      return (
        t.label.vi.toLowerCase().includes(q) ||
        t.label.en.toLowerCase().includes(q) ||
        group.docs.some(
          (d) =>
            d.name.vi.toLowerCase().includes(q) ||
            d.name.en.toLowerCase().includes(q) ||
            d.description.vi.toLowerCase().includes(q) ||
            d.description.en.toLowerCase().includes(q)
        )
      );
    });
  }, [searchQuery]);

  return (
    <div className="mx-auto max-w-6xl px-2 py-4 sm:px-4 sm:py-6">
      <div className="mb-6 rounded-2xl border border-outline-variant/30 bg-surface-container-high px-5 py-5 text-on-surface">
        <h2 className="text-xl font-bold tracking-tight text-on-surface">
          {isVi ? "Kho Tài Liệu Nhà Đầu Tư (NDA)" : "Investor Data Room"}
        </h2>
        <p className="mt-1.5 text-sm text-on-surface-variant">
          {isVi
            ? "Quyền truy cập hạn chế — mọi tài liệu đều bảo mật và chỉ dành cho nhà đầu tư đủ điều kiện. Tải xuống đồng nghĩa với việc chấp nhận điều khoản NDA."
            : "Restricted access — all documents are confidential and intended for qualified investors only. Downloading implies acceptance of our NDA terms."}
        </p>
      </div>
      <div className="mb-5">
        <input
          type="search"
          placeholder={isVi ? "Tìm kiếm tài liệu nhà đầu tư…" : "Search documents…"}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-outline-variant/30 bg-surface-container px-4 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
        />
      </div>
      <div className="mb-6 flex flex-wrap gap-2 border-b border-outline-variant/30 pb-3">
        {visibleTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-primary text-on-primary"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {tab.icon}
            </span>
            <span>{tab.label[locale]}</span>
          </button>
        ))}
      </div>
      <DocumentSection group={DOCUMENT_GROUPS[activeTab]} locale={locale} />
    </div>
  );
}
