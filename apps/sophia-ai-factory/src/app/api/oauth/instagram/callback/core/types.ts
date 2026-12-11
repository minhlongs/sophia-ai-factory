export const SERVICE_NAME = 'instagram-oauth';

export interface StateData {
  userId: string;
}

export interface ShortLivedTokenResponse {
  access_token?: string;
  error?: { message: string };
}

export interface LongLivedTokenResponse {
  access_token?: string;
  expires_in?: number;
}

export interface FacebookPageWithInstagram {
  id: string;
  name?: string;
  instagram_business_account?: {
    id: string;
    username?: string;
  };
}

export interface FacebookAccountsResponse {
  data?: FacebookPageWithInstagram[];
}

export interface InstagramMeResponse {
  id: string;
  name: string;
}
