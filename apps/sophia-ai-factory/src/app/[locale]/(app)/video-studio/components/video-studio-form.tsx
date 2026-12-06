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
  type MediaGenerationRequest,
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

export function VideoStudioForm({
  userContext,
  locale,
}: { userContext: VideoStudioUserContext; locale: string }) {
  const tr = useTranslations('videoStudio');

  // ── Form state ──
  const [script, setScript] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([{ id: '1', headline: '', subheadline: '' }]);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [duration, setDuration] = useState(SUPPORTED_DURATIONS[DEFAULT_MODEL][0]);
  const [aspectRatio, setAspectRatio] = useState('16:9');

  // ── Workflow state ──
  const [stage, setStage] = useState<'idle' | 'cost' | 'confirm' | 'generating' | 'completed' | 'failed'>('idle');
  const [cost, setCost] = useState<CostEstimate | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<'pending' | 'processing' | 'completed' | 'failed' | null>(null);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Derived ──
  const isPaidTier = userContext.isPaidTier;
  const hasMuApiKey = userContext.hasMuApiKey;
  const supportedDurations = SUPPORTED_DURATIONS[model] ?? [5];
  const isValidDuration = supportedDurations.includes(duration);
  const canGenerate =
    isPaidTier &&
    hasMuApiKey &&
    script.trim().length > 0 &&
    stage !== 'generating';

  // ── Compute cost when inputs change ──
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!script.trim()) {
        setCost(null);
        return;
      }
      const request: MediaGenerationRequest = {
        type: 'video',
        model,
        prompt: script,
        duration,
        aspectRatio,
      };
      const estimate = await estimateVideoCost(request);
      if (!cancelled) setCost(estimate);
    })();
    return () => {
      cancelled = true;
    };
  }, [script, model, duration, aspectRatio]);

  // ── Poll status ──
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
  }, [jobId, stage]);

  // ── Handlers ──
  const handleAddScene = () => {
    setScenes([...scenes, { id: String(Date.now()), headline: '', subheadline: '' }]);
  };

  const handleRemoveScene = (id: string) => {
    setScenes(scenes.filter((s) => s.id !== id));
  };

  const handleSceneHeadline = (id: string, value: string) => {
    setScenes(scenes.map((s) => (s.id === id ? { ...s, headline: value } : s)));
  };

  const handleSceneSubheadline = (id: string, value: string) => {
    setScenes(scenes.map((s) => (s.id === id ? { ...s, subheadline: value } : s)));
  };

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

    const request: MediaGenerationRequest = {
      type: 'video',
      model,
      prompt: script,
      duration,
      aspectRatio,
    };

    const result = await submitVideoGeneration(request);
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
                      onChange={(e) => handleSceneHeadline(scene.id, e.target.value)}
                      placeholder={tr('headlinePlaceholder')}
                    />
                    <Input
                      value={scene.subheadline}
                      onChange={(e) => handleSceneSubheadline(scene.id, e.target.value)}
                      placeholder={tr('subheadlinePlaceholder')}
                    />
                    <Button
                      variant="ghost"
                      size="md"
                      className="min-h-[44px]"
                      onClick={() => handleRemoveScene(scene.id)}
                      disabled={scenes.length === 1}
                    >
                      −
                    </Button>
                  </div>
                ))}
                <Button variant="outline" size="md" className="min-h-[44px]" onClick={handleAddScene} fullWidth>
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
                onChange={(e) => {
                  setModel(e.target.value as string);
                  setDuration(SUPPORTED_DURATIONS[e.target.value as string][0]);
                }}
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
                onChange={(e) => setDuration(Number(e.target.value))}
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
                onChange={(e) => setAspectRatio(e.target.value as string)}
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

      {stage === 'cost' && cost && (
        <CostEstimateDisplay
          cost={cost}
          onConfirm={handleConfirm}
          onBack={() => setStage('idle')}
        />
      )}

      {stage === 'generating' && jobId && (
        <GenerationStatus
          jobId={jobId}
          status={status ?? undefined}
          progress={progress}
          onRetry={handleRetry}
        />
      )}

      {stage === 'completed' && resultUrl && (
        <VideoPreview
          resultUrl={resultUrl}
          jobId={jobId ?? ''}
          onDownload={handleDownload}
          onRetry={handleRetry}
        />
      )}

      {(stage === 'failed' || error) && (
        <FailureState
          error={error || tr('errorTitle')}
          onRetry={handleRetry}
          onBack={() => setStage('idle')}
        />
      )}
    </div>
  );
}
