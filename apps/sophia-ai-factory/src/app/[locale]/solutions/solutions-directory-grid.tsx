import React from 'react';
import { Link } from '@/navigation';
import { PRIMARY_SOLUTIONS } from '@/seed/config/solutions-catalog';

export interface SolutionsDirectoryGridProps {
  isVi: boolean;
}

export function SolutionsDirectoryGrid({ isVi }: SolutionsDirectoryGridProps) {
  return (
    <div className="w-full" data-testid="m04-solutions-directory-grid">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {PRIMARY_SOLUTIONS.map((industry) => (
          <Link
            key={industry.slug}
            href={`/solutions/${industry.slug}`}
            className="group bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/30 hover:border-primary/40 rounded-[24px] p-6 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container-high text-on-surface-variant border border-outline-variant/30">
                  {industry.category}
                </span>
                <span className="text-xs text-primary font-semibold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  {isVi ? 'Xem chi tiết' : 'Explore'}
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    arrow_forward
                  </span>
                </span>
              </div>

              <h3 className="font-headline text-xl font-bold text-on-surface group-hover:text-primary transition-colors">
                {isVi ? industry.nameVi : industry.nameEn}
              </h3>

              <p className="text-xs text-on-surface-variant mt-2 line-clamp-2 leading-relaxed">
                {isVi ? industry.heroHeadlineVi : industry.heroHeadlineEn}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-outline-variant/25 flex items-center justify-between text-xs text-on-surface-variant">
              <span>{isVi ? 'Xuất video 60s' : '60s generation'}</span>
              <span className="font-sans tabular-nums font-semibold text-on-surface">
                ${industry.roiComparison.sophiaMonthlyUsd}/mo
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
