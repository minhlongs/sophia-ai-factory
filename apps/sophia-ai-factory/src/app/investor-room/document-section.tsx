"use client";

import { useMemo } from "react";

export type LocalizedText = {
  vi: string;
  en: string;
};

export type DocumentGroup = {
  label: LocalizedText;
  icon: string;
  docs: {
    name: LocalizedText;
    description: LocalizedText;
    path: string;
    access: "restricted" | "nda" | "public";
  }[];
};

type AccessBadgeProps = {
  access: "restricted" | "nda" | "public";
  locale?: "vi" | "en";
};

function AccessBadge({ access, locale = "vi" }: AccessBadgeProps) {
  const isVi = locale === "vi";
  const styles: Record<string, string> = {
    restricted: "border-error/40 bg-error-container/40 text-error",
    nda: "border-tertiary/40 bg-tertiary/15 text-tertiary",
    public: "border-primary/30 bg-primary/15 text-primary",
  };
  const labels: Record<string, string> = {
    restricted: isVi ? "Hạn chế" : "Restricted",
    nda: isVi ? "Yêu cầu NDA" : "NDA Required",
    public: isVi ? "Công khai" : "Public",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[access] || styles.public}`}>
      {labels[access] || access}
    </span>
  );
}

export function DocumentSection({
  group,
  locale = "vi",
}: {
  group: DocumentGroup;
  locale?: "vi" | "en";
}) {
  const docs = useMemo(() => group.docs, [group]);
  const isVi = locale === "vi";

  return (
    <div>
      <div className="mb-4 flex items-center gap-2.5">
        <span className="material-symbols-outlined text-[24px] text-primary" aria-hidden="true">
          {group.icon}
        </span>
        <h3 className="text-xl font-semibold text-on-surface">{group.label[locale]}</h3>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {docs.map((doc) => (
          <a
            key={doc.path + doc.name.en}
            href={doc.path}
            className="group rounded-xl border border-outline-variant/30 bg-surface-container p-4 transition hover:border-primary/50 hover:bg-surface-container-high"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-on-surface">{doc.name[locale]}</h4>
              <AccessBadge access={doc.access} locale={locale} />
            </div>
            <p className="mb-3 text-xs text-on-surface-variant">{doc.description[locale]}</p>
            <span className="inline-flex min-h-[44px] items-center text-xs font-medium text-primary group-hover:underline">
              {isVi ? "Tải PDF →" : "Download PDF →"}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
