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
      className="rounded-2xl border border-border bg-card p-6"
    >
      <h2 className="mb-4 text-base font-semibold text-foreground">
        {copy.addFormTitle}
      </h2>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <input
          type="text"
          value={cidrInput}
          onChange={(e) => setCidrInput(e.target.value)}
          placeholder={copy.cidrPlaceholder}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
          required
        />
        <input
          type="text"
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder={copy.labelPlaceholder}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {copy.addButton}
        </button>
      </div>
    </form>
  );
}
