import { describe, expect, it } from 'vitest';
import { SOPHIA_BASE_URL } from '@/seed/aeo';
import { buildLlmsFullCorpusText, buildLlmsIndexText } from '@/tree/aeo/markdown-serializer';

describe('markdown-serializer canonical status & domain links', () => {
  it('points System Status in /llms.txt index to /api/status.json instead of dead /vi/status', () => {
    const indexText = buildLlmsIndexText();

    expect(indexText).toContain(`- System Status: ${SOPHIA_BASE_URL}/api/status.json`);
    expect(indexText).not.toContain('/vi/status');
    expect(indexText).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('preserves canonical /api/status.json link in /llms-full.txt corpus', () => {
    const fullText = buildLlmsFullCorpusText();

    expect(fullText).toContain(`- System Status: ${SOPHIA_BASE_URL}/api/status.json`);
    expect(fullText).not.toContain('/vi/status');
    expect(fullText).not.toContain('agencyos-openclaw.workers.dev');
  });
});
