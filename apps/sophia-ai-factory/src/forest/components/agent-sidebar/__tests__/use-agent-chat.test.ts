import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAgentChat } from '../use-agent-chat';

function createSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe('useAgentChat', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('starts with empty messages, sending=false, and error=null', () => {
    const { result } = renderHook(() => useAgentChat());
    expect(result.current.messages).toEqual([]);
    expect(result.current.sending).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('ignores empty or whitespace-only messages', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    const { result } = renderHook(() => useAgentChat());
    await act(async () => {
      await result.current.sendMessage('   ');
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.messages).toEqual([]);
  });

  it('streams reasoning, tokens, and ignores malformed SSE lines', async () => {
    const stream = createSseStream([
      'comment: ignored\ndata: not-json\n\ndata: {"type":"reasoning","data":"Think "}\n\n',
      'data: {"type":"reasoning","data":"step"}\n\ndata: {"type":"token","data":"Hello "}',
      '\n\ndata: {"type":"token","data":"world"}\n\ndata: {"type":"done"}\n\n',
    ]);

    const fetchMock = vi.fn().mockResolvedValue({ body: stream });
    globalThis.fetch = fetchMock;

    const { result } = renderHook(() => useAgentChat());

    await act(async () => {
      await result.current.sendMessage('  Hi Sophia  ', '/dashboard');
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/agent-chat',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Hi Sophia' }],
          context: { currentPage: '/dashboard' },
        }),
      }),
    );

    expect(result.current.sending).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.messages).toEqual([
      { role: 'user', content: 'Hi Sophia' },
      { role: 'assistant', content: 'Hello world', reasoning: 'Think step' },
    ]);
  });

  it('captures SSE error events from the stream', async () => {
    const stream = createSseStream([
      'data: {"type":"error","message":"Rate limit exceeded"}\n\n',
    ]);
    globalThis.fetch = vi.fn().mockResolvedValue({ body: stream });

    const { result } = renderHook(() => useAgentChat());

    await act(async () => {
      await result.current.sendMessage('Trigger error');
    });

    expect(result.current.error).toBe('Rate limit exceeded');
    expect(result.current.sending).toBe(false);
  });

  it('sets error when response has no body', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ body: null });

    const { result } = renderHook(() => useAgentChat());

    await act(async () => {
      await result.current.sendMessage('No body');
    });

    expect(result.current.error).toBe('No response body');
    expect(result.current.sending).toBe(false);
  });

  it('sets error on network failure but ignores AbortError', async () => {
    globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('Network down'));

    const { result } = renderHook(() => useAgentChat());
    await act(async () => {
      await result.current.sendMessage('Fail once');
    });
    expect(result.current.error).toBe('Network down');

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    globalThis.fetch = vi.fn().mockRejectedValueOnce(abortErr);

    await act(async () => {
      await result.current.sendMessage('Aborted call');
    });
    expect(result.current.error).toBeNull();
  });

  it('clears messages, resets error, and aborts in-flight request', async () => {
    let capturedSignal: AbortSignal | undefined;
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });

    const { result } = renderHook(() => useAgentChat());

    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage('Long running');
    });

    // Concurrent send while sending=true is ignored
    await act(async () => {
      await result.current.sendMessage('Second concurrent');
    });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.clearMessages();
    });

    await act(async () => {
      await sendPromise!;
    });

    expect(capturedSignal?.aborted).toBe(true);
    expect(result.current.messages).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.sending).toBe(false);
  });

  it('aborts active request on unmount', () => {
    let capturedSignal: AbortSignal | undefined;
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise(() => {});
    });

    const { result, unmount } = renderHook(() => useAgentChat());
    act(() => {
      void result.current.sendMessage('Unmount test');
    });

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
