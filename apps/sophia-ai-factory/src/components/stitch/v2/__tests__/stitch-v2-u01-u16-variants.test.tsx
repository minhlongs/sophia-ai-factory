import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { FormEvent } from 'react';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/navigation', () => ({
  Link: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { buildU01Content, type U01AuthState } from '../u01/u01-contract';
import { U01GoldenDeskDark } from '../u01/u01-golden-desk-dark';
import { U01GoldenDeskLight } from '../u01/u01-golden-desk-light';
import { U01GoldenMobDark } from '../u01/u01-golden-mob-dark';
import { U01GoldenMobLight } from '../u01/u01-golden-mob-light';

import { buildU02Content } from '../u02/u02-contract';
import { U02GoldenDeskDark } from '../u02/u02-golden-desk-dark';
import { U02GoldenDeskLight } from '../u02/u02-golden-desk-light';

import { buildU03Content } from '../u03/u03-contract';

import { buildU05Content } from '../u05/u05-contract';
import { U05GoldenDeskDark } from '../u05/u05-golden-desk-dark';
import { U05GoldenDeskLight } from '../u05/u05-golden-desk-light';

import { buildU06Content } from '../u06/u06-contract';
import { U06GoldenDeskLight } from '../u06/u06-golden-desk-light';
import { U06GoldenMobDark } from '../u06/u06-golden-mob-dark';
import { U06GoldenMobLight } from '../u06/u06-golden-mob-light';

import { buildU09Content } from '../u09/u09-contract';

import { buildU13Content, type U13Metrics } from '../u13/u13-contract';
import { U13GoldenDeskDark } from '../u13/u13-golden-desk-dark';
import { U13GoldenDeskLight } from '../u13/u13-golden-desk-light';

import {
  buildU14Content,
  type U14FormatBreakdownItem,
  type U14Metrics,
  type U14UpcomingItem,
} from '../u14/u14-contract';
import { U14GoldenDeskDark } from '../u14/u14-golden-desk-dark';
import { U14GoldenMobDark } from '../u14/u14-golden-mob-dark';
import { U14GoldenMobLight } from '../u14/u14-golden-mob-light';

