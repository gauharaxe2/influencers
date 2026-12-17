import { addMicros } from 'axe-ads-sdk';
import { COLLECTIONS } from '../firestore/collections';

export interface AdEventRecord {
  id: string;
  type: 'ad.impression' | 'ad.click';
  createdAt: string;
  appId: string;
  placementId: string | null;
  placement: string | null;
  creatorId: string | null;
  impressionId: string;
  campaignId: string | null;
  creativeId: string | null;
  currency: 'USD' | 'PKR';
  billedMicros: string;
  publisherShareMicros: string;
  platformShareMicros: string;
}

export interface CreatorBalance {
  creatorId: string;
  impressions: number;
  clicks: number;
  earningsMicros: string;
  currency: 'USD' | 'PKR';
  updatedAt: string;
}

export interface AxeAdsLedger {
  record(event: AdEventRecord, nowIso?: string): Promise<'stored' | 'duplicate'>;
  readBalance(creatorId: string): Promise<CreatorBalance | null>;
}

interface DocRef {
  path: string;
}

interface LedgerSnapshot {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface LedgerDatabase {
  collection(name: string): { doc(id: string): DocRef };
  runTransaction<T>(
    fn: (transaction: {
      get(ref: DocRef): Promise<LedgerSnapshot>;
      set(ref: DocRef, data: Record<string, unknown>): void;
    }) => Promise<T>,
  ): Promise<T>;
  get?(ref: DocRef): Promise<LedgerSnapshot>;
}

export const AXE_ADS_LEDGER = Symbol('AXE_ADS_LEDGER');

export function eventDocumentId(impressionId: string, type: string): string {
  const safe = `${impressionId}__${type}`.replace(/\//g, '_');
  if (safe === '.' || safe === '..' || safe.length === 0) {
    return 'event_unknown';
  }
  return safe;
}

export async function recordAdEvent(
  db: LedgerDatabase,
  event: AdEventRecord,
  nowIso: string,
): Promise<'stored' | 'duplicate'> {
  const eventRef = db.collection(COLLECTIONS.axeAdEvents).doc(eventDocumentId(event.impressionId, event.type));
  const balanceRef = event.creatorId
    ? db.collection(COLLECTIONS.axeCreatorBalances).doc(event.creatorId)
    : null;

  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(eventRef);
    const balanceSnap = balanceRef ? await transaction.get(balanceRef) : null;
    if (existing.exists) {
      return 'duplicate';
    }

    transaction.set(eventRef, {
      id: event.id,
      type: event.type,
      createdAt: event.createdAt,
      appId: event.appId,
      placementId: event.placementId,
      placement: event.placement,
      creatorId: event.creatorId,
      impressionId: event.impressionId,
      campaignId: event.campaignId,
      creativeId: event.creativeId,
      currency: event.currency,
      billedMicros: event.billedMicros,
      publisherShareMicros: event.publisherShareMicros,
      platformShareMicros: event.platformShareMicros,
      receivedAt: nowIso,
    });

    if (balanceRef && balanceSnap && event.creatorId) {
      const current = balanceSnap.exists ? balanceSnap.data() : undefined;
      const previousMicros =
        typeof current?.earningsMicros === 'string' && /^-?\d+$/.test(current.earningsMicros)
          ? current.earningsMicros
          : '0';
      transaction.set(balanceRef, {
        creatorId: event.creatorId,
        impressions: numberField(current?.impressions) + (event.type === 'ad.impression' ? 1 : 0),
        clicks: numberField(current?.clicks) + (event.type === 'ad.click' ? 1 : 0),
        earningsMicros: addMicros(previousMicros, event.publisherShareMicros),
        currency: event.currency,
        updatedAt: nowIso,
      });
    }

    return 'stored';
  });
}

export function numberField(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function balanceFromData(creatorId: string, data: Record<string, unknown> | undefined): CreatorBalance | null {
  if (!data) {
    return null;
  }
  return {
    creatorId,
    impressions: numberField(data.impressions),
    clicks: numberField(data.clicks),
    earningsMicros: typeof data.earningsMicros === 'string' ? data.earningsMicros : '0',
    currency: data.currency === 'PKR' ? 'PKR' : 'USD',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}
