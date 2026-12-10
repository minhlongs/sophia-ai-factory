'use client';

import { useState, useEffect, useRef, type FormEvent } from 'react';

import { useTranslations } from 'next-intl';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  Input,
  Textarea,
  Badge,
} from '@/components/stitch/ui';
import {
  estimateVideoCost,
  submitVideoGeneration,
  type VideoStudioUserContext,
  type CostEstimate,
} from '../actions';
import { CostEstimateDisplay } from './cost-estimate';
import { GenerationStatus } from './generation-status';
import { VideoPreview } from './video-preview';
import { FailureState } from './failure-state';

const SUPPORTED_MODELS = ['kling-3.0', 'seedance-2.0', 'veo3', 'kling-lip-sync'];
const DEFAULT_MODEL = 'kling-3.0';
const SUPPORTED_DURATIONS: Record<string, number[]> = {
  'kling-3.0': [3, 5, 10, 15],
  'seedance-2.0': [4, 5, 10, 15],
  veo3: [5],
  'kling-lip-sync': [5],
};
const ASPECT_RATIOS = ['16:9', '9:16', '1:1'];

interface Scene {
  id: string;
  headline: string;
  subheadline: string;
}

type StudioStage = 'idle' | 'cost' | 'confirm' | 'generating' | 'completed' | 'failed';
type StudioJobStatus = 'pending' | 'processing' | 'completed' | 'failed' | null;

