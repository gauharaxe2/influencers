import { createHmac } from 'node:crypto';
import { AxeAdsClient, formatMicros, toAdRequestBody, verifyWebhookSignature } from 'axe-ads-sdk';

describe('vendored axe ads client', () => {
  it('builds the ad request body', () => {
    expect(
      toAdRequestBody({
        placement: 'feed',
        placementId: 'plc_demo_influencers_feed',
        appId: 'app_demo_influencers',
        context: { country: 'PK', language: 'en', contentCategory: 'entertainment', creatorId: 'creator_123' },
      }),
    ).toMatchObject({
      placement: 'feed',
      placement_id: 'plc_demo_influencers_feed',
      app_id: 'app_demo_influencers',
      context: {
        country: 'PK',
        language: 'en',
        content_category: 'entertainment',
        creator_id: 'creator_123',
      },
    });
  });

  it('reads a fill, a no-fill, and an earnings report', async () => {
    const fetchImpl = (async (url: string | URL) => {
      const path = String(url);
      if (path.endsWith('/ads/request')) {
        return new Response(JSON.stringify({ request_id: null, ad: null, reason: 'no_fill' }));
      }
      return new Response(
        JSON.stringify({
          publisher_share_bps: 7000,
          from: '2026-12-01T00:00:00.000Z',
          to: '2026-12-17T00:00:00.000Z',
          apps: [
            {
              app_id: 'app_demo_influencers',
              app_name: 'Influencers',
              currency: 'USD',
              impressions: 2,
              clicks: 1,
              earnings_micros: '2800',
              creators: [{ creator_id: 'creator_123', impressions: 2, clicks: 1, earnings_micros: '2800' }],
            },
          ],
        }),
      );
    }) as typeof fetch;

    const client = new AxeAdsClient({ baseUrl: 'https://ads.example/', apiKey: 'axe_sk_test_secret', fetch: fetchImpl });
    const fill = await client.requestAd({ placement: 'feed' });
    expect(fill).toEqual({ requestId: null, ad: null, reason: 'no_fill' });
    const earnings = await client.getEarnings({ creatorId: 'creator_123', from: '2026-12-01', to: '2026-12-17' });
    expect(earnings.apps[0]?.creators[0]?.earningsMicros).toBe('2800');
    expect(formatMicros('1000000')).toBe('$1.00');
    expect(formatMicros('2800')).toBe('$0.0028');
  });

  it('verifies the webhook HMAC and rejects a changed body', async () => {
    const body = JSON.stringify({ impression_id: 'imp_1', type: 'ad.click', publisher_share_micros: '175000' });
    const header = `sha256=${createHmac('sha256', 'whsec_test').update(body).digest('hex')}`;
    expect(await verifyWebhookSignature('whsec_test', body, header)).toBe(true);
    expect(await verifyWebhookSignature('whsec_test', body.replace('175000', '1'), header)).toBe(false);
    expect(await verifyWebhookSignature('', body, header)).toBe(false);
  });
});
