'use client';

import React, { useState } from 'react';
import { isValidIpOrCidr } from '@/seed/security/ip-cidr-matcher';
import type { GeoBlockCopy } from './geo-block-copy';

interface GeoBlockAddFormProps {
  copy: GeoBlockCopy;
  busy: boolean;
  onAdd: (cidr: string, label?: string) => void;
  onInvalid: (message: string) => void;
}

export function GeoBlockAddForm({ copy, busy, onAdd, onInvalid }: GeoBlockAddFormProps) {
  const [cidrInput, setCidrInput] = useState('');
  const [labelInput, setLabelInput] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedCidr = cidrInput.trim();
    if (!isValidIpOrCidr(trimmedCidr)) {
      onInvalid(copy.invalidCidrError);
      return;
    }
    const trimmedLabel = labelInput.trim();
    setCidrInput('');
    setLabelInput('');
    onAdd(trimmedCidr, trimmedLabel || undefined);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6"
    >
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-[#F8F9FC]">
        {copy.addFormTitle}
      </h2>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <input
          type="text"
          value={cidrInput}
          onChange={(e) => setCidrInput(e.target.value)}
          placeholder={copy.cidrPlaceholder}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8F9FC] dark:bg-[#090A10] px-3 font-mono text-xs text-slate-900 dark:text-[#F8F9FC] outline-none focus:border-[#4338CA] dark:focus:border-[#6366F1]"
          required
        />
        <input
          type="text"
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder={copy.labelPlaceholder}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8F9FC] dark:bg-[#090A10] px-3 text-xs text-slate-900 dark:text-[#F8F9FC] outline-none focus:border-[#4338CA] dark:focus:border-[#6366F1]"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#4338CA] dark:bg-[#6366F1] px-5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {copy.addButton}
        </button>
      </div>
    </form>
  );
}
