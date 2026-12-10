/**
 * Campaign Stream Event Parser
 *
 * Layer: forest/hooks/campaign-stream
 */

import type {
  CampaignStreamEvent,
  ProgressUpdateEvent,
  StatusChangeEvent,
  StepCompleteEvent,
  ErrorEvent,
} from '@/forest/streaming/campaign-stream-types';

function buildStepCompleteEvent(
  parsed: Record<string, unknown>,
  timestamp: string,
  campaignId: string,
): StepCompleteEvent {
  const metadata =
    parsed.metadata && typeof parsed.metadata === 'object'
      ? (parsed.metadata as Record<string, unknown>)
      : {};
  return {
    type: 'step_complete',
    timestamp,
    campaignId,
    step: String(parsed.step ?? ''),
    completedAt: String(parsed.completedAt ?? parsed.timestamp ?? new Date().toISOString()),
    metadata,
  } as StepCompleteEvent;
}

function buildCampaignStreamEvent(
  type: string,
  parsed: Record<string, unknown>,
  timestamp: string,
  campaignId: string,
): CampaignStreamEvent {
  switch (type) {
    case 'stream_end':
      return {
        type: 'stream_end',
        timestamp,
        campaignId,
        finalStatus: String(parsed.finalStatus ?? 'unknown'),
        finalProgress: typeof parsed.finalProgress === 'number' ? parsed.finalProgress : 0,
      };
    case 'error':
      return {
        type: 'error',
        timestamp,
        campaignId,
        code: String(parsed.code ?? 'UNKNOWN'),
        message: String(parsed.message ?? 'Unknown error'),
        terminal: parsed.terminal === true,
      } as ErrorEvent;
    case 'progress_update':
      return {
        type: 'progress_update',
        timestamp,
        campaignId,
        progress: typeof parsed.progress === 'number' ? parsed.progress : 0,
        label: String(parsed.label ?? ''),
        currentStep: parsed.currentStep ? String(parsed.currentStep) : undefined,
      } as ProgressUpdateEvent;
    case 'status_change':
      return {
        type: 'status_change',
        timestamp,
        campaignId,
        previousStatus: String(parsed.previousStatus ?? ''),
        status: String(parsed.status ?? ''),
      } as StatusChangeEvent;
    case 'step_complete':
      return buildStepCompleteEvent(parsed, timestamp, campaignId);
    default:
      return {
        type: type as CampaignStreamEvent['type'],
        timestamp,
        campaignId,
      } as CampaignStreamEvent;
  }
}

export function parseCampaignStreamEvent(
  raw: string,
  fallbackCampaignId: string,
): CampaignStreamEvent | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const type = parsed.type as string;

    if (!type || type === 'heartbeat') return null;

    const timestamp = String(parsed.timestamp ?? new Date().toISOString());
    const campaignId = String(parsed.campaignId ?? fallbackCampaignId);
    return buildCampaignStreamEvent(type, parsed, timestamp, campaignId);
  } catch {
    return null;
  }
}
