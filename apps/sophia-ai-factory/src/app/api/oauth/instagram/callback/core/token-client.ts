import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import type { ByokInstagramOAuthCredentials } from '@/land/instagram/oauth/byok-oauth-resolver';
import {
  SERVICE_NAME,
  type ShortLivedTokenResponse,
  type LongLivedTokenResponse,
  type FacebookAccountsResponse,
  type InstagramMeResponse,
} from './types';

export async function exchangeShortLivedToken(
  code: string,
  redirectUri: string,
  byokCredentials?: ByokInstagramOAuthCredentials | null,
): Promise<string> {
  if (!shouldAllowRequest(SERVICE_NAME)) {
    throw new Error(`[${SERVICE_NAME}] Circuit breaker open`);
  }
  const appId = byokCredentials?.appId || process.env.INSTAGRAM_APP_ID || '';
  const appSecret = byokCredentials?.appSecret || process.env.INSTAGRAM_APP_SECRET || '';
  let tokenData: ShortLivedTokenResponse;
  try {
    const tokenRes = await fetch('https://graph.facebook.com/v19.0/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
    if (!tokenRes.ok) {
      const kind = classifyHttpStatus(tokenRes.status);
      recordFailure(SERVICE_NAME, kind);
      logger.error('[Instagram Callback] Short-lived token exchange failed', new Error(`HTTP ${tokenRes.status}`));
      throw new Error('Token exchange failed');
    }
    tokenData = (await tokenRes.json()) as ShortLivedTokenResponse;
    recordSuccess(SERVICE_NAME);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Circuit breaker open')) throw error;
    const kind = classifyError(error);
    recordFailure(SERVICE_NAME, kind);
    throw error;
  }

  if (!tokenData.access_token) {
    throw new Error('No access token returned');
  }
  return tokenData.access_token;
}

export async function exchangeLongLivedToken(
  shortLivedToken: string,
  byokCredentials?: ByokInstagramOAuthCredentials | null,
): Promise<{ accessToken: string; expiresIn?: number }> {
  if (!shouldAllowRequest(SERVICE_NAME)) {
    throw new Error(`[${SERVICE_NAME}] Circuit breaker open`);
  }
  const appId = byokCredentials?.appId || process.env.INSTAGRAM_APP_ID || '';
  const appSecret = byokCredentials?.appSecret || process.env.INSTAGRAM_APP_SECRET || '';
  let longLivedData: LongLivedTokenResponse;
  try {
    const longLivedParams = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortLivedToken,
    });
    const longLivedRes = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?${longLivedParams.toString()}`,
    );
    if (!longLivedRes.ok) {
      const kind = classifyHttpStatus(longLivedRes.status);
      recordFailure(SERVICE_NAME, kind);
      logger.error('[Instagram Callback] Long-lived token exchange failed', new Error(`HTTP ${longLivedRes.status}`));
      throw new Error('Long-lived token exchange failed');
    }
    longLivedData = (await longLivedRes.json()) as LongLivedTokenResponse;
    recordSuccess(SERVICE_NAME);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Circuit breaker open')) throw error;
    const kind = classifyError(error);
    recordFailure(SERVICE_NAME, kind);
    throw error;
  }

  if (!longLivedData.access_token) {
    throw new Error('No long-lived token returned');
  }
  return { accessToken: longLivedData.access_token, expiresIn: longLivedData.expires_in };
}

export async function fetchInstagramProfile(accessToken: string): Promise<InstagramMeResponse> {
  if (!shouldAllowRequest(SERVICE_NAME)) {
    throw new Error(`[${SERVICE_NAME}] Circuit breaker open`);
  }
  let accountsData: FacebookAccountsResponse;
  try {
    const accountsRes = await fetch(
      `https://graph.facebook.com/v19.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(accessToken)}`,
    );
    if (!accountsRes.ok) {
      const kind = classifyHttpStatus(accountsRes.status);
      recordFailure(SERVICE_NAME, kind);
      throw new Error('Failed to fetch Instagram account info');
    }
    accountsData = (await accountsRes.json()) as FacebookAccountsResponse;
    recordSuccess(SERVICE_NAME);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Circuit breaker open')) throw error;
    const kind = classifyError(error);
    recordFailure(SERVICE_NAME, kind);
    throw error;
  }

  const pageWithIg = accountsData.data?.find((page) => Boolean(page.instagram_business_account?.id));
  const igAccount = pageWithIg?.instagram_business_account;
  if (!igAccount?.id) {
    throw new Error('No Instagram Business Account linked to your Facebook Pages');
  }

  return {
    id: igAccount.id,
    name: igAccount.username ?? pageWithIg?.name ?? igAccount.id,
  };
}
