'use client';

/**
 * Zero-Key Preview Studio (Wave C.2 — PR #358 Final Correctness Seal).
 *
 * Allows an authenticated operator with NO BYOK API key to generate a
 * deterministic preview script via the existing stateless `fixture_preview`
 * action, edit & locally approve an immutable snapshot, and render/play/download
 * a real portrait 320x576 MP4 directly in the browser using `renderPilotMp4Blob`
 * (`encodePilotSlidesToMp4`) with 0 MCU and zero commercial side effects.
 *
 * @module components/first-value/zero-key-preview-studio
 */

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import { renderPilotMp4Blob } from './pilot-browser-mp4-renderer';

type PreviewPhase = 'DRAFT' | 'PENDING_LOCAL_REVIEW' | 'LOCALLY_APPROVED' | 'RENDERING' | 'RENDERED' | 'FAILED';

const MAX_PREVIEW_SCENES = 6;

interface ApprovedPreviewSnapshot {
  readonly orgId: string;
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly scriptText: string;
  readonly revision: number;
}

export interface PreviewHandoffSnapshot {
  readonly orgId: string;
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly scriptText: string;
  readonly revision: number;
  readonly provenance: 'FIXTURE_SCRIPT' | 'USER_EDITED_SCRIPT';
  readonly contentLanguage: 'vi';
}

export interface ZeroKeyPreviewStudioProps {
  readonly orgId: string;
  readonly enabled?: boolean;
  readonly onUpgradeToByok?: (snapshot: PreviewHandoffSnapshot) => void;
}

export function isZeroKeyPreviewEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_ZERO_KEY_PREVIEW === 'true';
}

