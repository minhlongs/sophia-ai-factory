import { describe, it, expect } from 'vitest';
import {
  parseToolCallsFromEvents,
  hasToolUse,
  isToolResult,
  buildToolResultMessages,
} from '../step-evaluator';
import { AgentToolName } from '../../tool-registry';
import type { SseEvent } from '../../types';
import type { ParsedToolCall } from '../types';

describe('step-evaluator', () => {
  describe('parseToolCallsFromEvents', () => {
    it('extracts tool_call events and maps known tool names', () => {
      const events: SseEvent[] = [
        {
          type: 'tool_call',
          data: { id: 'tc-1', name: 'GetCampaignDetail', args: { id: 'c1' } },
        },
        {
          type: 'tool_call',
          data: { id: 'tc-2', name: 'UnknownToolName', args: { limit: 5 } },
        },
      ];

      const calls = parseToolCallsFromEvents(events);
      expect(calls).toEqual([
        { id: 'tc-1', name: AgentToolName.GetCampaignDetail, args: { id: 'c1' } },
        { id: 'tc-2', name: AgentToolName.GetCampaigns, args: { limit: 5 } },
      ]);
    });

    it('parses Anthropic tool_use JSON blocks from token events', () => {
      const events: SseEvent[] = [
        { type: 'token', data: 'normal text chunk' },
        {
          type: 'token',
          data: JSON.stringify({
            type: 'tool_use',
            id: 'blk-1',
            name: 'CreateCampaign',
            input: { title: 'Summer Sale' },
          }),
        },
        {
          type: 'token',
          data: JSON.stringify({
            type: 'tool_use',
            id: 'blk-2',
            name: 'GetCreditBalance',
          }),
        },
      ];

      const calls = parseToolCallsFromEvents(events);
      expect(calls).toEqual([
        { id: 'blk-1', name: AgentToolName.CreateCampaign, args: { title: 'Summer Sale' } },
        { id: 'blk-2', name: AgentToolName.GetCreditBalance, args: {} },
      ]);
    });

    it('ignores partial JSON, incomplete tool_use blocks, unknown tool names, and non-string token data', () => {
      const events: SseEvent[] = [
        { type: 'token', data: '{"type":"tool_use","id":"partial' },
        { type: 'token', data: JSON.stringify({ type: 'tool_use', id: 'no-name' }) },
        { type: 'token', data: JSON.stringify({ type: 'tool_use', name: 'GetCampaigns' }) },
        {
          type: 'token',
          data: JSON.stringify({ type: 'tool_use', id: 'blk-unknown', name: 'NonExistent' }),
        },
        { type: 'token', data: 123 as unknown as string },
      ];

      expect(parseToolCallsFromEvents(events)).toEqual([]);
    });
  });

  describe('hasToolUse', () => {
    it('returns true when stopReason is tool_use or tool_calls', () => {
      expect(hasToolUse('tool_use', [])).toBe(true);
      expect(hasToolUse('tool_calls', [])).toBe(true);
    });

    it('returns true when events contain a tool_call', () => {
      const events: SseEvent[] = [
        { type: 'token', data: 'hello' },
        { type: 'tool_call', data: { id: '1', name: 'GetCampaigns', args: {} } },
      ];
      expect(hasToolUse('end_turn', events)).toBe(true);
    });

    it('returns false when neither stopReason nor events indicate tool use', () => {
      expect(hasToolUse(undefined, [{ type: 'token', data: 'hi' }])).toBe(false);
      expect(hasToolUse('end_turn', [{ type: 'done' }])).toBe(false);
    });
  });

  describe('isToolResult', () => {
    it('narrows tool_result events', () => {
      const resultEvent: SseEvent = {
        type: 'tool_result',
        data: { id: '1', name: 'get_campaigns', success: true, content: 'ok' },
      };
      const tokenEvent: SseEvent = { type: 'token', data: 'text' };

      expect(isToolResult(resultEvent)).toBe(true);
      expect(isToolResult(tokenEvent)).toBe(false);
    });
  });

  describe('buildToolResultMessages', () => {
    it('returns empty array when no matching results exist', () => {
      const calls: ParsedToolCall[] = [
        { id: 'c1', name: AgentToolName.GetCampaigns, args: {} },
      ];
      const results: SseEvent[] = [{ type: 'token', data: 'ignored' }];
      expect(buildToolResultMessages(calls, results)).toEqual([]);
    });

    it('builds a single user message with string, object, and error tool results', () => {
      const calls: ParsedToolCall[] = [
        { id: 'c1', name: AgentToolName.GetCampaigns, args: {} },
        { id: 'c2', name: AgentToolName.GetCreditBalance, args: {} },
        { id: 'c3', name: AgentToolName.CancelCampaign, args: {} },
        { id: 'c4', name: AgentToolName.SearchMedia, args: {} },
        { id: 'c5', name: AgentToolName.ListVideoModels, args: {} },
      ];
      const results: SseEvent[] = [
        { type: 'token', data: 'skip' },
        {
          type: 'tool_result',
          data: { id: 'c1', name: 'get_campaigns', success: true, content: 'plain text' },
        },
        {
          type: 'tool_result',
          data: { id: 'c2', name: 'get_credit_balance', success: true, content: { credits: 42 } },
        },
        {
          type: 'tool_result',
          data: {
            id: 'c3',
            name: 'cancel_campaign',
            success: false,
            content: '',
            error: 'Permission denied',
          },
        },
        {
          type: 'tool_result',
          data: { id: 'c4', name: 'search_media', success: false, content: '' },
        },
      ];

      expect(buildToolResultMessages(calls, results)).toEqual([
        {
          role: 'user',
          content: [
            { type: 'tool_result', tool_use_id: 'c1', content: 'plain text' },
            { type: 'tool_result', tool_use_id: 'c2', content: '{"credits":42}' },
            { type: 'tool_result', tool_use_id: 'c3', content: 'Error: Permission denied' },
            { type: 'tool_result', tool_use_id: 'c4', content: 'Error: Unknown error' },
          ],
        },
      ]);
    });
  });
});