import { buildU16Content, type U16Metrics } from '../u16/u16-contract';
import { U16GoldenDeskDark } from '../u16/u16-golden-desk-dark';
import { U16GoldenDeskLight } from '../u16/u16-golden-desk-light';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createU01Auth(overrides: Partial<U01AuthState> = {}): U01AuthState {
  return {
    step: 'form',
    formState: {
      companyName: 'Sophia Studio',
      email: 'ceo@sophia.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      agreeTerms: true,
    },
    setFormState: vi.fn(),
    loading: false,
    error: null,
    passkeyLoading: false,
    otpSending: false,
    otpSent: false,
    otpCode: '',
    setOtpCode: vi.fn(),
    otpVerifying: false,
    handleSubmit: vi.fn(async (e: FormEvent) => {
      e.preventDefault();
    }),
    handleSendOtp: vi.fn(async () => undefined),
    handleVerifyOtp: vi.fn(async () => undefined),
    handlePasskey: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('Stitch v2 U01 Register Golden Variants', () => {
  const variants = [
    { name: 'U01GoldenDeskDark', Component: U01GoldenDeskDark, attr: 'U01_DESK_DARK' },
    { name: 'U01GoldenDeskLight', Component: U01GoldenDeskLight, attr: 'U01_DESK_LIGHT' },
    { name: 'U01GoldenMobDark', Component: U01GoldenMobDark, attr: 'U01_MOB_DARK' },
    { name: 'U01GoldenMobLight', Component: U01GoldenMobLight, attr: 'U01_MOB_LIGHT' },
  ] as const;

  for (const { name, Component, attr } of variants) {
    it(`${name} renders form state, interactions, and error/OTP branches`, () => {
      const auth = createU01Auth({
        error: 'Email already registered',
        otpSent: true,
        otpCode: '123456',
      });
      const onSwitchLocale = vi.fn();
      const onToggleTheme = vi.fn();
      const content = buildU01Content('vi', '/dashboard');

      const { container } = render(
        <Component
          content={content}
          auth={auth}
          emailOtpEnabled={true}
          redirectTo="/dashboard"
          onSwitchLocale={onSwitchLocale}
          onToggleTheme={onToggleTheme}
        />,
      );

      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByRole('alert').textContent).toContain('Email already registered');

      fireEvent.click(screen.getByRole('button', { name: 'VI' }));
      fireEvent.click(screen.getByRole('button', { name: 'EN' }));
      expect(onSwitchLocale).toHaveBeenCalledWith('vi');
      expect(onSwitchLocale).toHaveBeenCalledWith('en');

      fireEvent.click(screen.getByTestId('u01-theme-toggle'));
      expect(onToggleTheme).toHaveBeenCalledTimes(1);

      const companyInput = screen.getByLabelText(content.companyLabel);
      const emailInput = screen.getByLabelText(content.emailLabel);
      const passInput = screen.getByLabelText(content.passwordLabel);
      const confirmInput = screen.getByLabelText(content.confirmPasswordLabel);
      const termsCheckbox = screen.getByRole('checkbox');

      fireEvent.change(companyInput, { target: { value: 'New Co' } });
      fireEvent.change(emailInput, { target: { value: 'founder@new.co' } });
      fireEvent.change(passInput, { target: { value: 'Secret999!' } });
      fireEvent.change(confirmInput, { target: { value: 'Secret999!' } });
      fireEvent.click(termsCheckbox);
      expect(auth.setFormState).toHaveBeenCalled();

      const showPassBtns = screen.queryAllByRole('button', { name: /show password/i });
      for (const btn of showPassBtns) {
        fireEvent.click(btn);
      }
      const showConfirmBtns = screen.queryAllByRole('button', { name: /show confirm password/i });
      for (const btn of showConfirmBtns) {
        fireEvent.click(btn);
      }

      fireEvent.click(screen.getByText(content.passkeyLabel).closest('button')!);
      expect(auth.handlePasskey).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByText(content.otpLabel).closest('button')!);
      expect(auth.handleSendOtp).toHaveBeenCalledTimes(1);
    });

    it(`${name} renders loading states and success step in EN`, () => {
      const loadingAuth = createU01Auth({
        loading: true,
        passkeyLoading: true,
        otpSending: true,
      });
      const enContent = buildU01Content('en');

      const { rerender } = render(
        <Component
          content={enContent}
          auth={loadingAuth}
          emailOtpEnabled={false}
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );

      expect(screen.getByText(enContent.submittingLabel)).toBeTruthy();
      expect(screen.getByText(enContent.passkeyLoadingLabel)).toBeTruthy();

      const successAuth = createU01Auth({ step: 'success' });
      rerender(
        <Component
          content={enContent}
          auth={successAuth}
          emailOtpEnabled={true}
          redirectTo="/setup"
          onSwitchLocale={vi.fn()}
          onToggleTheme={vi.fn()}
        />,
      );

      expect(
        screen.queryByRole('button', { name: new RegExp(enContent.submitLabel, 'i') }),
      ).toBeNull();
    });
  }
});

