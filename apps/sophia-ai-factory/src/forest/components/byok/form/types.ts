import { Globe, Bot, Volume2, Video, Layers, Search, Mail } from 'lucide-react';
import type { ProVideoByokProvider } from '@/tree/byok/pro-video-provider-catalog';

export type UserSettableProvider = 'openrouter' | 'anthropic' | 'elevenlabs' | 'd-id' | 'muapi' | 'apollo' | 'hunter';
export type Provider = UserSettableProvider;

export interface ProviderInfo {
  value: Provider;
  label: string;
  hint: string;
  testable?: boolean;
}

export const NON_TESTABLE_PROVIDERS: ReadonlySet<Provider> = new Set<Provider>(['hunter']);

export function isProviderTestable(provider: Provider): boolean {
  return !NON_TESTABLE_PROVIDERS.has(provider);
}

export const PROVIDERS: ProviderInfo[] = [
  { value: 'openrouter', label: 'OpenRouter', hint: 'sk-or-v1-...', testable: true },
  { value: 'anthropic', label: 'Anthropic', hint: 'sk-ant-...', testable: true },
  { value: 'elevenlabs', label: 'ElevenLabs', hint: '20+ char token', testable: true },
  { value: 'd-id', label: 'D-ID', hint: 'Basic ...', testable: true },
  { value: 'muapi', label: 'MuAPI', hint: '20+ char token', testable: true },
  { value: 'apollo', label: 'Apollo.io', hint: 'lead finder key', testable: true },
  { value: 'hunter', label: 'Hunter.io', hint: 'email finder key', testable: false },
];

export const PROVIDER_ICONS: Record<Provider, React.ComponentType<{ className?: string }>> = {
  openrouter: Globe,
  anthropic: Bot,
  elevenlabs: Volume2,
  'd-id': Video,
  muapi: Layers,
  apollo: Search,
  hunter: Mail,
};

export interface TestResult {
  provider: Provider;
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

export interface ByokKeyFormProps {
  configured: readonly (Provider | ProVideoByokProvider)[];
  locale?: 'vi' | 'en';
}

export function stripNamespace(fullKey: string): string {
  return fullKey.startsWith('byok.') ? fullKey.slice(5) : fullKey;
}
