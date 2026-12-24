/**
 * Campaign stream manager querying D1 and yielding SSE events.
 * Designed for Cloudflare Workers: generator functions and ReadableStream compatible.
 * @module forest/streaming/campaign/campaign-stream-manager
 */

import { logger } from '@/seed/utils/logger-utility';
import {
  DEFAULT_POLL_MS,
  MAX_STREAM_DURATION_MS,
  MAX_CONSECUTIVE_ERRORS,
  type CampaignStreamEvent,
} from './types';
import {
  createInitialState,
  buildProgressEvent,
  buildStatusChangeEvent,
  buildErrorEvent,
  buildHeartbeatEvent,
  buildStreamEndEvent,
} from './stream-broadcaster';
import { fetchNewCheckpoints, fetchCampaign } from './campaign-queries';

const TERMINAL_CAMPAIGN_STATUSES = new Set(['completed', 'failed', 'video_timeout']);

type StreamState = ReturnType<typeof createInitialState>;

async function pollCampaignCycle(
  campaignId: string,
  state: StreamState,
): Promise<{ events: CampaignStreamEvent[]; terminated: boolean }> {
  const events: CampaignStreamEvent[] = [];

  let nextCheckpointAt = state.lastCheckpointAt;
  const checkpointEvents = await fetchNewCheckpoints(campaignId, state.lastCheckpointAt);
  for (const event of checkpointEvents) {
    if (event.type === 'step_complete') {
      nextCheckpointAt = event.completedAt;
    }
    events.push(event);
  }

  const campaign = await fetchCampaign(campaignId);
  state.lastCheckpointAt = nextCheckpointAt;
  if (!campaign) {
    return { events, terminated: false };
  }

  if (campaign.status !== state.lastStatus && state.lastStatus !== '') {
    events.push(buildStatusChangeEvent(campaignId, state.lastStatus, campaign.status));
  }
  state.lastStatus = campaign.status;

  if (campaign.progress !== state.lastProgress) {
    events.push(buildProgressEvent(campaignId, campaign.progress));
    state.lastProgress = campaign.progress;
  }

  const isTerminal = TERMINAL_CAMPAIGN_STATUSES.has(campaign.status);
  if (isTerminal && campaign.status === 'failed') {
    events.push(
      buildErrorEvent(campaignId, 'CAMPAIGN_FAILED', 'Campaign processing failed', true),
    );
  }
  if (isTerminal) {
    events.push(buildStreamEndEvent(campaignId, campaign.status, campaign.progress));
  }

  return { events, terminated: isTerminal };
}

/**
 * Iterable that yields SSE events for a single campaign.
 */
export async function* campaignStream(
  campaignId: string,
): AsyncGenerator<CampaignStreamEvent, void, unknown> {
  const startedAt = Date.now();
  const state = createInitialState();
  let consecutiveErrors = 0;

  // Initial connected event
  yield {
    type: 'progress_update',
    timestamp: new Date().toISOString(),
    campaignId,
    progress: 0,
    label: 'Connecting…',
  };

  while (Date.now() - startedAt < MAX_STREAM_DURATION_MS) {
    // Heartbeat
    const uptime = Math.floor((Date.now() - startedAt) / 1_000);
    yield buildHeartbeatEvent(campaignId, uptime);

    try {
      const { events, terminated } = await pollCampaignCycle(campaignId, state);
      for (const event of events) {
        yield event;
      }
      if (terminated) {
        return;
      }
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors++;
      logger.error(
        '[campaign-stream] poll cycle error',
        err instanceof Error ? err : new Error(String(err)),
        { campaignId, consecutiveErrors },
      );

      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        yield buildErrorEvent(
          campaignId,
          'STREAM_ERROR',
          'Too many consecutive errors — stream ending',
          true,
        );
        yield buildStreamEndEvent(campaignId, state.lastStatus || 'unknown', state.lastProgress);
        return;
      }
    }

    // Sleep until next poll — use setTimeout wrapped in Promise
    await new Promise((resolve) => setTimeout(resolve, DEFAULT_POLL_MS));
  }

  // Timeout — stream duration exceeded
  yield buildErrorEvent(campaignId, 'STREAM_TIMEOUT', 'Stream duration limit reached', false);
  yield buildStreamEndEvent(campaignId, state.lastStatus || 'unknown', state.lastProgress);
}
