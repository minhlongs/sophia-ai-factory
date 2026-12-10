import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  consumeAuditSseStream,
  triggerAuditMarkdownDownload,
  type AuditSummary,
} from '../audit-runner-helpers';
import type { CheckResult } from '@/tree/audit/zero-gap-types';

function createStream(chunks: string[]): ReadableStream<Uint8Array> {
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

describe('audit-runner-helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('consumeAuditSseStream', () => {
    it('dispatches check, complete, and error events across chunk boundaries', async () => {
      const check: CheckResult = {
        id: 'chk-1',
        category: 'security',
        name: 'HTTPS check',
        status: 'pass',
        weight: 5,
        score: 1,
        evidence: 'TLS 1.3 active',
        durationMs: 42,
      };
      const summary: AuditSummary = {
        id: 'audit-12345678-rest',
        totalScore: 95,
        totalChecks: 1,
        passed: 1,
        warned: 0,
        failed: 0,
      };

      const stream = createStream([
        `   \n\nevent: malformed-without-data\n\nevent: check\ndata: ${JSON.stringify(check).slice(0, 20)}`,
        `${JSON.stringify(check).slice(20)}\n\nevent: unknown\ndata: {"ok":true}\n\n`,
        `event: complete\ndata: ${JSON.stringify(summary)}\n\n`,
        `event: error\ndata: {"message":"Audit timed out"}\n\n`,
      ]);

      const onCheck = vi.fn();
      const onComplete = vi.fn();
      const onError = vi.fn();

      await consumeAuditSseStream(stream, { onCheck, onComplete, onError });

      expect(onCheck).toHaveBeenCalledTimes(1);
      expect(onCheck).toHaveBeenCalledWith(check);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledWith(summary);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith('Audit timed out');
    });
  });

  describe('triggerAuditMarkdownDownload', () => {
    it('builds markdown report with pass/warn/fail icons and triggers download', async () => {
      let capturedBlob: Blob | null = null;
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
        capturedBlob = obj as Blob;
        return 'blob:audit-report';
      });
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

      const anchor = document.createElement('a');
      const clickSpy = vi.spyOn(anchor, 'click').mockImplementation(() => {});
      vi.spyOn(document, 'createElement').mockReturnValueOnce(anchor);

      const summary: AuditSummary = {
        id: 'abcdef1234567890',
        totalScore: 70,
        totalChecks: 3,
        passed: 1,
        warned: 1,
        failed: 1,
      };
      const checks: CheckResult[] = [
        {
          id: '1',
          category: 'infra',
          name: 'D1 binding',
          status: 'pass',
          weight: 5,
          score: 1,
          evidence: 'Connected',
          durationMs: 10,
        },
        {
          id: '2',
          category: 'security',
          name: 'DMARC policy',
          status: 'warn',
          weight: 3,
          score: 0.5,
          evidence: 'p=none',
          fix: 'Upgrade to p=quarantine',
          durationMs: 15,
        },
        {
          id: '3',
          category: 'payments',
          name: 'IPN secret',
          status: 'fail',
          weight: 8,
          score: 0,
          evidence: 'Missing secret',
          fix: 'Configure NOWPAYMENTS_IPN_SECRET',
          durationMs: 5,
        },
      ];

      triggerAuditMarkdownDownload(summary, checks);

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(anchor.href).toBe('blob:audit-report');
      expect(anchor.download).toMatch(/^zero-gap-audit-\d{4}-\d{2}-\d{2}-abcdef12\.md$/);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:audit-report');

      expect(capturedBlob).not.toBeNull();
      const markdown = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(capturedBlob!);
      });
      expect(markdown).toContain('Score: 70/100');
      expect(markdown).toContain('Pass: 1 | Warn: 1 | Fail: 1');
      expect(markdown).toContain('### ✅ D1 binding');
      expect(markdown).not.toContain('D1 binding\n- Category: infra\n- Evidence: Connected\n- Fix:');
      expect(markdown).toContain('### ⚠️ DMARC policy');
      expect(markdown).toContain('- Fix: Upgrade to p=quarantine');
      expect(markdown).toContain('### ❌ IPN secret');
      expect(markdown).toContain('- Fix: Configure NOWPAYMENTS_IPN_SECRET');
    });
  });
});
