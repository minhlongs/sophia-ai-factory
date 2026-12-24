import { getDefaultPublicOrigin } from '@/seed/domain';

export const SITE_URL = getDefaultPublicOrigin({ ...process.env, NODE_ENV: 'production' });
