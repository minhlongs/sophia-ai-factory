/**
 * 1-Click Starter KOL Persona Quick-Create Widget
 *
 * Eliminates the 0-persona onboarding dead-end inside `/video-studio` by
 * creating and auto-selecting a niche-matched starter KOL Persona via
 * `POST /api/personas` without leaving the page.
 *
 * Visual & Accessibility Contract:
 * - Zero hardcoded hex colors (semantic Tailwind tokens only)
 * - All 4 async states rendered visibly adjacent to the CTA
 *   (Idle >= 44px touch target, Loading, Success, inline role="alert" Error)
 * - Bilingual VN + EN labels
 *
 * @module components/niche-studio/starter-persona-quick-create
 */

'use client';

import React, { useState } from 'react';
import type { NichePersonaOption } from './niche-form-product-inputs';

export interface StarterPersonaQuickCreateProps {
  niche: 'saas_global' | 'crypto_global';
  locale: 'en' | 'vi';
  onCreated: (persona: NichePersonaOption) => void;
}

type CreateStatus = 'idle' | 'loading' | 'success' | 'error';

function generateCollisionSafeSuffix(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  return Math.random().toString(36).slice(2, 6).padEnd(4, '0');
}

export function buildStarterPersonaPayload(
  niche: 'saas_global' | 'crypto_global',
  locale: 'en' | 'vi',
) {
  const suffix = generateCollisionSafeSuffix();
  if (niche === 'crypto_global') {
    return {
      slug: `crypto-kol-${suffix}`,
      displayName:
        locale === 'vi' ? 'Alex — Chuyên gia Crypto & Web3' : 'Alex — Crypto & Web3 Analyst',
      niche: 'crypto_global',
      contrarianThesis:
        'Most traders bleed fees on default exchange tiers because they ignore verified fee-rebate structures and strict risk controls.',
      toneRules: {
        voiceStyle: 'conversational_ugc',
        pacingWpm: 165,
      },
      productionMode: false,
    };
  }
  return {
    slug: `saas-kol-${suffix}`,
    displayName: locale === 'vi' ? 'Alex — Chuyên gia AI SaaS' : 'Alex — AI SaaS Specialist',
    niche: 'saas_global',
    contrarianThesis:
      'Most teams waste 10+ hours every week gluing manual workflows together instead of deploying one automated AI tool.',
    toneRules: {
      voiceStyle: 'conversational_ugc',
      pacingWpm: 165,
    },
    productionMode: false,
  };
}

export function StarterPersonaQuickCreate({
  niche,
  locale,
  onCreated,
}: StarterPersonaQuickCreateProps) {
  const [status, setStatus] = useState<CreateStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdPersona, setCreatedPersona] = useState<NichePersonaOption | null>(null);

  const isVi = locale === 'vi';

  const handleQuickCreate = async () => {
    setStatus('loading');
    setErrorMessage(null);

    try {
      const payload = buildStarterPersonaPayload(niche, locale);
      const res = await fetch('/api/personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        | { persona?: NichePersonaOption; error?: string }
        | null;

      if (!res.ok || !data?.persona?.id) {
        const msg =
          data?.error ||
          (isVi
            ? 'Không thể tạo KOL mẫu lúc này. Vui lòng thử lại.'
            : 'Could not create starter KOL persona. Please try again.');
        setStatus('error');
        setErrorMessage(msg);
        return;
      }

      const persona: NichePersonaOption = {
        id: data.persona.id,
        slug: data.persona.slug,
        displayName: data.persona.displayName,
        niche: data.persona.niche ?? niche,
      };
      setCreatedPersona(persona);
      setStatus('success');
      onCreated(persona);
    } catch {
      setStatus('error');
      setErrorMessage(
        isVi
          ? 'Lỗi kết nối khi tạo KOL mẫu. Vui lòng kiểm tra mạng và thử lại.'
          : 'Network error while creating starter KOL persona. Please retry.',
      );
    }
  };

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
      <p className="text-[11px] leading-relaxed text-foreground">
        {isVi
          ? 'Chưa có KOL Persona nào trong workspace. Tạo nhanh 1 KOL mẫu khớp ngách để mở khóa chế độ Hybrid A-Roll/B-Roll ngay.'
          : 'No KOL Personas in this workspace yet. Create a niche-matched starter KOL in 1 click to unlock Hybrid A-Roll/B-Roll immediately.'}
      </p>
      <button
        type="button"
        onClick={() => void handleQuickCreate()}
        disabled={status === 'loading'}
        aria-busy={status === 'loading'}
        className="min-h-[44px] w-full rounded-lg border border-amber-500/40 bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === 'loading'
          ? isVi
            ? 'Đang tạo KOL mẫu...'
            : 'Creating starter KOL persona...'
          : isVi
            ? '⚡ Tạo Nhanh KOL Mẫu 1-Click (Không cần rời trang)'
            : '⚡ 1-Click Create Starter KOL Persona'}
      </button>
      {status === 'success' && createdPersona && (
        <div
          role="status"
          className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-800 dark:text-emerald-200"
        >
          {isVi
            ? `✓ Đã tạo & tự động chọn KOL: ${createdPersona.displayName} (${createdPersona.slug})`
            : `✓ Created & auto-selected KOL: ${createdPersona.displayName} (${createdPersona.slug})`}
        </div>
      )}
      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-700 dark:text-rose-300"
        >
          ⚠️ {errorMessage}
        </div>
      )}
    </div>
  );
}
