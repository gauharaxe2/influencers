import type { CreatorAdSurfacesDto, CreatorEarningsDto } from '@creator-platform/contracts';
import { AxeAdsClient, AxeAdsError, isCreatorId, verifyWebhookSignature } from 'axe-ads-sdk';
import { z } from 'zod';
import type { User } from '../domain/types';
import type { AppConfig } from '../config/configuration';
import { earningsWindow } from './dates';
import { selectCreatorEarnings } from './earnings';
import type { AdEventRecord, AxeAdsLedger, CreatorBalance } from './ledger';

const microsSchema = z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).transform(String);

const webhookEventSchema = z.object({
  id: z.string().trim().min(1).max(200),
  type: z.enum(['ad.impression', 'ad.click']),
  created_at: z.string().trim().min(1).max(80),
  app_id: z.string().trim().min(1).max(128),
  placement_id: z.string().trim().min(1).max(128).nullable().optional(),
  placement: z.string().trim().min(1).max(32).nullable().optional(),
  creator_id: z.string().trim().min(1).max(128).nullable(),
  impression_id: z.string().trim().min(1).max(200),
  campaign_id: z.string().trim().min(1).max(128).nullable().optional(),
  creative_id: z.string().trim().min(1).max(128).nullable().optional(),
  currency: z.enum(['USD', 'PKR']),
  billed_micros: microsSchema,
  publisher_share_micros: microsSchema,
  platform_share_micros: microsSchema,
});

export type WebhookAcceptance =
  | { ok: true; status: 'stored' | 'duplicate' }
  | { ok: false; statusCode: 400 | 401 | 503; message: string };

const EMPTY_LEDGER = {
  impressions: 0,
  clicks: 0,
  earningsMicros: '0',
  currency: null,
} as const;

export type AxeAdsSettings = AppConfig['axeAds'];

export function creatorAdSurfaces(
  user: User,
  policy: { adsEnabled: boolean } | null,
): CreatorAdSurfacesDto {
  const country = user.countryCode;
  const disabled: CreatorAdSurfacesDto = {
    enabled: false,
    creatorId: null,
    country,
    language: 'en',
  };
  if (user.role !== 'CREATOR' || user.status !== 'ACTIVE' || !isCreatorId(user.id)) {
    return disabled;
  }
  if (policy && !policy.adsEnabled) {
    return disabled;
  }
  return {
    enabled: true,
    creatorId: user.id,
    country,
    language: 'en',
  };
}

export async function creatorEarnings(input: {
  settings: AxeAdsSettings;
  ledger: AxeAdsLedger;
  fetchImpl: typeof fetch;
  user: User;
  now?: Date;
  onError?: (message: string) => void;
}): Promise<CreatorEarningsDto> {
  const balance = await readBalance(input.ledger, input.user.id, input.onError);
  const ledger = toLedgerDto(balance);
  if (!input.settings.earningsEnabled || !input.settings.apiBase || !input.settings.secretKey) {
    return {
      enabled: false,
      currency: null,
      from: null,
      to: null,
      impressions: 0,
      clicks: 0,
      earningsMicros: '0',
      publisherShareBps: null,
      source: 'none',
      live: false,
      ledger,
    };
  }

  const now = input.now ?? new Date();
  const window = earningsWindow(now);
  try {
    const client = new AxeAdsClient({
      baseUrl: input.settings.apiBase,
      apiKey: input.settings.secretKey,
      fetch: input.fetchImpl,
    });
    const report = await client.getEarnings({
      appId: input.settings.appId ?? undefined,
      creatorId: input.user.id,
      from: window.from,
      to: window.to,
    });
    const totals = selectCreatorEarnings(report, input.user.id, input.settings.appId);
    return {
      enabled: true,
      currency: totals.currency,
      from: window.from,
      to: window.to,
      impressions: totals.impressions,
      clicks: totals.clicks,
      earningsMicros: totals.earningsMicros,
      publisherShareBps: totals.publisherShareBps,
      source: 'axe',
      live: true,
      ledger,
    };
  } catch (error) {
    const code = error instanceof AxeAdsError ? error.code : 'unavailable';
    input.onError?.(`Axe Ads earnings request failed (${code})`);
    return {
      enabled: true,
      currency: balance?.currency ?? 'USD',
      from: window.from,
      to: window.to,
      impressions: balance?.impressions ?? 0,
      clicks: balance?.clicks ?? 0,
      earningsMicros: balance?.earningsMicros ?? '0',
      publisherShareBps: null,
      source: balance ? 'ledger' : 'none',
      live: false,
      ledger,
    };
  }
}

export async function acceptAxeWebhook(
  settings: AxeAdsSettings,
  ledger: AxeAdsLedger,
  input: {
    rawBody: string | null;
    signature: string | null;
    eventName: string | null;
    now?: Date;
  },
): Promise<WebhookAcceptance> {
  if (!settings.webhookEnabled || !settings.webhookSecret || !settings.appId) {
    return { ok: false, statusCode: 503, message: 'Axe Ads webhooks are not configured' };
  }
  if (!input.rawBody) {
    return { ok: false, statusCode: 400, message: 'Webhook body is required' };
  }
  if (input.rawBody.length > 100_000) {
    return { ok: false, statusCode: 400, message: 'Webhook body is too large' };
  }

  const valid = await verifyWebhookSignature(settings.webhookSecret, input.rawBody, input.signature);
  if (!valid) {
    return { ok: false, statusCode: 401, message: 'Invalid signature' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.rawBody);
  } catch {
    return { ok: false, statusCode: 400, message: 'Invalid webhook body' };
  }

  const eventResult = webhookEventSchema.safeParse(parsed);
  if (!eventResult.success) {
    return { ok: false, statusCode: 400, message: 'Invalid webhook body' };
  }
  const event = eventResult.data;
  if (!input.eventName || input.eventName !== event.type) {
    return { ok: false, statusCode: 400, message: 'Webhook event does not match the body' };
  }
  if (event.app_id !== settings.appId) {
    return { ok: false, statusCode: 400, message: 'Webhook app does not match this publisher' };
  }
  if (event.creator_id !== null && !isCreatorId(event.creator_id)) {
    return { ok: false, statusCode: 400, message: 'Invalid creator id' };
  }

  const record: AdEventRecord = {
    id: event.id,
    type: event.type,
    createdAt: event.created_at,
    appId: event.app_id,
    placementId: event.placement_id ?? null,
    placement: event.placement ?? null,
    creatorId: event.creator_id,
    impressionId: event.impression_id,
    campaignId: event.campaign_id ?? null,
    creativeId: event.creative_id ?? null,
    currency: event.currency,
    billedMicros: event.billed_micros,
    publisherShareMicros: event.publisher_share_micros,
    platformShareMicros: event.platform_share_micros,
  };

  const status = await ledger.record(record, (input.now ?? new Date()).toISOString());
  return { ok: true, status };
}

async function readBalance(
  ledger: AxeAdsLedger,
  creatorId: string,
  onError?: (message: string) => void,
): Promise<CreatorBalance | null> {
  try {
    return await ledger.readBalance(creatorId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    onError?.(`Axe Ads ledger read failed (${message})`);
    return null;
  }
}

function toLedgerDto(balance: CreatorBalance | null): CreatorEarningsDto['ledger'] {
  if (!balance) {
    return { ...EMPTY_LEDGER };
  }
  return {
    impressions: balance.impressions,
    clicks: balance.clicks,
    earningsMicros: balance.earningsMicros,
    currency: balance.currency,
  };
}
