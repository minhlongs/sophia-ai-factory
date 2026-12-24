// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GuideDeAiRealismWave26Playbook } from '../guide-deai-realism-wave26-playbook';

describe('GuideDeAiRealismWave26Playbook (Wave-26 De-AI Realism Operator Playbook)', () => {
  it.each(['vi', 'en'] as const)(
    'renders all 4 pre-render De-AI checklists with required technical anchors (%s)',
    (locale) => {
      const { container } = render(<GuideDeAiRealismWave26Playbook locale={locale} />);
      const text = container.textContent ?? '';

      expect(screen.getByTestId('guide-deai-realism-wave26-playbook')).toBeTruthy();
      expect(screen.getByTestId('wave26-checklist-voice-room-tone')).toBeTruthy();
      expect(screen.getByTestId('wave26-checklist-voc-hooks-routing')).toBeTruthy();
      expect(screen.getByTestId('wave26-checklist-real-saas-aha-screencast')).toBeTruthy();
      expect(screen.getByTestId('wave26-checklist-vlm-qa-ftc-c2pa')).toBeTruthy();

      // 1. 4-Tier AI Voice & Room-Tone De-AI Checklist
      expect(text).toContain('Infinity Voices');
      expect(text).toContain('Eleven v4 Turbo');
      expect(text).toContain('31/12/2026');
      expect(text).toContain('-36 dBFS');
      expect(text).toContain('MiniMax 2.6');
      expect(text).toContain('english_normalization');
      expect(text).toContain('Fish Audio S3 Pro');
      expect(text).toContain('Cartesia Sonic 3.6');

      // 2. Live VoC -> 1-Body x 5-7 Hooks & B2B LinkedIn 1:1 Routing
      expect(text).toContain('Reddit/TikTok');
      expect(text).toContain('3s Hook Stack');
      expect(text).toContain('1:1');
      expect(text).toContain('9:16');

      // 3. Real SaaS UI Aha-Moment Screencast
      expect(text).toContain('50%–75%');
      expect(text).toContain('0%');
      expect(text).toContain('1000ms');
      expect(text).toContain('HyperFrames 60fps');

      // 4. 5-Pass VLM QA Critic, FTC Part 465 Guard & Final-Step C2PA MP4 Seal
      expect(text).toContain('5-Pass VLM QA Critic');
      expect(text).toContain('FTC Part 465');
      expect(text).toContain('C2PA');
      expect(text).toContain('FFmpeg');

      // Zero raw hex or rgb inline styles
      expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(container.innerHTML).not.toMatch(/\brgb\(/i);
    },
  );

  it('toggles pre-render checklist readiness counter interactively', () => {
    render(<GuideDeAiRealismWave26Playbook locale="en" />);

    expect(screen.getByTestId('wave26-readiness-count').textContent).toContain('0/4');
    const buttons = screen.getAllByRole('button', { name: /Mark Gate Verified/i });
    expect(buttons).toHaveLength(4);

    fireEvent.click(buttons[0]!);
    fireEvent.click(buttons[2]!);
    expect(screen.getByTestId('wave26-readiness-count').textContent).toContain('2/4');

    const confirmedButtons = screen.getAllByRole('button', { name: /Gate Confirmed/i });
    expect(confirmedButtons).toHaveLength(2);
    fireEvent.click(confirmedButtons[0]!);
    expect(screen.getByTestId('wave26-readiness-count').textContent).toContain('1/4');
  });
});