function VideoStudioPrerequisiteBanners({
  isPaidTier,
  hasMuApiKey,
  locale,
  tr,
}: {
  isPaidTier: boolean;
  hasMuApiKey: boolean;
  locale: string;
  tr: ReturnType<typeof useTranslations<'videoStudio'>>;
}) {
  return (
    <>
      {!isPaidTier && (
        <Card variant="outlined" padding="md">
          <CardContent>
            <p className="text-body-sm text-outline">{tr('tierRequiredMessage')}</p>
          </CardContent>
        </Card>
      )}

      {!hasMuApiKey && (
        <Card variant="outlined" padding="md">
          <CardContent className="flex items-start gap-3">
            <span className="shrink-0 text-warning">{tr('noApiKey')}</span>
            <div className="flex-1">
              <p className="text-body-sm text-outline">{tr('noApiKeyMessage')}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  window.location.href = `/${locale}/settings`;
                }}
              >
                {tr('goToSettings')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function VideoStudioConfigGrid({
  scenes,
  model,
  duration,
  aspectRatio,
  supportedDurations,
  isValidDuration,
  tr,
  onAddScene,
  onRemoveScene,
  onSceneHeadline,
  onSceneSubheadline,
  onModelChange,
  onDurationChange,
  onAspectRatioChange,
}: {
  scenes: Scene[];
  model: string;
  duration: number;
  aspectRatio: string;
  supportedDurations: number[];
  isValidDuration: boolean;
  tr: ReturnType<typeof useTranslations<'videoStudio'>>;
  onAddScene: () => void;
  onRemoveScene: (id: string) => void;
  onSceneHeadline: (id: string, value: string) => void;
  onSceneSubheadline: (id: string, value: string) => void;
  onModelChange: (nextModel: string) => void;
  onDurationChange: (nextDuration: number) => void;
  onAspectRatioChange: (nextRatio: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div>
        <label className="block text-label-sm font-medium mb-2 text-on-surface">
          {tr('storyboardLabel')}
        </label>
        <div className="space-y-2">
          {scenes.map((scene) => (
            <div key={scene.id} className="flex gap-2">
              <Input
                value={scene.headline}
                onChange={(e) => onSceneHeadline(scene.id, e.target.value)}
                placeholder={tr('headlinePlaceholder')}
              />
              <Input
                value={scene.subheadline}
                onChange={(e) => onSceneSubheadline(scene.id, e.target.value)}
                placeholder={tr('subheadlinePlaceholder')}
              />
              <Button
                variant="ghost"
                size="md"
                className="min-h-[44px]"
                onClick={() => onRemoveScene(scene.id)}
                disabled={scenes.length === 1}
              >
                −
              </Button>
            </div>
          ))}
          <Button variant="outline" size="md" className="min-h-[44px]" onClick={onAddScene} fullWidth>
            {tr('addScene')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col">
        <label className="block text-label-sm font-medium mb-2 text-on-surface">
          {tr('providerLabel')}
        </label>
        <Badge variant="soft" color="neutral">
          MuAPI (BYOK)
        </Badge>
        <p className="mt-xs text-outline/60 text-body-xs">{tr('providerHelp')}</p>
      </div>

      <div>
        <label className="block text-label-sm font-medium mb-2 text-on-surface">
          {tr('modelLabel')}
        </label>
        <select
          value={model}
          onChange={(e) => onModelChange(e.target.value)}
          className="block w-full h-10 bg-card border border-border dark:border-white/[0.08] rounded-xl px-3 py-2 text-body-sm text-on-surface"
        >
          {SUPPORTED_MODELS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-label-sm font-medium mb-2 text-on-surface">
          {tr('durationLabel')}
        </label>
        <select
          value={duration}
          onChange={(e) => onDurationChange(Number(e.target.value))}
          className="block w-full h-10 bg-card border border-border dark:border-white/[0.08] rounded-xl px-3 py-2 text-body-sm text-on-surface"
          disabled={!isValidDuration}
        >
          {supportedDurations.map((d) => (
            <option key={d} value={d}>
              {d}s
            </option>
          ))}
        </select>
        {!isValidDuration && (
          <p className="mt-xs text-destructive text-body-xs">
            Invalid duration for selected model
          </p>
        )}
      </div>

      <div>
        <label className="block text-label-sm font-medium mb-2 text-on-surface">
          {tr('aspectRatioLabel')}
        </label>
        <select
          value={aspectRatio}
          onChange={(e) => onAspectRatioChange(e.target.value)}
          className="block w-full h-10 bg-card border border-border dark:border-white/[0.08] rounded-xl px-3 py-2 text-body-sm text-on-surface"
        >
          {ASPECT_RATIOS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function useVideoJobPolling(
  jobId: string | null,
  stage: StudioStage,
  setStatus: (status: StudioJobStatus) => void,
  setProgress: (progress: number) => void,
  setResultUrl: (url: string | null) => void,
  setStage: (stage: StudioStage) => void,
) {
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!jobId || stage !== 'generating') {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/media/status?id=${encodeURIComponent(jobId)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { status?: string; result_url?: string | null };
        const jobStatus = data.status as
          | 'pending' | 'processing' | 'completed' | 'failed' | undefined;
        setStatus(jobStatus ?? null);
        if (jobStatus === 'completed') {
          setProgress(100);
          setResultUrl(data.result_url ?? null);
          setStage('completed');
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        } else if (jobStatus === 'failed') {
          setProgress(0);
          setStage('failed');
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        } else {
          setProgress(jobStatus === 'processing' ? 60 : 30);
        }
      } catch {
        // swallow poll errors; next tick retries
      }
    };

    poll();
    const timer = setInterval(poll, 3000);
    pollTimerRef.current = timer;
    return () => clearInterval(timer);
  }, [jobId, stage, setStatus, setProgress, setResultUrl, setStage]);
}

async function triggerVideoFileDownload(resultUrl: string, jobId: string | null) {
  const res = await fetch(resultUrl);
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sophia-video-${jobId ?? 'video'}.mp4`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function VideoStudioStagePanels({
  stage,
  cost,
  jobId,
  status,
  progress,
  resultUrl,
  error,
  errorFallbackTitle,
  onConfirm,
  onBack,
  onRetry,
  onDownload,
}: {
  stage: StudioStage;
  cost: CostEstimate | null;
  jobId: string | null;
  status: StudioJobStatus;
  progress: number;
  resultUrl: string | null;
  error: string | null;
  errorFallbackTitle: string;
  onConfirm: () => void;
  onBack: () => void;
  onRetry: () => void;
  onDownload: () => void;
}) {
  return (
    <>
      {stage === 'cost' && cost && (
        <CostEstimateDisplay cost={cost} onConfirm={onConfirm} onBack={onBack} />
      )}

      {stage === 'generating' && jobId && (
        <GenerationStatus
          jobId={jobId}
          status={status ?? undefined}
          progress={progress}
          onRetry={onRetry}
        />
      )}

      {stage === 'completed' && resultUrl && (
        <VideoPreview
          resultUrl={resultUrl}
          jobId={jobId ?? ''}
          onDownload={onDownload}
          onRetry={onRetry}
        />
      )}

      {(stage === 'failed' || error) && (
        <FailureState
          error={error || errorFallbackTitle}
          onRetry={onRetry}
          onBack={onBack}
        />
      )}
    </>
  );
}

export function VideoStudioForm({
  userContext,
  locale,
}: { userContext: VideoStudioUserContext; locale: string }) {
  const tr = useTranslations('videoStudio');

  const [script, setScript] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([{ id: '1', headline: '', subheadline: '' }]);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [duration, setDuration] = useState(SUPPORTED_DURATIONS[DEFAULT_MODEL][0]);
  const [aspectRatio, setAspectRatio] = useState('16:9');

  const [stage, setStage] = useState<StudioStage>('idle');
  const [cost, setCost] = useState<CostEstimate | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<StudioJobStatus>(null);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isPaidTier = userContext.isPaidTier;
  const hasMuApiKey = userContext.hasMuApiKey;
  const supportedDurations = SUPPORTED_DURATIONS[model] ?? [5];
  const isValidDuration = supportedDurations.includes(duration);
  const canGenerate =
    isPaidTier &&
    hasMuApiKey &&
    script.trim().length > 0 &&
    stage !== 'generating';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!script.trim()) {
        setCost(null);
        return;
      }
      const estimate = await estimateVideoCost({
        type: 'video',
        model,
        prompt: script,
        duration,
        aspectRatio,
      });
      if (!cancelled) setCost(estimate);
    })();
    return () => {
      cancelled = true;
    };
  }, [script, model, duration, aspectRatio]);

  useVideoJobPolling(jobId, stage, setStatus, setProgress, setResultUrl, setStage);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStage('cost');
  };

  const handleConfirm = async () => {
    if (!cost?.authorized || !cost.estimatedCostUsd) {
      setError(tr('costAuthRequired') || 'Cost authorization unavailable');
      setStage('failed');
      return;
    }

    setStage('generating');
    setProgress(10);

    const result = await submitVideoGeneration({
      type: 'video',
      model,
      prompt: script,
      duration,
      aspectRatio,
    });
    if (!result.success) {
      setError(result.error || 'Generation failed');
      setStage('failed');
      return;
    }

    setJobId(result.jobId ?? null);
    setStatus(result.status as 'pending' | 'processing' | null);
  };

  const handleRetry = () => {
    setError(null);
    setStage('idle');
    setStatus(null);
    setProgress(0);
    setJobId(null);
    setResultUrl(null);
  };

  const handleDownload = async () => {
    if (!resultUrl) return;
    try {
      await triggerVideoFileDownload(resultUrl, jobId);
    } catch {
      setError(tr('errorContactSupport') || 'Download failed. Please contact support.');
      setStage('failed');
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface p-4 md:p-8 space-y-6 max-w-4xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tr('title')}</h1>
          <p className="text-outline/70 text-body-sm">{tr('subtitle')}</p>
        </div>
        <Badge variant="soft" color={isPaidTier ? 'success' : 'warning'}>
          {userContext.tier}
        </Badge>
      </header>

      <VideoStudioPrerequisiteBanners
        isPaidTier={isPaidTier}
        hasMuApiKey={hasMuApiKey}
        locale={locale}
        tr={tr}
      />

      <Card variant="elevated" padding="lg" className="w-full">
        <form onSubmit={handleGenerate} className="space-y-5">
          <div>
            <label className="block text-label-sm font-medium mb-2 text-on-surface">
              {tr('scriptLabel')}
            </label>
            <Textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={tr('scriptPlaceholder')}
              rows={5}
              className="min-h-[140px]"
              error={stage === 'failed' && Boolean(error)}
              errorMessage={error ?? undefined}
            />
            <p className="mt-xs text-outline/60 text-body-xs">{tr('scriptHelp')}</p>
          </div>

          <VideoStudioConfigGrid
            scenes={scenes}
            model={model}
            duration={duration}
            aspectRatio={aspectRatio}
            supportedDurations={supportedDurations}
            isValidDuration={isValidDuration}
            tr={tr}
            onAddScene={() =>
              setScenes([...scenes, { id: String(Date.now()), headline: '', subheadline: '' }])
            }
            onRemoveScene={(id) => setScenes(scenes.filter((s) => s.id !== id))}
            onSceneHeadline={(id, value) =>
              setScenes(scenes.map((s) => (s.id === id ? { ...s, headline: value } : s)))
            }
            onSceneSubheadline={(id, value) =>
              setScenes(scenes.map((s) => (s.id === id ? { ...s, subheadline: value } : s)))
            }
            onModelChange={(nextModel) => {
              setModel(nextModel);
              setDuration(SUPPORTED_DURATIONS[nextModel][0]);
            }}
            onDurationChange={setDuration}
            onAspectRatioChange={setAspectRatio}
          />

          <CardFooter>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={stage === 'generating'}
              disabled={!canGenerate}
            >
              {stage === 'generating' ? tr('generating') : tr('generateButton')}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <VideoStudioStagePanels
        stage={stage}
        cost={cost}
        jobId={jobId}
        status={status}
        progress={progress}
        resultUrl={resultUrl}
        error={error}
        errorFallbackTitle={tr('errorTitle')}
        onConfirm={handleConfirm}
        onBack={() => setStage('idle')}
        onRetry={handleRetry}
        onDownload={handleDownload}
      />
    </div>
  );
}
