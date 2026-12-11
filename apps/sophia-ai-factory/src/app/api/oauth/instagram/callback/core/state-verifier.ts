import { consumeOauthState } from '@/seed/auth/oauth-state-store';
import type { StateData } from './types';

type StateD1 = Parameters<typeof consumeOauthState>[1];

export async function verifyState(state: string, db: StateD1): Promise<StateData | null> {
  const payload = await consumeOauthState(state, db, 'instagram');
  if (!payload || typeof payload.userId !== 'string' || payload.userId.length === 0) {
    return null;
  }
  return { userId: payload.userId };
}
