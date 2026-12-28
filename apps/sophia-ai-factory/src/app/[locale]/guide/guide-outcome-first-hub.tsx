'use client';

import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from '@/navigation';
import {
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  buildGuideAiMarkdown,
  getGuideOutcomeHubCopy,
  type GuideOutcomeHubCopy,
  type GuideOutcomeLocale,
  type GuidePersonaId,
  type PersonaTab,
} from './guide-outcome-first-data';

type CopyStatus = 'idle' | 'copying' | 'copied' | 'error';

interface CopyState {
  readonly id: string;
  readonly status: CopyStatus;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

interface CopyFeedbackProps {
  readonly active: boolean;
  readonly status: CopyStatus;
  readonly copiedLabel: string;
  readonly errorLabel: string;
}

function InlineCopyFeedback({
  active,
  status,
  copiedLabel,
  errorLabel,
}: CopyFeedbackProps) {
  if (!active || status === 'idle' || status === 'copying') return null;
  if (status === 'copied') {
    return (
      <span
        role="status"
        className="font-sans text-xs font-medium leading-relaxed text-primary"
      >
        {copiedLabel}
      </span>
    );
  }
  return (
    <span
      role="alert"
      className="font-sans text-xs font-medium leading-relaxed text-destructive"
    >
      {errorLabel}
    </span>
  );
}

interface PersonaPanelProps {
  readonly persona: PersonaTab;
  readonly copy: GuideOutcomeHubCopy;
  readonly copyState: CopyState;
  readonly onCopy: (id: string, text: string) => void;
}

function PersonaTabPanel({
  persona,
  copy,
  copyState,
  onCopy,
}: PersonaPanelProps) {
  const updateId = `update-${persona.id}`;
  return (
    <div
      role="tabpanel"
      id={`persona-panel-${persona.id}`}
      aria-labelledby={`persona-tab-${persona.id}`}
      className="mt-4 rounded-xl border border-border bg-background p-5 space-y-4"
    >
      <div className="space-y-1">
        <h4 className="font-sans text-base font-semibold leading-relaxed text-foreground">
          {persona.headline}
        </h4>
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          {persona.summary}
        </p>
      </div>

      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {persona.steps.map((item) => {
          const itemCopyId = `${persona.id}-${item.step}`;
          const isActive = copyState.id === itemCopyId;
          return (
            <li
              key={item.step}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4"
            >
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 font-sans text-xs font-semibold tabular-nums text-primary">
                  {item.step}
                </span>
                <h5 className="font-sans text-sm font-semibold leading-relaxed text-foreground">
                  {item.title}
                </h5>
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
              </div>

              {item.command ? (
                <div className="space-y-2">
                  <code className="block overflow-x-auto rounded-md border border-border bg-muted p-2.5 font-mono text-xs text-foreground">
                    {item.command}
                  </code>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCopy(itemCopyId, item.command!)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 font-sans text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      {isActive && copyState.status === 'copied' ? (
                        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copy.copyCommandLabel}
                    </button>
                    <InlineCopyFeedback
                      active={isActive}
                      status={copyState.status}
                      copiedLabel={copy.copiedInlineLabel}
                      errorLabel={copy.copyErrorInlineLabel}
                    />
                  </div>
                </div>
              ) : null}

              {item.href && item.ctaLabel ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 font-sans text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  {item.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ol>

      {persona.paneExplainer ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-1">
            <p className="font-sans text-xs font-semibold leading-relaxed text-foreground">
              {persona.paneExplainer.leftTitle}
            </p>
            <p className="font-sans text-xs leading-relaxed text-muted-foreground">
              {persona.paneExplainer.leftDetail}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-1">
            <p className="font-sans text-xs font-semibold leading-relaxed text-foreground">
              {persona.paneExplainer.rightTitle}
            </p>
            <p className="font-sans text-xs leading-relaxed text-muted-foreground">
              {persona.paneExplainer.rightDetail}
            </p>
          </div>
        </div>
      ) : null}

      {persona.updateCommand ? (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-sans text-xs font-semibold leading-relaxed text-foreground">
              {persona.updateCommand.label}
            </p>
            <code className="block font-mono text-xs text-primary">
              {persona.updateCommand.command}
            </code>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(updateId, persona.updateCommand!.command)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 font-sans text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              {copyState.id === updateId && copyState.status === 'copied' ? (
                <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copy.copyCommandLabel}
            </button>
            <InlineCopyFeedback
              active={copyState.id === updateId}
              status={copyState.status}
              copiedLabel={copy.copiedInlineLabel}
              errorLabel={copy.copyErrorInlineLabel}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface OutcomeRouterSectionProps {
  readonly copy: GuideOutcomeHubCopy;
  readonly copyState: CopyState;
  readonly onCopy: (id: string, text: string) => void;
}

function CarFourGearsStrip({
  copy,
  copyState,
  onCopy,
}: OutcomeRouterSectionProps) {
  return (
    <div
      data-testid="guide-car-four-gears"
      className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3"
    >
      <div className="space-y-1">
        <h4 className="font-sans text-base font-semibold leading-relaxed text-foreground">
          {copy.carGearsTitle}
        </h4>
        <p className="font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {copy.carGearsSubtitle}
        </p>
      </div>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {copy.carGears.map((item) => {
          const gearCopyId = `car-gear-${item.gear}`;
          const isActive = copyState.id === gearCopyId;
          const copyPayload = `${item.slashCommand} "${item.prompt}"`;
          return (
            <li
              key={item.gear}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground">
                      {item.gear}
                    </span>
                    <code className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                      {item.slashCommand}
                    </code>
                  </div>
                  <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-sans text-xs font-medium tabular-nums text-muted-foreground">
                    {item.costBadge}
                  </span>
                </div>
                <p className="font-sans text-sm font-semibold leading-relaxed text-foreground">
                  {item.title}
                </p>
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
                <p className="rounded-md border border-border bg-muted p-2.5 font-sans text-xs italic leading-relaxed text-foreground">
                  &ldquo;{item.prompt}&rdquo;
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid={`copy-gear-${item.gear}`}
                  onClick={() => onCopy(gearCopyId, copyPayload)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 font-sans text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {isActive && copyState.status === 'copied' ? (
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copy.copyPromptLabel}
                </button>
                <InlineCopyFeedback
                  active={isActive}
                  status={copyState.status}
                  copiedLabel={copy.copiedInlineLabel}
                  errorLabel={copy.copyErrorInlineLabel}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function OutcomeRouterSection({
  copy,
  copyState,
  onCopy,
}: OutcomeRouterSectionProps) {
  return (
    <div
      data-testid="guide-outcome-router"
      className="rounded-xl border border-border bg-card p-5 space-y-4"
    >
      <CarFourGearsStrip copy={copy} copyState={copyState} onCopy={onCopy} />

      <div className="space-y-1">
        <h3 className="font-sans text-lg font-semibold leading-relaxed text-foreground">
          {copy.outcomeSectionTitle}
        </h3>
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          {copy.outcomeSectionSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {copy.outcomeRows.map((row) => {
          const rowCopyId = `outcome-${row.id}`;
          const isActive = copyState.id === rowCopyId;
          return (
            <div
              key={row.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {row.slashCommand.startsWith('/') ? (
                    <code className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                      {row.slashCommand}
                    </code>
                  ) : (
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 font-sans text-xs font-semibold leading-relaxed text-primary">
                      {row.slashCommand}
                    </span>
                  )}
                  <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-sans text-xs font-medium tabular-nums text-muted-foreground">
                    {row.costBadge}
                  </span>
                </div>
                <p className="font-sans text-sm font-semibold leading-relaxed text-foreground">
                  {row.goal}
                </p>
                <code className="block overflow-x-auto rounded-md border border-border bg-muted p-2.5 font-mono text-xs text-foreground">
                  {row.prompt}
                </code>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid={`copy-outcome-${row.id}`}
                  onClick={() => onCopy(rowCopyId, row.prompt)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 font-sans text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {isActive && copyState.status === 'copied' ? (
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copy.copyPromptLabel}
                </button>
                <InlineCopyFeedback
                  active={isActive}
                  status={copyState.status}
                  copiedLabel={copy.copiedInlineLabel}
                  errorLabel={copy.copyErrorInlineLabel}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ZeroSpendAndRecipesSection({ copy }: { readonly copy: GuideOutcomeHubCopy }) {
  return (
    <div className="space-y-6">
      <div
        data-testid="guide-first-zero-spend-tryrun"
        className="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div className="space-y-1">
          <h3 className="font-sans text-lg font-semibold leading-relaxed text-foreground">
            {copy.tryRunTitle}
          </h3>
          <p className="font-sans text-sm leading-relaxed text-muted-foreground">
            {copy.tryRunSubtitle}
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {copy.tryRunSteps.map((item) => (
            <li
              key={item.step}
              className="rounded-lg border border-border bg-background p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 font-sans text-xs font-semibold tabular-nums text-primary">
                  {item.step}
                </span>
                <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-sans text-xs font-medium tabular-nums text-muted-foreground">
                  {item.costBadge}
                </span>
              </div>
              <h4 className="font-sans text-sm font-semibold leading-relaxed text-foreground">
                {item.title}
              </h4>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {item.detail}
              </p>
              <code className="block overflow-x-auto rounded-md border border-border bg-muted p-2 font-mono text-xs text-foreground">
                {item.command}
              </code>
            </li>
          ))}
        </ol>
      </div>

      <div
        data-testid="guide-practical-recipes"
        className="rounded-xl border border-border bg-card p-5 space-y-4"
      >
        <div className="space-y-1">
          <h3 className="font-sans text-lg font-semibold leading-relaxed text-foreground">
            {copy.recipesTitle}
          </h3>
          <p className="font-sans text-sm leading-relaxed text-muted-foreground">
            {copy.recipesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {copy.recipes.map((recipe) => (
            <div
              key={recipe.id}
              className="rounded-lg border border-border bg-background p-4 space-y-3"
            >
              <h4 className="font-sans text-sm font-semibold leading-relaxed text-foreground">
                {recipe.title}
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {recipe.stages.map((stage) => (
                  <span
                    key={stage}
                    className="rounded-md border border-border bg-muted px-2 py-1 font-sans text-xs leading-relaxed text-foreground"
                  >
                    {stage}
                  </span>
                ))}
                <span className="rounded-md border border-primary bg-primary/10 px-2.5 py-1 font-sans text-xs font-semibold leading-relaxed text-primary">
                  [{recipe.gateLabel}]
                </span>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {recipe.outcome}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5">
          <p className="font-sans text-xs leading-relaxed text-foreground">
            <strong className="font-semibold text-primary">
              {copy.goldenStopRuleLabel}:
            </strong>{' '}
            {copy.goldenStopRuleBody}
          </p>
        </div>
      </div>
    </div>
  );
}

function renderCommandAwareCell(text: string) {
  const parts = text.split(/([/$]zai-[a-z0-9*-]+)/g);
  return parts.map((part, idx) =>
    /^[/$]zai-[a-z0-9*-]+$/.test(part) ? (
      <code key={idx} className="font-mono text-xs font-semibold text-primary">
        {part}
      </code>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function IncludedAndRuntimeSection({ copy }: { readonly copy: GuideOutcomeHubCopy }) {
  return (
    <div
      data-testid="guide-included-and-runtime-matrix"
      className="rounded-xl border border-border bg-card p-5 space-y-5"
    >
      <div className="space-y-1">
        <h3 className="font-sans text-lg font-semibold leading-relaxed text-foreground">
          {copy.includedTitle}
        </h3>
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          {copy.includedSubtitle}
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                {copy.includedColUser}
              </th>
              <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                {copy.includedColSystem}
              </th>
            </tr>
          </thead>
          <tbody>
            {copy.includedRows.map((row) => (
              <tr key={row.userAction} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3 font-sans text-xs font-medium leading-relaxed text-foreground">
                  {row.userAction}
                </td>
                <td className="px-4 py-3 font-sans text-xs leading-relaxed text-muted-foreground">
                  {row.systemAutomated}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <h4 className="flex items-center gap-2 font-sans text-sm font-semibold leading-relaxed text-foreground">
          <Terminal className="h-4 w-4 text-primary" aria-hidden="true" />
          {copy.runtimeTitle}
        </h4>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                  {copy.runtimeColSurface}
                </th>
                <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                  {copy.runtimeColSetup}
                </th>
                <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                  {copy.runtimeColInvoke}
                </th>
                <th className="px-4 py-2.5 font-sans text-xs font-semibold leading-relaxed text-foreground">
                  {copy.runtimeColHud}
                </th>
              </tr>
            </thead>
            <tbody>
              {copy.runtimeRows.map((row) => (
                <tr key={row.surface} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3 font-sans text-xs font-semibold leading-relaxed text-foreground">
                    {row.surface}
                  </td>
                  <td className="px-4 py-3 font-sans text-xs leading-relaxed text-muted-foreground">
                    {row.setup}
                  </td>
                  <td className="px-4 py-3 font-sans text-xs leading-relaxed text-foreground">
                    {renderCommandAwareCell(row.invocation)}
                  </td>
                  <td className="px-4 py-3 font-sans text-xs leading-relaxed text-muted-foreground">
                    {row.warRoomHud}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export interface GuideOutcomeFirstHubProps {
  readonly locale: GuideOutcomeLocale;
}

export function GuideOutcomeFirstHub({ locale }: GuideOutcomeFirstHubProps) {
  const copy = getGuideOutcomeHubCopy(locale);
  const [selectedPersona, setSelectedPersona] = useState<GuidePersonaId>('web_nocode');
  const [copyState, setCopyState] = useState<CopyState>({ id: '', status: 'idle' });
  const copySeqRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleCopy = useCallback(async (id: string, text: string) => {
    const seq = ++copySeqRef.current;
    setCopyState({ id, status: 'copying' });
    const ok = await copyTextWithFallback(text);
    if (copySeqRef.current !== seq) return;
    setCopyState({ id, status: ok ? 'copied' : 'error' });
  }, []);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const count = copy.personas.length;
      let nextIndex = currentIndex;
      if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % count;
      else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + count) % count;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = count - 1;
      else return;

      event.preventDefault();
      const target = copy.personas[nextIndex];
      if (!target) return;
      setSelectedPersona(target.id);
      tabRefs.current[nextIndex]?.focus();
    },
    [copy.personas],
  );

  const activePersona =
    copy.personas.find((item) => item.id === selectedPersona) ?? copy.personas[0];
  const aiMarkdownCopyId = 'guide-ai-markdown';
  const aiMarkdownActive = copyState.id === aiMarkdownCopyId;

  return (
    <section
      data-testid="guide-outcome-first-hub"
      aria-label={copy.title}
      className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6"
    >
      {/* Block 1: Top Header + 1-Click Copy Markdown for AI */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="max-w-3xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-sans text-xs font-semibold leading-relaxed tracking-wide text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.eyebrow}
            </span>
            <h2 className="font-sans text-2xl font-bold leading-relaxed text-foreground sm:text-3xl">
              {copy.title}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-muted-foreground sm:text-base">
              {copy.subtitle}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
            <button
              type="button"
              data-testid="guide-copy-markdown-for-ai"
              onClick={() => handleCopy(aiMarkdownCopyId, buildGuideAiMarkdown(locale))}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-sans text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {aiMarkdownActive && copyState.status === 'copied' ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {aiMarkdownActive && copyState.status === 'copying'
                ? copy.copyAiMarkdownBusy
                : copy.copyAiMarkdownLabel}
            </button>
            <InlineCopyFeedback
              active={aiMarkdownActive}
              status={copyState.status}
              copiedLabel={copy.copyAiMarkdownDone}
              errorLabel={copy.copyAiMarkdownError}
            />
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
              <span>/context.md</span>
              <span>/llms.txt</span>
              <Link
                href="/pricing"
                className="inline-flex min-h-11 items-center px-2 font-sans font-medium leading-relaxed text-primary hover:underline"
              >
                {locale === 'vi' ? 'Xem bảng giá' : 'View Pricing'}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Block 2: 3-Persona Role Switcher + Human-Controlled Safety Boundary */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="space-y-1">
          <h3 className="font-sans text-lg font-semibold leading-relaxed text-foreground">
            {copy.personaSectionTitle}
          </h3>
          <p className="font-sans text-sm leading-relaxed text-muted-foreground">
            {copy.personaSectionSubtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={copy.personaTablistLabel}
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {copy.personas.map((persona, index) => {
            const isSelected = persona.id === activePersona.id;
            return (
              <button
                key={persona.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`persona-tab-${persona.id}`}
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={`persona-panel-${persona.id}`}
                onClick={() => setSelectedPersona(persona.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={
                  isSelected
                    ? 'min-h-11 rounded-xl border border-primary bg-primary px-4 py-2.5 text-left font-sans text-sm font-semibold leading-relaxed text-primary-foreground transition-colors'
                    : 'min-h-11 rounded-xl border border-border bg-background px-4 py-2.5 text-left font-sans text-sm font-medium leading-relaxed text-foreground transition-colors hover:border-primary'
                }
              >
                {persona.tabLabel}
              </button>
            );
          })}
        </div>

        <PersonaTabPanel
          persona={activePersona}
          copy={copy}
          copyState={copyState}
          onCopy={handleCopy}
        />

        <div
          data-testid="guide-human-safety-boundary"
          className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h4 className="font-sans text-sm font-semibold leading-relaxed text-foreground">
              {copy.safetyTitle}
            </h4>
          </div>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {copy.safetyBody}
          </p>
          <p className="font-sans text-xs font-medium leading-relaxed text-foreground">
            {copy.safetyShortcutNote}
          </p>
        </div>
      </div>

      {/* Block 3: 6-Goal Outcome-to-Natural-Prompt Router */}
      <OutcomeRouterSection copy={copy} copyState={copyState} onCopy={handleCopy} />

      {/* Blocks 4 & 5: $0.00 First Try-Run + 4 Practical Chains */}
      <ZeroSpendAndRecipesSection copy={copy} />

      {/* Block 6: What You Invoke vs System Automated + AI Surface Compatibility */}
      <IncludedAndRuntimeSection copy={copy} />
    </section>
  );
}
