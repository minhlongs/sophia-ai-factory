import { describe, it, expect } from 'vitest';
import { parseCampaignStreamEvent } from '../event-parser';

describe('parseCampaignStreamEvent', () => {
  it('returns null for invalid JSON, missing type, or heartbeat events', () => {
    expect(parseCampaignStreamEvent('not-json', 'camp-1')).toBeNull();
    expect(parseCampaignStreamEvent('{}', 'camp-1')).toBeNull();
    expect(
      parseCampaignStreamEvent(JSON.stringify({ type: 'heartbeat', uptime: 10 }), 'camp-1'),
    ).toBeNull();
  });

  it('parses stream_end events with explicit values and defaults', () => {
    const explicit = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'stream_end',
        timestamp: '2026-01-01T00:00:00Z',
        campaignId: 'camp-explicit',
        finalStatus: 'completed',
        finalProgress: 100,
      }),
      'camp-fallback',
    );
    expect(explicit).toEqual({
      type: 'stream_end',
      timestamp: '2026-01-01T00:00:00Z',
      campaignId: 'camp-explicit',
      finalStatus: 'completed',
      finalProgress: 100,
    });

    const defaults = parseCampaignStreamEvent(
      JSON.stringify({ type: 'stream_end', finalProgress: 'bad' }),
      'camp-fallback',
    );
    expect(defaults).toMatchObject({
      type: 'stream_end',
      campaignId: 'camp-fallback',
      finalStatus: 'unknown',
      finalProgress: 0,
    });
  });

  it('parses error events with explicit values and defaults', () => {
    const explicit = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'error',
        timestamp: '2026-01-01T00:00:00Z',
        code: 'RATE_LIMIT',
        message: 'Too many requests',
        terminal: true,
      }),
      'camp-1',
    );
    expect(explicit).toEqual({
      type: 'error',
      timestamp: '2026-01-01T00:00:00Z',
      campaignId: 'camp-1',
      code: 'RATE_LIMIT',
      message: 'Too many requests',
      terminal: true,
    });

    const defaults = parseCampaignStreamEvent(
      JSON.stringify({ type: 'error', terminal: 'true' }),
      'camp-1',
    );
    expect(defaults).toMatchObject({
      type: 'error',
      code: 'UNKNOWN',
      message: 'Unknown error',
      terminal: false,
    });
  });

  it('parses progress_update events with explicit values and defaults', () => {
    const explicit = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'progress_update',
        timestamp: '2026-01-01T00:00:00Z',
        progress: 65,
        label: 'Rendering video',
        currentStep: 'render',
      }),
      'camp-1',
    );
    expect(explicit).toEqual({
      type: 'progress_update',
      timestamp: '2026-01-01T00:00:00Z',
      campaignId: 'camp-1',
      progress: 65,
      label: 'Rendering video',
      currentStep: 'render',
    });

    const defaults = parseCampaignStreamEvent(
      JSON.stringify({ type: 'progress_update', progress: null }),
      'camp-1',
    );
    expect(defaults).toMatchObject({
      type: 'progress_update',
      progress: 0,
      label: '',
      currentStep: undefined,
    });
  });

  it('parses status_change events with explicit values and defaults', () => {
    const explicit = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'status_change',
        timestamp: '2026-01-01T00:00:00Z',
        previousStatus: 'queued',
        status: 'running',
      }),
      'camp-1',
    );
    expect(explicit).toEqual({
      type: 'status_change',
      timestamp: '2026-01-01T00:00:00Z',
      campaignId: 'camp-1',
      previousStatus: 'queued',
      status: 'running',
    });

    const defaults = parseCampaignStreamEvent(
      JSON.stringify({ type: 'status_change' }),
      'camp-1',
    );
    expect(defaults).toMatchObject({
      type: 'status_change',
      previousStatus: '',
      status: '',
    });
  });

  it('parses step_complete events with valid metadata, non-object metadata, and completedAt fallbacks', () => {
    const explicit = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'step_complete',
        timestamp: '2026-01-01T00:01:00Z',
        step: 'script',
        completedAt: '2026-01-01T00:01:05Z',
        metadata: { words: 120 },
      }),
      'camp-1',
    );
    expect(explicit).toEqual({
      type: 'step_complete',
      timestamp: '2026-01-01T00:01:00Z',
      campaignId: 'camp-1',
      step: 'script',
      completedAt: '2026-01-01T00:01:05Z',
      metadata: { words: 120 },
    });

    const fallbackTimestamp = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'step_complete',
        timestamp: '2026-01-01T00:02:00Z',
        metadata: 'not-an-object',
      }),
      'camp-1',
    );
    expect(fallbackTimestamp).toEqual({
      type: 'step_complete',
      timestamp: '2026-01-01T00:02:00Z',
      campaignId: 'camp-1',
      step: '',
      completedAt: '2026-01-01T00:02:00Z',
      metadata: {},
    });

    const fallbackNow = parseCampaignStreamEvent(
      JSON.stringify({ type: 'step_complete' }),
      'camp-1',
    );
    expect(fallbackNow).toMatchObject({
      type: 'step_complete',
      step: '',
      metadata: {},
    });
    expect(typeof (fallbackNow as { completedAt: string }).completedAt).toBe('string');
  });

  it('returns base event for unrecognized event types', () => {
    const custom = parseCampaignStreamEvent(
      JSON.stringify({
        type: 'custom_event',
        timestamp: '2026-01-01T00:00:00Z',
      }),
      'camp-9',
    );
    expect(custom).toEqual({
      type: 'custom_event',
      timestamp: '2026-01-01T00:00:00Z',
      campaignId: 'camp-9',
    });
  });
});
