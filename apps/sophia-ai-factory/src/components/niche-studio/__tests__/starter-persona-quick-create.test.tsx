/**
 * 1-Click Starter KOL Persona & 3-Key Talking-Head Selector UI Tests.
 *
 * Covers:
 * - `buildStarterPersonaPayload` Zod compliance against `PersonaProfileCreateSchema`
 * - `StarterPersonaQuickCreate` all 4 async states (Idle >= 44px, Loading, Success, Error)
 * - `NicheFormProductInputs` rendering of StarterPersonaQuickCreate (0 personas) + Talking-Head selector
 * - `NicheCampaignForm` end-to-end auto-select + `talkingHeadMode: 'fal_3key_economy'` payload dispatch
 *
 * @module components/niche-studio/__tests__/starter-persona-quick-create.test
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PersonaProfileCreateSchema } from '@/seed/types/persona-profile';
import {
  StarterPersonaQuickCreate,
  buildStarterPersonaPayload,
} from '../starter-persona-quick-create';
import { NicheFormProductInputs } from '../niche-form-product-inputs';
import { NicheCampaignForm } from '../niche-campaign-form';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'standard_4beat' as const },
  })),
  setWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'standard_4beat' as const },
  })),
  saveNicheWorkspaceOfferAction: vi.fn(),
}));

vi.mock('@/forest/actions/niche-video-actions', () => ({
  previewNicheVideoPlanAction: vi.fn(),
  dispatchNicheVideoCampaignAction: vi.fn(),
}));

const mockT = (key: string) => `t_${key}`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('buildStarterPersonaPayload', () => {
  it('produces valid PersonaProfileCreateSchema payloads for saas_global and crypto_global in both locales', () => {
    const saasVi = buildStarterPersonaPayload('saas_global', 'vi');
    const saasEn = buildStarterPersonaPayload('saas_global', 'en');
    const cryptoVi = buildStarterPersonaPayload('crypto_global', 'vi');
    const cryptoEn = buildStarterPersonaPayload('crypto_global', 'en');

    expect(() => PersonaProfileCreateSchema.parse(saasVi)).not.toThrow();
    expect(() => PersonaProfileCreateSchema.parse(saasEn)).not.toThrow();
    expect(() => PersonaProfileCreateSchema.parse(cryptoVi)).not.toThrow();
    expect(() => PersonaProfileCreateSchema.parse(cryptoEn)).not.toThrow();

    expect(saasVi.slug).toMatch(/^saas-kol-[a-z0-9]{4}$/);
    expect(cryptoEn.slug).toMatch(/^crypto-kol-[a-z0-9]{4}$/);
    expect(saasVi.productionMode).toBe(false);
    expect(cryptoVi.productionMode).toBe(false);
    expect(saasVi.displayName).toContain('Chuyên gia AI SaaS');
    expect(cryptoEn.displayName).toContain('Crypto & Web3');
  });
});

describe('StarterPersonaQuickCreate', () => {
  it('renders >=44px idle CTA in Vietnamese and transitions Loading -> Success -> onCreated', async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const onCreated = vi.fn();

    render(
      <StarterPersonaQuickCreate niche="saas_global" locale="vi" onCreated={onCreated} />,
    );

    const btn = screen.getByRole('button', { name: /Tạo Nhanh KOL Mẫu 1-Click/i });
    expect(btn.className).toContain('min-h-[44px]');

    fireEvent.click(btn);
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText(/Đang tạo KOL mẫu/i)).toBeDefined();

    resolveFetch?.(
      new Response(
        JSON.stringify({
          persona: {
            id: 'persona_starter_1',
            slug: 'saas-kol-ab12',
            displayName: 'Alex — Chuyên gia AI SaaS',
            niche: 'saas_global',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith({
        id: 'persona_starter_1',
        slug: 'saas-kol-ab12',
        displayName: 'Alex — Chuyên gia AI SaaS',
        niche: 'saas_global',
      });
    });

    const statusBanner = screen.getByRole('status');
    expect(statusBanner.textContent).toContain('saas-kol-ab12');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/personas',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('renders inline role="alert" error when POST /api/personas returns HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const onCreated = vi.fn();

    render(
      <StarterPersonaQuickCreate niche="crypto_global" locale="en" onCreated={onCreated} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /1-Click Create Starter KOL Persona/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert.textContent).toContain('Forbidden');
    });
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('renders inline role="alert" fallback error on network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
    const onCreated = vi.fn();

    render(
      <StarterPersonaQuickCreate niche="saas_global" locale="en" onCreated={onCreated} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /1-Click Create Starter KOL Persona/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert.textContent).toContain('Network error');
    });
    expect(onCreated).not.toHaveBeenCalled();
  });
});

describe('NicheFormProductInputs & NicheCampaignForm integration', () => {
  it('renders talking-head selector and fires fal_3key_economy changes', () => {
    const handleChange = vi.fn();
    render(
      <NicheFormProductInputs
        values={{
          productName: 'Linear',
          productUrl: 'https://linear.app',
          affiliateCode: 'REF',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
          locale: 'en',
          talkingHeadMode: 'auto_heygen',
        }}
        personas={[]}
        niche="saas_global"
        locale="en"
        onPersonaCreated={vi.fn()}
        onChange={handleChange}
        t={mockT}
      />,
    );

    expect(screen.getByRole('button', { name: /1-Click Create Starter KOL Persona/i })).toBeDefined();
    const selector = document.getElementById('niche-talking-head-mode') as unknown as HTMLSelectElement;
    expect(selector).toBeTruthy();
    expect(selector.value).toBe('auto_heygen');

    fireEvent.change(selector, { target: { value: 'fal_3key_economy' } });
    expect(handleChange).toHaveBeenCalledWith('talkingHeadMode', 'fal_3key_economy');
  });

  it('creates starter persona in 1 click, auto-selects it, and dispatches fal_3key_economy mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/personas' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            persona: {
              id: 'persona_auto_1',
              slug: 'saas-kol-99zz',
              displayName: 'Alex — AI SaaS Specialist',
              niche: 'saas_global',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ personas: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.mocked(previewNicheVideoPlanAction).mockResolvedValueOnce({
      success: true,
      data: { planId: 'plan_1' } as never,
    });
    vi.mocked(dispatchNicheVideoCampaignAction).mockResolvedValueOnce({
      success: true,
      data: { planId: 'plan_1', trackedUrl: 'https://aff.mekongmind.com/api/track/1', dispatched: true },
    });

    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="en"
        t={mockT}
      />,
    );

    // 1-Click create starter persona when 0 personas exist
    const quickBtn = await screen.findByRole('button', {
      name: /1-Click Create Starter KOL Persona/i,
    });
    fireEvent.click(quickBtn);

    await waitFor(() => {
      const personaSelect = document.getElementById('niche-persona-id') as unknown as HTMLSelectElement;
      expect(personaSelect.value).toBe('persona_auto_1');
    });
    expect(screen.getByRole('status').textContent).toContain('saas-kol-99zz');

    // Switch Talking-Head engine to 3-Key Economy Mode
    const talkingHeadSelect = document.getElementById('niche-talking-head-mode') as unknown as HTMLSelectElement;
    fireEvent.change(talkingHeadSelect, { target: { value: 'fal_3key_economy' } });

    // Submit form
    const form = document.getElementById('niche-campaign-form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(dispatchNicheVideoCampaignAction).toHaveBeenCalledWith(
        expect.objectContaining({
          personaId: 'persona_auto_1',
          talkingHeadMode: 'fal_3key_economy',
        }),
      );
    });
  });
});
