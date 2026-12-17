import { createHmac } from 'node:crypto';
import { formatMicros, isCreatorId } from 'axe-ads-sdk';
import type { User } from '../domain/types';
import { loadConfig } from '../config/configuration';
import { acceptAxeWebhook, creatorAdSurfaces, creatorEarnings } from './axe-ads.logic';
import type { AdEventRecord, AxeAdsLedger, CreatorBalance } from './ledger';

function sign(secret: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

function creator(overrides: Partial<User> = {}): User {
  return {
    id: 'creator_123',
    email: 'creator@example.com',
    passwordHash: 'hash',
    displayName: 'Creator',
    role: 'CREATOR',
    countryCode: 'PK',
    status: 'ACTIVE',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

class MemoryLedger implements AxeAdsLedger {
  events: AdEventRecord[] = [];
  balances = new Map<string, CreatorBalance>();

  async record(event: AdEventRecord): Promise<'stored' | 'duplicate'> {
    const key = `${event.impressionId}__${event.type}`;
    if (this.events.some((item) => `${item.impressionId}__${item.type}` === key)) {
      return 'duplicate';
    }
    this.events.push(event);
    if (event.creatorId) {
      const current = this.balances.get(event.creatorId);
      this.balances.set(event.creatorId, {
        creatorId: event.creatorId,
        impressions: (current?.impressions ?? 0) + (event.type === 'ad.impression' ? 1 : 0),
        clicks: (current?.clicks ?? 0) + (event.type === 'ad.click' ? 1 : 0),
        earningsMicros: (BigInt(current?.earningsMicros ?? '0') + BigInt(event.publisherShareMicros)).toString(),
        currency: event.currency,
        updatedAt: '2026-12-17T10:00:00.000Z',
      });
    }
    return 'stored';
  }

  async readBalance(creatorId: string): Promise<CreatorBalance | null> {
    return this.balances.get(creatorId) ?? null;
  }
}

function service(options: {
  env?: NodeJS.ProcessEnv;
  adsEnabled?: boolean | null;
  fetchImpl?: typeof fetch;
  ledger?: MemoryLedger;
}) {
  const ledger = options.ledger ?? new MemoryLedger();
  const settings = loadConfig({
    FIREBASE_PROJECT_ID: 'frame-influencers',
    AXE_ADS_API_BASE: 'https://ads.example',
    AXE_ADS_APP_ID: 'app_demo_influencers',
    AXE_ADS_SECRET_KEY: 'axe_sk_test_secret',
    AXE_ADS_WEBHOOK_SECRET: 'whsec_test',
    ...options.env,
  }).axeAds;
  const policy = options.adsEnabled === null ? null : { adsEnabled: options.adsEnabled ?? true };
  const ads = {
    acceptWebhook: (input: { rawBody: string | null; signature: string | null; eventName: string | null }) =>
      acceptAxeWebhook(settings, ledger, input),
    adSurfaces: (user: User) => creatorAdSurfaces(user, policy),
    earningsFor: (user: User, now?: Date) =>
      creatorEarnings({
        settings,
        ledger,
        fetchImpl: options.fetchImpl ?? fetch,
        user,
        now,
      }),
  };
  return { ads, ledger };
}

function webhookBody(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    id: 'evt_1',
    type: 'ad.impression',
    created_at: '2026-12-17T10:00:00.000Z',
    app_id: 'app_demo_influencers',
    placement_id: 'plc_demo_influencers_feed',
    placement: 'feed',
    creator_id: 'creator_123',
    impression_id: 'imp_1',
    campaign_id: 'camp_1',
    creative_id: 'cr_1',
    currency: 'USD',
    billed_micros: '4000',
    publisher_share_micros: '2800',
    platform_share_micros: '1200',
    ...overrides,
  });
}

describe('AxeAdsService', () => {
  it('rejects a webhook whose signature does not match the raw body', async () => {
    const { ads, ledger } = service({});
    const body = webhookBody();
    const result = await ads.acceptWebhook({
      rawBody: `${body} `,
      signature: sign('whsec_test', body),
      eventName: 'ad.impression',
    });
    expect(result).toEqual({ ok: false, statusCode: 401, message: 'Invalid signature' });
    expect(ledger.events).toHaveLength(0);
  });

  it('stores a signed event once and credits the publisher share', async () => {
    const { ads, ledger } = service({});
    const body = webhookBody();
    const input = { rawBody: body, signature: sign('whsec_test', body), eventName: 'ad.impression' };
    const first = await ads.acceptWebhook(input);
    const second = await ads.acceptWebhook(input);
    expect(first).toEqual({ ok: true, status: 'stored' });
    expect(second).toEqual({ ok: true, status: 'duplicate' });
    expect(ledger.balances.get('creator_123')?.earningsMicros).toBe('2800');
    expect(formatMicros('2800', 'USD')).toBe('$0.0028');
  });

  it('does not credit a second 70 percent on top of the publisher share', async () => {
    const { ads, ledger } = service({});
    const body = webhookBody({ publisher_share_micros: '2800', billed_micros: '4000' });
    await ads.acceptWebhook({
      rawBody: body,
      signature: sign('whsec_test', body),
      eventName: 'ad.impression',
    });
    expect(ledger.balances.get('creator_123')?.earningsMicros).toBe('2800');
    expect(ledger.balances.get('creator_123')?.earningsMicros).not.toBe('1960');
  });

  it('stores an event with a null creator without a balance', async () => {
    const { ads, ledger } = service({});
    const body = webhookBody({ creator_id: null, impression_id: 'imp_none' });
    const result = await ads.acceptWebhook({
      rawBody: body,
      signature: sign('whsec_test', body),
      eventName: 'ad.impression',
    });
    expect(result).toEqual({ ok: true, status: 'stored' });
    expect(ledger.balances.size).toBe(0);
    expect(ledger.events[0]?.creatorId).toBeNull();
  });

  it('rejects another app and an invalid creator id', async () => {
    const { ads, ledger } = service({});
    const otherApp = webhookBody({ app_id: 'app_other' });
    const badCreator = webhookBody({ creator_id: 'has space', impression_id: 'imp_2' });
    expect(
      await ads.acceptWebhook({
        rawBody: otherApp,
        signature: sign('whsec_test', otherApp),
        eventName: 'ad.impression',
      }),
    ).toMatchObject({ ok: false, statusCode: 400 });
    expect(
      await ads.acceptWebhook({
        rawBody: badCreator,
        signature: sign('whsec_test', badCreator),
        eventName: 'ad.impression',
      }),
    ).toMatchObject({ ok: false, statusCode: 400 });
    expect(ledger.events).toHaveLength(0);
  });

  it('stays disabled when the webhook secret is missing', async () => {
    const { ads } = service({ env: { AXE_ADS_WEBHOOK_SECRET: '' } });
    const body = webhookBody();
    const result = await ads.acceptWebhook({
      rawBody: body,
      signature: sign('whsec_test', body),
      eventName: 'ad.impression',
    });
    expect(result).toMatchObject({ ok: false, statusCode: 503 });
  });

  it('hides ad surfaces when the country policy disables ads', async () => {
    const { ads } = service({ adsEnabled: false });
    expect(ads.adSurfaces(creator())).toMatchObject({ enabled: false, creatorId: null });
  });

  it('allows ad surfaces when env is the only switch and no policy exists', async () => {
    const { ads } = service({ adsEnabled: null });
    expect(ads.adSurfaces(creator())).toEqual({
      enabled: true,
      creatorId: 'creator_123',
      country: 'PK',
      language: 'en',
    });
    expect(isCreatorId('creator_123')).toBe(true);
    expect(isCreatorId('bad id')).toBe(false);
  });

  it('loads creator earnings from the secret-key endpoint', async () => {
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      expect(String(url)).toContain('/api/v1/earnings');
      expect(String(url)).toContain('creator_id=creator_123');
      expect(String(url)).toContain('from=2026-12-01');
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer axe_sk_test_secret');
      return new Response(
        JSON.stringify({
          publisher_share_bps: 7000,
          from: '2026-11-30T19:00:00.000Z',
          to: '2026-12-17T18:59:59.000Z',
          apps: [
            {
              app_id: 'app_demo_influencers',
              app_name: 'Influencers',
              currency: 'USD',
              impressions: 10,
              clicks: 2,
              earnings_micros: '28000',
              creators: [{ creator_id: 'creator_123', impressions: 10, clicks: 2, earnings_micros: '28000' }],
            },
          ],
        }),
      );
    }) as typeof fetch;

    const { ads } = service({ fetchImpl });
    const earnings = await ads.earningsFor(creator(), new Date('2026-12-17T12:00:00.000Z'));
    expect(earnings).toMatchObject({
      enabled: true,
      live: true,
      source: 'axe',
      impressions: 10,
      clicks: 2,
      earningsMicros: '28000',
      publisherShareBps: 7000,
      currency: 'USD',
    });
    expect(formatMicros(earnings.earningsMicros, 'USD')).toBe('$0.028');
  });

  it('falls back to the ledger when live earnings fail and reports disabled without a secret', async () => {
    const ledger = new MemoryLedger();
    await ledger.record({
      id: 'evt_1',
      type: 'ad.impression',
      createdAt: '2026-12-17T10:00:00.000Z',
      appId: 'app_demo_influencers',
      placementId: null,
      placement: 'feed',
      creatorId: 'creator_123',
      impressionId: 'imp_1',
      campaignId: null,
      creativeId: null,
      currency: 'USD',
      billedMicros: '4000',
      publisherShareMicros: '2800',
      platformShareMicros: '1200',
    });
    const fetchImpl = (async () => new Response(JSON.stringify({ error: 'invalid_api_key' }), { status: 401 })) as typeof fetch;
    const failing = service({ fetchImpl, ledger });
    const fallback = await failing.ads.earningsFor(creator(), new Date('2026-12-17T12:00:00.000Z'));
    expect(fallback).toMatchObject({
      enabled: true,
      live: false,
      source: 'ledger',
      earningsMicros: '2800',
      impressions: 1,
    });

    const disabled = service({ env: { AXE_ADS_SECRET_KEY: '' }, fetchImpl });
    const hidden = await disabled.ads.earningsFor(creator());
    expect(hidden.enabled).toBe(false);
    expect(hidden.source).toBe('none');
  });
});