describe('Stitch v2 U02 Recovery Contract & Golden Variants', () => {
  it('buildU02Content returns distinct bilingual content for vi and en', () => {
    const viContent = buildU02Content('vi');
    const enContent = buildU02Content('en');

    expect(viContent.locale).toBe('vi');
    expect(enContent.locale).toBe('en');
    expect(viContent.title).not.toBe(enContent.title);
    expect(viContent.steps.request.code).toBe('01');
    expect(enContent.steps.confirm.code).toBe('02');
    expect(enContent.steps.success.code).toBe('03');
    expect(viContent.highlights.length).toBe(2);
    expect(enContent.navLinks.length).toBe(4);
  });

  it('renders U02GoldenDeskDark and U02GoldenDeskLight across locales', () => {
    const onSwitchLocale = vi.fn();
    const onToggleTheme = vi.fn();

    const { container: darkContainer, rerender: rerenderDark } = render(
      <U02GoldenDeskDark
        content={buildU02Content('vi')}
        activeStep="request"
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
        formSlot={<div data-testid="u02-form-slot">Recovery Form</div>}
      />,
    );
    expect(darkContainer.querySelector('[data-stitch-variant="U02_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByTestId('u02-form-slot')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    fireEvent.click(screen.getByRole('button', { name: 'VI' }));
    fireEvent.click(screen.getByTestId('u02-theme-toggle'));
    expect(onSwitchLocale).toHaveBeenCalledWith('en');
    expect(onSwitchLocale).toHaveBeenCalledWith('vi');
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    rerenderDark(
      <U02GoldenDeskDark
        content={buildU02Content('en')}
        activeStep="success"
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
        formSlot={<div>Recovery EN</div>}
      />,
    );

    cleanup();

    const { container: lightContainer, rerender: rerenderLight } = render(
      <U02GoldenDeskLight
        content={buildU02Content('en')}
        activeStep="confirm"
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
        formSlot={<div data-testid="u02-light-slot">Confirm Form</div>}
      />,
    );
    expect(lightContainer.querySelector('[data-stitch-variant="U02_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByTestId('u02-light-slot')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    fireEvent.click(screen.getByRole('button', { name: 'VI' }));
    fireEvent.click(screen.getByTestId('u02-theme-toggle'));

    rerenderLight(
      <U02GoldenDeskLight
        content={buildU02Content('vi')}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
        formSlot={<div>Confirm VI</div>}
      />,
    );
  });
});

describe('Stitch v2 U03 Agency Onboarding Contract', () => {
  it('buildU03Content returns bilingual 5-step onboarding metadata', () => {
    const viContent = buildU03Content('vi');
    const enContent = buildU03Content('en');

    expect(viContent.locale).toBe('vi');
    expect(enContent.locale).toBe('en');
    expect(viContent.steps).toHaveLength(5);
    expect(enContent.steps).toHaveLength(5);
    expect(viContent.guarantees).toHaveLength(3);
    expect(viContent.wizardSectionTitle).not.toBe(enContent.wizardSectionTitle);
    expect(viContent.eyebrow).not.toBe(enContent.eyebrow);
  });
});

describe('Stitch v2 U05 First Value Golden Variants', () => {
  it('renders U05GoldenDeskDark and U05GoldenDeskLight for pilot and standard modes', () => {
    const viContent = buildU05Content('vi');
    const enContent = buildU05Content('en');

    expect(viContent.deskDarkNav.find((i) => i.id === 'video-studio')?.href).toBe('/video-studio');
    expect(enContent.deskDarkNav.find((i) => i.id === 'video-studio')?.href).toBe('/video-studio');

    const { container: darkContainer } = render(
      <U05GoldenDeskDark
        content={viContent}
        title="Video đầu tiên"
        subtitle="Quy trình 4 bước"
        backToDashboardLabel="Quay lại"
        isPilot={false}
        journeySlot={<div data-testid="u05-journey-dark">Journey Dark</div>}
      />,
    );
    expect(darkContainer.querySelector('[data-stitch-variant="U05_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByTestId('u05-journey-dark')).toBeTruthy();
    expect(screen.getAllByText(viContent.workspaceModeBadge).length).toBeGreaterThan(0);

    cleanup();

    const { container: darkPilot } = render(
      <U05GoldenDeskDark
        content={enContent}
        title="First Video Pilot"
        subtitle="Pilot Mode"
        backToDashboardLabel="Back"
        isPilot={true}
        journeySlot={<div>Pilot Slot</div>}
      />,
    );
    expect(darkPilot.querySelector('[data-stitch-variant="U05_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByText(enContent.pilotEyebrow)).toBeTruthy();

    cleanup();

    const { container: lightContainer } = render(
      <U05GoldenDeskLight
        content={enContent}
        title="First Video Light"
        subtitle="Light studio"
        backToDashboardLabel="Dashboard"
        isPilot={false}
        journeySlot={<div data-testid="u05-journey-light">Journey Light</div>}
      />,
    );
    expect(lightContainer.querySelector('[data-stitch-variant="U05_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByTestId('u05-journey-light')).toBeTruthy();

    cleanup();

    render(
      <U05GoldenDeskLight
        content={viContent}
        title="Pilot Light"
        subtitle="Pilot"
        backToDashboardLabel="Back"
        isPilot={true}
        journeySlot={<div>Pilot Light Slot</div>}
      />,
    );
    expect(screen.getByText(viContent.pilotEyebrow)).toBeTruthy();
  });
});

describe('Stitch v2 U06 Dashboard Golden Variants', () => {
  const populatedData = {
    metrics: [],
    campaignMetrics: {
      totalCampaigns: 12,
      activeCampaigns: 4,
      completedCampaigns: 8,
      failedCampaigns: 0,
      totalVideosGenerated: 38,
      successRate: 100,
    },
    recentActivities: [
      {
        id: 'act-1',
        type: 'campaign' as const,
        description: 'Published affiliate short #1',
        status: 'completed',
        date: '2026-12-10',
      },
    ],
    topAffiliates: [],
  };

  const readyState = {
    ownerVerified: true,
    byokEncrypted: true,
    providersConfigured: ['openrouter', 'elevenlabs', 'heygen'],
    providersReady: ['openrouter', 'elevenlabs', 'heygen'],
    subscriptionActive: true,
    tier: 'PREMIUM',
    mcuBalance: 420,
    capabilities: [],
    readyForMissions: true,
    issues: [],
  };

  const variants = [
    { name: 'U06GoldenDeskLight', Component: U06GoldenDeskLight, attr: 'U06_DESK_LIGHT' },
    { name: 'U06GoldenMobDark', Component: U06GoldenMobDark, attr: 'U06_MOB_DARK' },
    { name: 'U06GoldenMobLight', Component: U06GoldenMobLight, attr: 'U06_MOB_LIGHT' },
  ] as const;

  for (const { name, Component, attr } of variants) {
    it(`${name} renders empty/error/guest state and populated/ready state`, () => {
      const viContent = buildU06Content('vi');
      expect(viContent.kpiLabels.videos.footer).toBe('Pure-Data BYOK');
      const { container } = render(
        <Component
          content={viContent}
          initialData={undefined}
          loadFailed={true}
          readiness={null}
          user={null}
          isAuthenticated={false}
        />,
      );

      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByTestId('dashboard-load-error-boundary')).toBeTruthy();
      expect(screen.getByText(viContent.emptyActivityTitle)).toBeTruthy();

      cleanup();

      const enContent = buildU06Content('en');
      const { container: popContainer } = render(
        <Component
          content={enContent}
          initialData={populatedData}
          loadFailed={false}
          readiness={readyState}
          user={{ name: 'Minh Long', email: 'ceo@sophia.test', tier: 'ENTERPRISE' }}
          isAuthenticated={true}
        />,
      );

      expect(popContainer.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByText('Published affiliate short #1')).toBeTruthy();
      expect(screen.queryByTestId('dashboard-load-error-boundary')).toBeNull();
    });
  }
});

describe('Stitch v2 U09 Viral Expansion Contract', () => {
  it('buildU09Content handles zero, populated, and clamped stats across vi and en', () => {
    const viZero = buildU09Content('vi', {
      soundsCount: 0,
      lineagesCount: 0,
      completedLineagesCount: 0,
      activeLocalesCount: 0,
      supportedLocalesCount: 0,
    });
    expect(viZero.locale).toBe('vi');
    expect(viZero.kpis).toHaveLength(4);
    expect(viZero.kpis[2]?.progressPercent).toBe(0);
    expect(viZero.kpis[3]?.progressPercent).toBe(0);

    const enPopulated = buildU09Content('en', {
      soundsCount: 10,
      lineagesCount: 25,
      completedLineagesCount: 20,
      activeLocalesCount: 4,
      supportedLocalesCount: 5,
    });
    expect(enPopulated.locale).toBe('en');
    expect(enPopulated.eyebrow).not.toBe(viZero.eyebrow);
    expect(enPopulated.kpis[0]?.progressPercent).toBe(50);
    expect(enPopulated.kpis[2]?.progressPercent).toBe(80);
    expect(enPopulated.kpis[3]?.progressPercent).toBe(80);
    expect(enPopulated.capabilities).toHaveLength(3);

    const clamped = buildU09Content('en', {
      soundsCount: 100,
      lineagesCount: 100,
      completedLineagesCount: 200,
      activeLocalesCount: 10,
      supportedLocalesCount: 5,
    });
    expect(clamped.kpis[0]?.progressPercent).toBe(100);
    expect(clamped.kpis[2]?.progressPercent).toBe(100);
    expect(clamped.kpis[3]?.progressPercent).toBe(100);
  });
});

describe('Stitch v2 U13 YouTube Strategy Golden Variants', () => {
  const metrics: U13Metrics = {
    channelConfigCount: 3,
    totalStrategies: 14,
    uniqueContentTypes: 5,
    latestStrategyDate: '2026-12-10',
  };

  it('renders U13GoldenDeskDark and U13GoldenDeskLight with vi and en content', () => {
    const { container: darkContainer } = render(
      <U13GoldenDeskDark
        content={buildU13Content('vi')}
        title="Chiến lược YouTube"
        subtitle="Tối ưu nội dung dài hạn"
        channelConfigsLabel="Cấu hình kênh"
        channelConfigsCountText="3 kênh đang hoạt động"
        metrics={metrics}
        triggerSlot={<button type="button">Generate Strategy</button>}
        strategyHistorySlot={<div data-testid="u13-history-dark">History Rows</div>}
      />,
    );
    expect(darkContainer.querySelector('[data-stitch-variant="U13_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByTestId('u13-history-dark')).toBeTruthy();

    cleanup();

    const { container: lightContainer, rerender: rerenderLight } = render(
      <U13GoldenDeskLight
        content={buildU13Content('en')}
        title="YouTube Strategy"
        subtitle="Long-term content strategy"
        channelConfigsLabel="Channel Configs"
        channelConfigsCountText="3 active channels"
        metrics={metrics}
        triggerSlot={<button type="button">Generate</button>}
        strategyHistorySlot={<div data-testid="u13-history-light">History Light</div>}
      />,
    );
    expect(lightContainer.querySelector('[data-stitch-variant="U13_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByTestId('u13-history-light')).toBeTruthy();

    rerenderLight(
      <U13GoldenDeskLight
        content={buildU13Content('vi')}
        title="Chiến lược YouTube Light"
        subtitle="Nội dung dài hạn"
        channelConfigsLabel="Cấu hình kênh"
        channelConfigsCountText="3 kênh"
        metrics={metrics}
        triggerSlot={<button type="button">Tạo</button>}
        strategyHistorySlot={<div>Lịch sử</div>}
      />,
    );
  });
});

describe('Stitch v2 U14 Content Calendar Golden Variants', () => {
  const metrics: U14Metrics = {
    totalScheduled: 10,
    scheduledCount: 4,
    generatingCount: 2,
    readyCount: 2,
    publishedCount: 2,
    attentionCount: 0,
    readinessPercent: 40,
    nextScheduledDate: '2026-12-15',
  };

  const formatBreakdown: U14FormatBreakdownItem[] = [
    { format: 'Shorts', count: 6, percent: 60 },
    { format: 'Long-form', count: 4, percent: 40 },
  ];

  const upcomingEntries: U14UpcomingItem[] = [
    {
      id: 'u1',
      title: 'Affiliate Hook #1',
      topic: 'Affiliate',
      contentType: 'short',
      formattedDate: 'Dec 15',
      formattedTime: '10:00',
      status: 'scheduled',
    },
    {
      id: 'u2',
      title: 'Review Reel #2',
      topic: 'Review',
      contentType: 'reel',
      formattedDate: 'Dec 16',
      formattedTime: '14:00',
      status: 'ready',
    },
  ];

  const variants = [
    { name: 'U14GoldenDeskDark', Component: U14GoldenDeskDark, attr: 'U14_DESK_DARK' },
    { name: 'U14GoldenMobDark', Component: U14GoldenMobDark, attr: 'U14_MOB_DARK' },
    { name: 'U14GoldenMobLight', Component: U14GoldenMobLight, attr: 'U14_MOB_LIGHT' },
  ] as const;

  for (const { name, Component, attr } of variants) {
    it(`${name} renders both empty and populated breakdown/upcoming states`, () => {
      const viContent = buildU14Content('vi');
      const { container: emptyContainer } = render(
        <Component
          content={viContent}
          title="Lịch nội dung"
          subtitle="Kế hoạch xuất bản"
          currentMonthLabel="Tháng 12, 2026"
          metrics={metrics}
          formatBreakdown={[]}
          upcomingEntries={[]}
          calendarGridSlot={<div data-testid="u14-grid">Calendar Grid</div>}
        />,
      );
      expect(emptyContainer.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByTestId('u14-grid')).toBeTruthy();

      cleanup();

      const enContent = buildU14Content('en');
      const { container: popContainer } = render(
        <Component
          content={enContent}
          title="Content Calendar"
          subtitle="Publishing schedule"
          currentMonthLabel="December 2026"
          metrics={metrics}
          formatBreakdown={formatBreakdown}
          upcomingEntries={upcomingEntries}
          calendarGridSlot={<div>Populated Grid</div>}
        />,
      );
      expect(popContainer.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByText('Affiliate Hook #1')).toBeTruthy();
    });
  }
});

describe('Stitch v2 U16 Script Studio Golden Variants', () => {
  const populatedMetrics: U16Metrics = {
    totalScripts: 5,
    hasSelectedScript: true,
    selectedTitle: 'Viral Affiliate Script #1',
    selectedStatus: 'READY',
    selectedCreatedAt: '2026-12-10',
    selectedWordCount: 420,
    selectedSectionCount: 3,
    totalSections: 4,
    selectedDuration: '60s',
    selectedTone: 'Energetic',
    selectedPacing: 'Fast',
    latestScriptDate: '2026-12-10',
    sectionBreakdown: [
      { id: 'hook', label: 'Hook', wordCount: 45, hasContent: true },
      { id: 'callToAction', label: 'CTA', wordCount: 0, hasContent: false },
    ],
  };

  const emptyMetrics: U16Metrics = {
    ...populatedMetrics,
    totalScripts: 0,
    hasSelectedScript: false,
    selectedSectionCount: 0,
    totalSections: 0,
    sectionBreakdown: [],
  };

  it('renders U16GoldenDeskDark and U16GoldenDeskLight in populated and empty script states', () => {
    const { container: darkPop } = render(
      <U16GoldenDeskDark
        content={buildU16Content('vi')}
        title="Xưởng Kịch bản"
        subtitle="Biên tập kịch bản AI"
        scriptListSlot={<div data-testid="u16-list">List</div>}
        scriptViewerSlot={<div data-testid="u16-viewer">Viewer</div>}
        metrics={populatedMetrics}
      />,
    );
    expect(darkPop.querySelector('[data-stitch-variant="U16_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByText('Viral Affiliate Script #1')).toBeTruthy();

    cleanup();

    render(
      <U16GoldenDeskDark
        content={buildU16Content('en')}
        title="Script Studio Empty"
        subtitle="No script selected"
        scriptListSlot={<div>Empty List</div>}
        scriptViewerSlot={<div>Empty Viewer</div>}
        metrics={emptyMetrics}
      />,
    );
    expect(screen.getAllByText('Script Studio Empty').length).toBeGreaterThan(0);

    cleanup();

    const { container: lightPop } = render(
      <U16GoldenDeskLight
        content={buildU16Content('en')}
        title="Script Studio Light"
        subtitle="Light mode"
        scriptListSlot={<div>Light List</div>}
        scriptViewerSlot={<div>Light Viewer</div>}
        metrics={populatedMetrics}
      />,
    );
    expect(lightPop.querySelector('[data-stitch-variant="U16_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByText('Viral Affiliate Script #1')).toBeTruthy();

    cleanup();

    render(
      <U16GoldenDeskLight
        content={buildU16Content('vi')}
        title="Kịch bản trống"
        subtitle="Chưa chọn"
        scriptListSlot={<div>Empty</div>}
        scriptViewerSlot={<div>Empty</div>}
        metrics={emptyMetrics}
      />,
    );
    expect(screen.getAllByText('Kịch bản trống').length).toBeGreaterThan(0);
  });
});
