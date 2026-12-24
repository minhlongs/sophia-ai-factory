import { describe, expect, it } from 'vitest';
import { AgentToolName } from '@/forest/agent-chat/tool-registry';
import type { SseEvent } from '@/forest/agent-chat/types';
import {
  emit,
  buildConsolidatedMessages,
  extractToolCallsFromEvents,
  buildToolResultMessages,
} from '../agent-chat-helpers';

describe('agent-chat-helpers', () => {
  it('emits serialized SSE event string', () => {
    const out = emit({ type: 'token', data: 'hello' } as SseEvent);
    expect(out).toContain('token');
    expect(out).toContain('hello');
  });

  it('builds consolidated messages with and without summary content', () => {
    const msgs = [
      { role: 'system', content: 'old sys' },
      { role: 'user', content: 'u1' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'u2' },
    ];

    const withSummary = buildConsolidatedMessages('sys-prompt', msgs, 2, 'recap summary');
    expect(withSummary).toEqual([
      { role: 'system', content: 'sys-prompt' },
      { role: 'system', content: 'recap summary' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'u2' },
    ]);

    const withoutSummary = buildConsolidatedMessages('sys-prompt', msgs, 1, '');
    expect(withoutSummary).toEqual([
      { role: 'system', content: 'sys-prompt' },
      { role: 'user', content: 'u2' },
    ]);
  });

  it('extracts and accumulates multi-chunk tool calls while ignoring non-matching or malformed chunks', () => {
    const events: SseEvent[] = [
      { type: 'done', data: {} } as unknown as SseEvent,
      { type: 'token', data: 'plain text token' } as SseEvent,
      { type: 'token', data: '{"tool_calls": [no choices wrapper]}' } as SseEvent,
      { type: 'token', data: '{"choices":[{"delta":{"tool_calls":[invalid json]}}]}' } as SseEvent,
      {
        type: 'token',
        data: JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: 'call_1', function: { name: 'search_campaigns', arguments: '{"q":' } },
                ],
              },
            },
          ],
        }),
      } as SseEvent,
      {
        type: 'token',
        data: JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, function: { arguments: '"viral"}' } }],
              },
            },
          ],
        }),
      } as SseEvent,
      {
        type: 'token',
        data: JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [{ index: 1, id: 'call_2', function: { name: 'get_status' } }],
              },
            },
          ],
        }),
      } as SseEvent,
      {
        type: 'token',
        data: JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [{ index: 2, function: { arguments: '{}' } }],
              },
            },
          ],
        }),
      } as SseEvent,
    ];

    const calls = extractToolCallsFromEvents(events);
    expect(calls).toEqual([
      { id: 'call_1', name: 'search_campaigns', args: { q: 'viral' } },
      { id: 'call_2', name: 'get_status', args: {} },
    ]);
  });

  it('builds OpenAI-compatible assistant + tool result messages for success, error, and missing results', () => {
    const calls: Parameters<typeof buildToolResultMessages>[0] = [
      { id: 'c1', name: AgentToolName.GetCampaigns, args: { q: 'a' } },
      { id: 'c2', name: AgentToolName.GetCreditBalance, args: {} },
      { id: 'c3', name: AgentToolName.GetCreditBalance, args: {} },
    ];

    const results = [
      { type: 'token', data: 'ignored' },
      { type: 'tool_result', data: { id: 'c1', success: true, output: 'ok-data' } },
      { type: 'tool_result', data: { id: 'c2', success: false, error: 'boom' } },
    ] as unknown as SseEvent[];

    const built = buildToolResultMessages(calls, results);
    expect(built).toHaveLength(4);
    expect(built[0]).toEqual({
      role: 'assistant',
      content: '',
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: AgentToolName.GetCampaigns, arguments: '{"q":"a"}' },
        },
        {
          id: 'c2',
          type: 'function',
          function: { name: AgentToolName.GetCreditBalance, arguments: '{}' },
        },
        {
          id: 'c3',
          type: 'function',
          function: { name: AgentToolName.GetCreditBalance, arguments: '{}' },
        },
      ],
    });
    expect(built[1]).toEqual({ role: 'tool', tool_call_id: 'c1', content: 'ok-data' });
    expect(built[2]).toEqual({ role: 'tool', tool_call_id: 'c2', content: 'Error: boom' });
    expect(built[3]).toEqual({ role: 'tool', tool_call_id: 'c3', content: 'Error: Unknown' });
  });
});
