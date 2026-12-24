/**
 * 1-Click Pro NLE XML (Premiere / DaVinci FCPXML 1.10) + CapCut JSON + SRT Export Bar.
 *
 * Zen Design OS V2: semantic tokens only (zero raw hex), bilingual VI/EN,
 * `>= 44px` touch targets, `$0.00` COGS client-side Blob download.
 *
 * @module components/video-studio/pro-handover-toolbar/pro-xml-and-srt-export-bar
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clapperboard, FileCode2, FileJson, Subtitles } from 'lucide-react';
import {
  buildHandoverProExportBundle,
  type HandoverWordTiming,
  type ProHandoverAspectRatio,
} from '@/tree/video/pro-handover-finisher';

export interface ProXmlAndSrtExportBarProps {
  readonly runId: string;
  readonly productName: string;
  readonly videoUrl: string;
  readonly durationSec?: number;
  readonly scriptText?: string;
  readonly wordTimings?: ReadonlyArray<HandoverWordTiming>;
  readonly aspectRatio?: ProHandoverAspectRatio;
  readonly locale: 'vi' | 'en';
}

type ExportFormatKey = 'fcpxml' | 'capcut' | 'srt';

export function triggerTextBlobDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProXmlAndSrtExportBar({
  runId,
  productName,
  videoUrl,
  durationSec,
  scriptText,
  wordTimings,
  aspectRatio = '9:16',
  locale,
}: ProXmlAndSrtExportBarProps) {
  const isVi = locale === 'vi';
  const [downloadedKey, setDownloadedKey] = useState<ExportFormatKey | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleDownload = (format: ExportFormatKey) => {
    setErrorMessage(null);
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    try {
      const bundle = buildHandoverProExportBundle({
        runId,
        productName,
        videoUrl,
        durationSec,
        scriptText,
        wordTimings,
        aspectRatio,
      });

      if (format === 'fcpxml') {
        triggerTextBlobDownload(bundle.fcpxml, bundle.filenames.fcpxml, 'application/xml;charset=utf-8');
      } else if (format === 'capcut') {
        triggerTextBlobDownload(
          bundle.capcutDraftJson,
          bundle.filenames.capcutJson,
          'application/json;charset=utf-8',
        );
      } else {
        const safeSrt =
          bundle.srt || `1\n00:00:00,000 --> 00:00:03,000\n${bundle.productName}\n`;
        triggerTextBlobDownload(safeSrt, bundle.filenames.srt, 'text/plain;charset=utf-8');
      }

      setDownloadedKey(format);
      resetTimerRef.current = setTimeout(() => setDownloadedKey(null), 2500);
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      setDownloadedKey(null);
      setErrorMessage(
        isVi
          ? `Không thể xuất tệp NLE (${detail || 'URL video cần dùng https:// công khai'}).`
          : `Unable to export NLE file (${detail || 'video URL must be a public https:// URL'}).`,
      );
    }
  };

  const title = isVi
    ? 'Xuất Project Dựng Phim 1-Click (NLE XML / CapCut / SRT)'
    : '1-Click Pro NLE Project Export (XML / CapCut / SRT)';
  const subtitle = isVi
    ? 'Mở trực tiếp trên Adobe Premiere Pro, DaVinci Resolve, Final Cut Pro hoặc CapCut Desktop với khung hình & phụ đề đồng bộ.'
    : 'Open directly in Adobe Premiere Pro, DaVinci Resolve, Final Cut Pro, or CapCut Desktop with synced timeline & subtitles.';

  const buttons: ReadonlyArray<{
    readonly key: ExportFormatKey;
    readonly label: string;
    readonly doneLabel: string;
    readonly icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  }> = [
    {
      key: 'fcpxml',
      label: isVi ? 'Xuất Premiere / DaVinci (.fcpxml)' : 'Export Premiere / DaVinci (.fcpxml)',
      doneLabel: isVi ? 'Đã tải .fcpxml' : 'Downloaded .fcpxml',
      icon: FileCode2,
    },
    {
      key: 'capcut',
      label: isVi ? 'Xuất CapCut (.json)' : 'Export CapCut (.json)',
      doneLabel: isVi ? 'Đã tải CapCut .json' : 'Downloaded CapCut .json',
      icon: FileJson,
    },
    {
      key: 'srt',
      label: isVi ? 'Tải Phụ đề (.srt)' : 'Download Subtitles (.srt)',
      doneLabel: isVi ? 'Đã tải .srt' : 'Downloaded .srt',
      icon: Subtitles,
    },
  ];

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold leading-[1.4] tracking-tight text-foreground">
            <Clapperboard className="h-4 w-4 text-primary" aria-hidden="true" />
            {title}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
        >
          {downloadedKey ? (
            <>
              <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />
              {isVi ? 'Đã xuất' : 'Exported'} · {aspectRatio}
            </>
          ) : (
            <>{aspectRatio} · $0.00 COGS</>
          )}
        </span>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {buttons.map((btn) => {
          const isDone = downloadedKey === btn.key;
          const Icon = isDone ? CheckCircle2 : btn.icon;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => handleDownload(btn.key)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold leading-[1.4] text-foreground transition-colors hover:bg-muted"
            >
              <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{isDone ? btn.doneLabel : btn.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
