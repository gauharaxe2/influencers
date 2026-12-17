import type { EarningsReport } from 'axe-ads-sdk';
import { selectCreatorEarnings } from './earnings';

const report: EarningsReport = {
  publisherShareBps: 7000,
  from: '2026-12-01T00:00:00.000Z',
  to: '2026-12-17T00:00:00.000Z',
  apps: [
    {
      appId: 'app_demo_influencers',
      appName: 'Influencers',
      currency: 'USD',
      impressions: 12,
      clicks: 3,
      earningsMicros: '30000',
      creators: [
        { creatorId: 'creator_123', impressions: 10, clicks: 2, earningsMicros: '28000' },
        { creatorId: 'creator_other', impressions: 2, clicks: 1, earningsMicros: '2000' },
      ],
    },
  ],
};

describe('selectCreatorEarnings', () => {
  it('returns that creator’s 70% share without applying another split', () => {
    expect(selectCreatorEarnings(report, 'creator_123', 'app_demo_influencers')).toEqual({
      impressions: 10,
      clicks: 2,
      earningsMicros: '28000',
      currency: 'USD',
      publisherShareBps: 7000,
    });
  });

  it('returns zeros when the creator has no row', () => {
    expect(selectCreatorEarnings(report, 'missing', 'app_demo_influencers').earningsMicros).toBe('0');
  });
});
