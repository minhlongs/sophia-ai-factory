/**
 * Multi-provider benchmark comparison table.
 */

import React from "react";
import type { ProviderComparison } from "./types";

interface ProviderTableProps {
  providers: ProviderComparison[];
  isVi: boolean;
}

export function ProviderComparisonTable({ providers, isVi }: ProviderTableProps) {
  return (
    <div className="mb-0">
      <h2 className="text-xl font-bold text-on-surface mb-6">
        {isVi ? "So Sánh Các Nhà Cung Cấp AI Video" : "Multi-Provider Comparison"}
      </h2>

      {/* Mobile stacked cards (< 640px): zero horizontal clipping at 390px/360px */}
      <div className="sm:hidden flex flex-col gap-3" data-testid="m06-provider-mobile-cards">
        {providers.map((p) => (
          <div
            key={p.name}
            className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4 space-y-2.5"
          >
            <div className="font-headline text-sm font-bold text-on-surface">{p.name}</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-on-surface-variant">{isVi ? "Tỷ lệ thành công" : "Success Rate"}</div>
                <div className="font-sans font-semibold text-on-surface tabular-nums">{p.successRate}</div>
              </div>
              <div>
                <div className="text-on-surface-variant">{isVi ? "Thời gian TB" : "Avg Time"}</div>
                <div className="font-sans font-semibold text-on-surface tabular-nums">{p.avgTime}</div>
              </div>
              <div className="col-span-2">
                <div className="text-on-surface-variant">{isVi ? "Ngôn ngữ" : "Languages"}</div>
                <div className="font-sans font-semibold text-on-surface tabular-nums">{p.languages}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop/tablet 4-column table (>= 640px) */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-outline-variant/30">
              <th className="text-left py-3 px-4 text-sm font-semibold text-on-surface-variant whitespace-nowrap">
                {isVi ? "Nhà cung cấp" : "Provider"}
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-on-surface-variant whitespace-nowrap">
                {isVi ? "Tỷ lệ thành công" : "Success Rate"}
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-on-surface-variant whitespace-nowrap">
                {isVi ? "Thời gian TB" : "Avg Time"}
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-on-surface-variant whitespace-nowrap">
                {isVi ? "Ngôn ngữ" : "Languages"}
              </th>
            </tr>
          </thead>
          <tbody>
            {providers.map((p) => (
              <tr key={p.name} className="border-b border-outline-variant/30 hover:bg-surface-container/50 transition-colors">
                <td className="py-3 px-4 text-sm font-medium text-on-surface whitespace-nowrap">{p.name}</td>
                <td className="py-3 px-4 text-sm text-on-surface-variant whitespace-nowrap tabular-nums">{p.successRate}</td>
                <td className="py-3 px-4 text-sm text-on-surface-variant whitespace-nowrap tabular-nums">{p.avgTime}</td>
                <td className="py-3 px-4 text-sm text-on-surface-variant whitespace-nowrap tabular-nums">{p.languages}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-on-surface-variant mt-3">
        {isVi
          ? "Sophia tự động chọn nhà cung cấp tốt nhất dựa trên loại video và yêu cầu. Nếu một nhà cung cấp thất bại, hệ thống sẽ tự động chuyển sang nhà cung cấp khác."
          : "Sophia automatically selects the best provider based on video type and requirements. If one provider fails, the system automatically falls back to another."}
      </p>
    </div>
  );
}
