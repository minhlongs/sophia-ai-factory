import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

import { buildM01Content } from '../m01-contract';
import { M01GoldenDeskDark } from '../m01-golden-desk-dark';
import { M01GoldenDeskLight } from '../m01-golden-desk-light';
import { M01GoldenMobDark } from '../m01-golden-mob-dark';
import { M01GoldenMobLight } from '../m01-golden-mob-light';

const M01_VARIANTS = [
  { name: 'M01_DESK_DARK', Component: M01GoldenDeskDark },
  { name: 'M01_DESK_LIGHT', Component: M01GoldenDeskLight },
  { name: 'M01_MOB_DARK', Component: M01GoldenMobDark },
  { name: 'M01_MOB_LIGHT', Component: M01GoldenMobLight },
] as const;

describe('M01 Golden Variants — WCAG 2.2 AA, Vietnamese Typography & Landmarks', () => {
  for (const { name, Component } of M01_VARIANTS) {
    it(`${name} exposes main#main-content and applies leading-[1.4] for Vietnamese h1`, () => {
      const viRender = render(
        <Component
          content={buildM01Content('vi')}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      const viMain = viRender.container.querySelector('main#main-content');
      expect(viMain).not.toBeNull();

      const viH1 = viRender.container.querySelector('h1');
      expect(viH1).not.toBeNull();
      expect(viH1?.className).toContain('leading-[1.4]');
      viRender.unmount();

      const enRender = render(
        <Component
          content={buildM01Content('en')}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      const enMain = enRender.container.querySelector('main#main-content');
      expect(enMain).not.toBeNull();

      const enH1 = enRender.container.querySelector('h1');
      expect(enH1).not.toBeNull();
      expect(enH1?.className).not.toContain('leading-[1.4]');
      enRender.unmount();
    });
  }

  for (const { name, Component } of M01_VARIANTS) {
    it(`${name} renders the pilot section only when vnRailsEnabled is true`, () => {
      const standby = render(
        <Component
          content={buildM01Content('vi')}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      expect(standby.container.querySelector('#pilot')).toBeNull();
      standby.unmount();

      const enabled = render(
        <Component
          content={buildM01Content('vi', true)}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      expect(enabled.container.querySelector('#pilot')).not.toBeNull();
      enabled.unmount();
    });
  }

  it('M01GoldenDeskDark maintains sequential heading hierarchy without skipped levels', () => {
    const { container, unmount } = render(
      <M01GoldenDeskDark
        content={buildM01Content('vi')}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );

    const headings = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    expect(headings.length).toBeGreaterThan(0);
    expect(headings[0]?.tagName).toBe('H1');

    let prevLevel = 1;
    for (const heading of headings) {
      const level = Number(heading.tagName.slice(1));
      expect(level).toBeLessThanOrEqual(prevLevel + 1);
      prevLevel = level;
    }

    // Topology lock: 5-card dark topology preserved
    expect(container.querySelector('[data-testid="m01-desk-dark-topology"] .md\\:grid-cols-5')).not.toBeNull();
    unmount();
  });

  it('M01GoldenDeskLight preserves 4-card desktop light topology', () => {
    const { container, unmount } = render(
      <M01GoldenDeskLight
        content={buildM01Content('vi')}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );

    expect(container.querySelector('[data-testid="m01-desk-light-topology"] .md\\:grid-cols-4')).not.toBeNull();
    unmount();
  });
});
