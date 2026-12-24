import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

import { buildM02Content } from '../m02-contract';
import { M02GoldenDeskDark } from '../m02-golden-desk-dark';
import { M02GoldenDeskLight } from '../m02-golden-desk-light';
import { M02GoldenMobDark } from '../m02-golden-mob-dark';
import { M02GoldenMobLight } from '../m02-golden-mob-light';

const M02_VARIANTS = [
  { name: 'M02_DESK_DARK', Component: M02GoldenDeskDark, isMobile: false },
  { name: 'M02_DESK_LIGHT', Component: M02GoldenDeskLight, isMobile: false },
  { name: 'M02_MOB_DARK', Component: M02GoldenMobDark, isMobile: true },
  { name: 'M02_MOB_LIGHT', Component: M02GoldenMobLight, isMobile: true },
] as const;

describe('M02 Golden Variants — WCAG 2.2 AA, Vietnamese Typography & Landmarks', () => {
  for (const { name, Component, isMobile } of M02_VARIANTS) {
    it(`${name} exposes main#main-content and applies leading-[1.4] for Vietnamese h1`, () => {
      const viRender = render(
        <Component
          content={buildM02Content('vi')}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      expect(viRender.container.querySelector('main#main-content')).not.toBeNull();

      if (isMobile) {
        expect(viRender.container.querySelector('#top')).not.toBeNull();
      }

      const viH1 = viRender.container.querySelector('h1');
      expect(viH1).not.toBeNull();
      expect(viH1?.className).toContain('leading-[1.4]');
      expect(viH1?.className).not.toContain('leading-[1.32]');
      viRender.unmount();

      const enRender = render(
        <Component
          content={buildM02Content('en')}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );
      expect(enRender.container.querySelector('main#main-content')).not.toBeNull();

      const enH1 = enRender.container.querySelector('h1');
      expect(enH1).not.toBeNull();
      expect(enH1?.className).toContain('leading-[1.15]');
      enRender.unmount();
    });
  }
});