function parseScriptLines(rawText: string): string[] {
  return rawText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function buildScriptOutputFromSnapshot(snapshot: ApprovedPreviewSnapshot): ScriptOutput {
  const lines = parseScriptLines(snapshot.scriptText);
  const safeLines = lines.length > 0 ? lines : [snapshot.topic];
  const perScene = Math.max(5, Math.floor((snapshot.durationSec - 4) / safeLines.length));
  return {
    title: snapshot.topic,
    total_duration: snapshot.durationSec,
    scenes: safeLines.map((narration, index) => ({
      scene_number: index + 1,
      duration_estimate: perScene,
      visual_description: narration,
      narration,
    })),
  };
}

function PreviewStudioInputs({
  topic,
  durationSec,
  audience,
  onTopicChange,
  onDurationChange,
  onAudienceChange,
}: {
  readonly topic: string;
  readonly durationSec: number;
  readonly audience: string;
  readonly onTopicChange: (v: string) => void;
  readonly onDurationChange: (v: number) => void;
  readonly onAudienceChange: (v: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-2">
        Chủ đề video
        <input
          type="text"
          data-testid="preview-topic-input"
          value={topic}
          onChange={(e) => onTopicChange(e.target.value)}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-sm text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Thời lượng (30–45 giây)
        <select
          data-testid="preview-duration-select"
          value={durationSec}
          onChange={(e) => onDurationChange(Number(e.target.value))}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value={30}>30 giây</option>
          <option value={35}>35 giây</option>
          <option value={45}>45 giây</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-3">
        Đối tượng mục tiêu
        <input
          type="text"
          data-testid="preview-audience-input"
          value={audience}
          onChange={(e) => onAudienceChange(e.target.value)}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-sm text-foreground"
        />
      </label>
    </div>
  );
}

function PreviewStudioActions({
  isRendering,
  scriptText,
  revision,
  approvedSnapshot,
  phase,
  scriptSource,
  onGeneratePreview,
  onApproveLocalDraft,
  onRenderMp4,
  onUpgradeToByok,
}: {
  readonly isRendering: boolean;
  readonly scriptText: string;
  readonly revision: number;
  readonly approvedSnapshot: ApprovedPreviewSnapshot | null;
  readonly phase: PreviewPhase;
  readonly scriptSource: 'FIXTURE_SCRIPT' | 'USER_EDITED_SCRIPT';
  readonly onGeneratePreview: () => void;
  readonly onApproveLocalDraft: () => void;
  readonly onRenderMp4: () => void;
  readonly onUpgradeToByok?: (snapshot: PreviewHandoffSnapshot) => void;
}) {
  const canRenderOrUpgrade =
    approvedSnapshot && (phase === 'LOCALLY_APPROVED' || phase === 'RENDERING' || phase === 'RENDERED');

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        data-testid="preview-generate-script-btn"
        disabled={isRendering}
        onClick={onGeneratePreview}
        className="min-h-[44px] rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
      >
        1. Tạo kịch bản xem trước (0 MCU)
      </button>
      {scriptText ? (
        <button
          type="button"
          data-testid="preview-local-approve-btn"
          disabled={isRendering}
          onClick={onApproveLocalDraft}
          className="min-h-[44px] rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary-text disabled:opacity-50"
        >
          2. Phê duyệt cục bộ bản nháp (Rev #{revision})
        </button>
      ) : null}
      {canRenderOrUpgrade ? (
        <>
          <button
            type="button"
            data-testid="preview-render-mp4-btn"
            disabled={isRendering}
            onClick={onRenderMp4}
            className="min-h-[44px] rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {isRendering ? 'Đang render MP4...' : '3. Render Video MP4 (320×576 • 0 MCU)'}
          </button>
          {onUpgradeToByok ? (
            <button
              type="button"
              data-testid="preview-upgrade-to-byok-btn"
              disabled={isRendering}
              onClick={() =>
                onUpgradeToByok({
                  ...approvedSnapshot,
                  provenance: scriptSource,
                  contentLanguage: 'vi',
                })
              }
              className="min-h-[44px] rounded-full border border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
            >
              Nâng cấp nội dung với AI
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function PreviewRenderedVideoBox({
  videoUrl,
  videoBytes,
  videoDurationSec,
  videoRevision,
}: {
  readonly videoUrl: string;
  readonly videoBytes: number;
  readonly videoDurationSec: number;
  readonly videoRevision: number;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-4">
      <p className="text-xs font-medium text-foreground">
        Video MP4 đã render ({videoBytes.toLocaleString()} bytes • ~{videoDurationSec}s • 320×576 • SILENT_VIDEO_ONLY)
      </p>
      <video
        data-testid="preview-video-player"
        src={videoUrl}
        controls
        playsInline
        className="mx-auto max-h-[360px] rounded-lg border border-border"
      />
      <a
        data-testid="preview-download-mp4-btn"
        href={videoUrl}
        download={`sophia-zero-key-preview-r${videoRevision}.mp4`}
        className="inline-flex min-h-[44px] items-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
      >
        4. Tải xuống Video MP4
      </a>
    </div>
  );
}

async function requestFixturePreviewScript(params: {
  readonly orgId: string;
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly signal: AbortSignal;
}): Promise<{ readonly scriptText?: string; readonly error?: string }> {
  const resp = await fetch('/api/first-value', {
    method: 'POST',
    credentials: 'include',
    signal: params.signal,
    headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
    body: JSON.stringify({
      action: 'fixture_preview',
      orgId: params.orgId,
      topic: params.topic,
      audience: params.audience,
      durationSec: params.durationSec,
    }),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    script?: { title?: string; scenes?: Array<{ narration?: string }> };
  };
  if (!resp.ok || json.ok === false || !json.script || !Array.isArray(json.script.scenes)) {
    return { error: json.error || `HTTP ${resp.status}` };
  }
  const joined = json.script.scenes
    .map((s) => (typeof s?.narration === 'string' ? s.narration.trim() : ''))
    .filter(Boolean)
    .join('\n');
  if (!joined) {
    return { error: 'Phản hồi kịch bản mô phỏng không hợp lệ hoặc rỗng.' };
  }
  return { scriptText: joined };
}

function validateLocalDraftText(scriptText: string): string | null {
  const lines = parseScriptLines(scriptText);
  if (lines.length === 0) return 'Kịch bản không được để trống trước khi phê duyệt.';
  if (lines.length > MAX_PREVIEW_SCENES) {
    return `Preview Studio hỗ trợ tối đa ${MAX_PREVIEW_SCENES} cảnh (hiện có ${lines.length} dòng). Vui lòng rút gọn để tránh cắt xén nội dung.`;
  }
  return null;
}

function PreviewStudioHeader({
  scriptSource,
}: {
  readonly scriptSource: 'FIXTURE_SCRIPT' | 'USER_EDITED_SCRIPT';
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Preview Studio Không Cần Khóa API (0 MCU)
        </h2>
        <p className="text-xs text-muted-foreground">
          Tạo kịch bản mô phỏng, chỉnh sửa, phê duyệt cục bộ và xuất video MP4 320×576 ngay trên trình duyệt mà không cần khóa BYOK.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">LOCAL_SIMULATION_NO_BYOK</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">{scriptSource}</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">BROWSER_GENERATED</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">SILENT_VIDEO_ONLY</span>
      </div>
    </div>
  );
}

async function renderPreviewSnapshotMp4(snapshot: ApprovedPreviewSnapshot) {
  const script = buildScriptOutputFromSnapshot(snapshot);
  return renderPilotMp4Blob({
    artifactId: `preview-r${snapshot.revision}`,
    script,
    ctaText: 'Xem tài liệu giáo dục bảo mật (LOCAL_SIMULATION_NO_BYOK)',
    shortUrl: 'LOCAL_SIMULATION_NO_BYOK • SILENT_VIDEO',
    disclosureTag: '#AD • LOCAL_SIMULATION_NO_BYOK',
    aspectRatio: '9:16',
  });
}

function PreviewScriptEditorBox({
  scriptText,
  onChange,
}: {
  readonly scriptText: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      Kịch bản cục bộ (tối đa {MAX_PREVIEW_SCENES} cảnh, mỗi dòng là 1 cảnh • chỉnh sửa sẽ hủy phê duyệt cũ)
      <textarea
        data-testid="preview-script-editor"
        rows={5}
        value={scriptText}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-border bg-background p-3 text-sm text-foreground"
      />
    </label>
  );
}

function useZeroKeyPreviewEffects(params: {
  readonly orgId: string;
  readonly runTokenRef: MutableRefObject<number>;
  readonly abortRef: MutableRefObject<AbortController | null>;
  readonly isEncodingRef: MutableRefObject<boolean>;
  readonly videoUrlRef: MutableRefObject<string | null>;
  readonly setScriptText: (v: string) => void;
  readonly setApprovedSnapshot: (v: ApprovedPreviewSnapshot | null) => void;
  readonly setError: (v: string | null) => void;
  readonly setVideoUrl: (v: string | null) => void;
  readonly setVideoRevision: (v: number) => void;
  readonly setVideoBytes: (v: number) => void;
  readonly setVideoDurationSec: (v: number) => void;
  readonly setPhase: (v: PreviewPhase) => void;
}) {
  const {
    orgId,
    runTokenRef,
    abortRef,
    isEncodingRef,
    videoUrlRef,
    setScriptText,
    setApprovedSnapshot,
    setError,
    setVideoUrl,
    setVideoRevision,
    setVideoBytes,
    setVideoDurationSec,
    setPhase,
  } = params;

  useEffect(() => {
    runTokenRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    isEncodingRef.current = false;
    setScriptText('');
    setApprovedSnapshot(null);
    setError(null);
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    setVideoUrl(null);
    setVideoRevision(0);
    setVideoBytes(0);
    setVideoDurationSec(0);
    setPhase('DRAFT');
  }, [
    orgId,
    runTokenRef,
    abortRef,
    isEncodingRef,
    videoUrlRef,
    setScriptText,
    setApprovedSnapshot,
    setError,
    setVideoUrl,
    setVideoRevision,
    setVideoBytes,
    setVideoDurationSec,
    setPhase,
  ]);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      abortRef.current?.abort();
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
    };
  }, [runTokenRef, abortRef, videoUrlRef]);
}

function PreviewStudioOutputs({
  approvedSnapshot,
  onUpgradeToByok,
  scriptText,
  error,
  videoUrl,
  videoBytes,
  videoDurationSec,
  videoRevision,
  onScriptEdit,
}: {
  readonly approvedSnapshot: ApprovedPreviewSnapshot | null;
  readonly onUpgradeToByok?: (snapshot: PreviewHandoffSnapshot) => void;
  readonly scriptText: string;
  readonly error: string | null;
  readonly videoUrl: string | null;
  readonly videoBytes: number;
  readonly videoDurationSec: number;
  readonly videoRevision: number;
  readonly onScriptEdit: (nextText: string) => void;
}) {
  return (
    <>
      {approvedSnapshot && onUpgradeToByok ? (
        <p className="text-xs text-muted-foreground">
          Giữ nguyên chủ đề và kịch bản đã chuẩn bị. Kết nối API key để tiếp tục khi tài khoản đủ điều kiện.
        </p>
      ) : null}

      {scriptText ? (
        <PreviewScriptEditorBox scriptText={scriptText} onChange={onScriptEdit} />
      ) : null}

      {error ? (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      {videoUrl ? (
        <PreviewRenderedVideoBox
          videoUrl={videoUrl}
          videoBytes={videoBytes}
          videoDurationSec={videoDurationSec}
          videoRevision={videoRevision}
        />
      ) : null}
    </>
  );
}

export function ZeroKeyPreviewStudio({ orgId, enabled, onUpgradeToByok }: ZeroKeyPreviewStudioProps) {
  const isEnabled = enabled ?? isZeroKeyPreviewEnabled();
  const [topic, setTopic] = useState('Cách đánh giá bảo mật sàn giao dịch crypto an toàn cho người mới tại Việt Nam');
  const [audience, setAudience] = useState('Người mới tìm hiểu tài sản số');
  const [durationSec, setDurationSec] = useState(35);
  const [scriptText, setScriptText] = useState('');
  const [scriptSource, setScriptSource] = useState<'FIXTURE_SCRIPT' | 'USER_EDITED_SCRIPT'>('FIXTURE_SCRIPT');
  const [revision, setRevision] = useState(0);
  const [approvedSnapshot, setApprovedSnapshot] = useState<ApprovedPreviewSnapshot | null>(null);
  const [phase, setPhase] = useState<PreviewPhase>('DRAFT');
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoRevision, setVideoRevision] = useState<number>(0);
  const [videoBytes, setVideoBytes] = useState<number>(0);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);

  const runTokenRef = useRef(0);
  const isEncodingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  function revokeCurrentMedia() {
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    setVideoUrl(null);
    setVideoRevision(0);
    setVideoBytes(0);
    setVideoDurationSec(0);
  }

  function invalidatePendingAndApproval(nextPhase: PreviewPhase) {
    runTokenRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setApprovedSnapshot(null);
    setError(null);
    revokeCurrentMedia();
    setPhase(nextPhase);
  }

  useZeroKeyPreviewEffects({
    orgId,
    runTokenRef,
    abortRef,
    isEncodingRef,
    videoUrlRef,
    setScriptText,
    setApprovedSnapshot,
    setError,
    setVideoUrl,
    setVideoRevision,
    setVideoBytes,
    setVideoDurationSec,
    setPhase,
  });

  if (!isEnabled) return null;

  const isRendering = phase === 'RENDERING';

  async function handleGeneratePreview() {
    if (!topic.trim() || !audience.trim()) {
      setError('Vui lòng nhập đầy đủ chủ đề và đối tượng mục tiêu.');
      setPhase('FAILED');
      return;
    }
    invalidatePendingAndApproval('DRAFT');
    const token = runTokenRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await requestFixturePreviewScript({
        orgId,
        topic: topic.trim(),
        audience: audience.trim(),
        durationSec,
        signal: controller.signal,
      });
      if (runTokenRef.current !== token) return;
      if (result.error || !result.scriptText) {
        setError(result.error ?? 'Phản hồi kịch bản mô phỏng không hợp lệ hoặc rỗng.');
        setPhase('FAILED');
        return;
      }
      setScriptText(result.scriptText);
      setScriptSource('FIXTURE_SCRIPT');
      setRevision((r) => r + 1);
      setPhase('PENDING_LOCAL_REVIEW');
    } catch (err) {
      if (runTokenRef.current !== token) return;
      setError(err instanceof Error ? err.message : 'Network error');
      setPhase('FAILED');
    }
  }

  function handleApproveLocalDraft() {
    if (isRendering || isEncodingRef.current) return;
    const validationErr = validateLocalDraftText(scriptText);
    if (validationErr) {
      setError(validationErr);
      setPhase('FAILED');
      return;
    }
    setError(null);
    setApprovedSnapshot({
      orgId,
      topic: topic.trim(),
      audience: audience.trim(),
      durationSec,
      scriptText,
      revision,
    });
    setPhase('LOCALLY_APPROVED');
  }

  async function handleRenderMp4() {
    if (phase !== 'LOCALLY_APPROVED' || !approvedSnapshot || isEncodingRef.current) return;
    const snapshot = approvedSnapshot;
    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    isEncodingRef.current = true;
    setError(null);
    revokeCurrentMedia();
    setPhase('RENDERING');

    try {
      const { encoded, blob } = await renderPreviewSnapshotMp4(snapshot);
      if (runTokenRef.current !== token) return;
      const url = URL.createObjectURL(blob);
      videoUrlRef.current = url;
      setVideoUrl(url);
      setVideoRevision(snapshot.revision);
      setVideoBytes(encoded.bytes.byteLength);
      setVideoDurationSec(encoded.durationSec);
      setPhase('RENDERED');
    } catch (err) {
      if (runTokenRef.current !== token) return;
      setError(err instanceof Error ? err.message : 'Render failed');
      setPhase('FAILED');
    } finally {
      isEncodingRef.current = false;
    }
  }

  function updateBriefField<T>(setter: (val: T) => void, val: T) {
    setter(val);
    invalidatePendingAndApproval(scriptText ? 'PENDING_LOCAL_REVIEW' : 'DRAFT');
  }

  return (
    <section
      data-testid="zero-key-preview-studio"
      className="rounded-2xl border border-primary/30 bg-card p-5 space-y-4"
    >
      <PreviewStudioHeader scriptSource={scriptSource} />

      <PreviewStudioInputs
        topic={topic}
        durationSec={durationSec}
        audience={audience}
        onTopicChange={(v) => updateBriefField(setTopic, v)}
        onDurationChange={(v) => updateBriefField(setDurationSec, v)}
        onAudienceChange={(v) => updateBriefField(setAudience, v)}
      />

      <PreviewStudioActions
        isRendering={isRendering}
        scriptText={scriptText}
        revision={revision}
        approvedSnapshot={approvedSnapshot}
        phase={phase}
        scriptSource={scriptSource}
        onGeneratePreview={() => void handleGeneratePreview()}
        onApproveLocalDraft={handleApproveLocalDraft}
        onRenderMp4={() => void handleRenderMp4()}
        onUpgradeToByok={onUpgradeToByok}
      />

      <PreviewStudioOutputs
        approvedSnapshot={approvedSnapshot}
        onUpgradeToByok={onUpgradeToByok}
        scriptText={scriptText}
        error={error}
        videoUrl={videoUrl}
        videoBytes={videoBytes}
        videoDurationSec={videoDurationSec}
        videoRevision={videoRevision}
        onScriptEdit={(nextText) => {
          setScriptText(nextText);
          setScriptSource('USER_EDITED_SCRIPT');
          setRevision((r) => r + 1);
          invalidatePendingAndApproval('PENDING_LOCAL_REVIEW');
        }}
      />
    </section>
  );
}
