import { describe, expect, it } from 'vitest';
import { GROWTH_INNGEST_FUNCTIONS } from '../growth-functions';
import { autonomousCampaignScalingFlow } from '@/forest/inngest/functions/autonomous-campaign-scaling-flow';
import { socialAnalyticsCollectorJob } from '@/forest/inngest/functions/social-analytics-collector';

describe('GROWTH_INNGEST_FUNCTIONS registry', () => {
  it('registers autonomousCampaignScalingFlow for production Inngest serve()', () => {
    expect(GROWTH_INNGEST_FUNCTIONS).toContain(autonomousCampaignScalingFlow);
  });

  it('registers socialAnalyticsCollectorJob for production Inngest serve()', () => {
    expect(GROWTH_INNGEST_FUNCTIONS).toContain(socialAnalyticsCollectorJob);
  });
});
