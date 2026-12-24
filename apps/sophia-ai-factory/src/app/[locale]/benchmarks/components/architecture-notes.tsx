/**
 * Architecture notes panel for benchmarks page.
 */

import React from "react";

export function ArchitectureNotes({ isVi }: { isVi: boolean }) {
  const points = [
    {
      title: isVi ? "Đa nhà cung cấp De-AI v2.0:" : "De-AI v2.0 Multi-provider:",
      desc: isVi
        ? "Tự động chuyển đổi giữa HeyGen Avatar IV & Hyperframes, Google Veo 3.1 Fast (fal.ai 1080p), ElevenLabs v3 và Kling Avatar v2 / OmniHuman v1.5 để đảm bảo độ tin cậy."
        : "Automatic failover across HeyGen Avatar IV & Hyperframes, Google Veo 3.1 Fast (fal.ai 1080p), ElevenLabs v3, and Kling Avatar v2 / OmniHuman v1.5 for production reliability.",
    },
    {
      title: isVi ? "Edge compute:" : "Edge compute:",
      desc: isVi
        ? "Cloudflare Workers với OpenNext đảm bảo độ trễ thấp toàn cầu."
        : "Cloudflare Workers with OpenNext ensures low-latency global distribution.",
    },
    {
      title: isVi ? "Kiểm thử toàn diện:" : "Comprehensive testing:",
      desc: isVi
        ? "24.950+ bài kiểm tra đơn vị và tích hợp, 0 lỗi, đảm bảo chất lượng khi triển khai."
        : "24,950+ unit and integration tests with 0 failures ensures deployment quality.",
    },
    {
      title: isVi ? "CI/CD tự động qua GitHub Actions:" : "Automated GitHub Actions CI/CD:",
      desc: isVi
        ? "Triển khai tự động lên Cloudflare Workers kèm xác thực khớp mã SHA trực tiếp tại /api/version."
        : "Automated Cloudflare Workers deployment with live /api/version SHA parity verification.",
    },
  ];

  return (
    <div className="bg-surface-container-lowest rounded-[24px] border border-outline-variant/30 p-6">
      <h2 className="font-headline text-lg font-bold text-on-surface mb-3">
        {isVi ? "Kiến Trúc Đảm Bảo Hiệu Suất" : "Architecture Ensuring Performance"}
      </h2>
      <ul className="space-y-2.5 text-sm text-on-surface-variant">
        {points.map((pt) => (
          <li key={pt.title} className="flex items-start gap-2">
            <span className="text-primary font-bold mt-0.5">&#10003;</span>
            <span>
              <strong className="font-semibold text-on-surface">{pt.title}</strong> {pt.desc}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
