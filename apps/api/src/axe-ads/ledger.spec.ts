import { COLLECTIONS } from '../firestore/collections';
import { eventDocumentId, recordAdEvent } from './ledger';
import type { AdEventRecord, CreatorBalance, LedgerDatabase } from './ledger';

class MemoryLedger implements LedgerDatabase {
  readonly docs = new Map<string, Record<string, unknown>>();

  collection(name: string) {
    return {
      doc: (id: string) => ({ path: `${name}/${id}` }),
    };
  }

  async runTransaction<T>(
    fn: (transaction: {
      get(ref: { path: string }): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
      set(ref: { path: string }, data: Record<string, unknown>): void;
    }) => Promise<T>,
  ): Promise<T> {
    return fn({
      get: async (ref) => {
        const data = this.docs.get(ref.path);
        return { exists: data !== undefined, data: () => data };
      },
      set: (ref, data) => {
        this.docs.set(ref.path, data);
      },
    });
  }

  balance(creatorId: string): CreatorBalance | null {
    const data = this.docs.get(`${COLLECTIONS.axeCreatorBalances}/${creatorId}`);
    if (!data) return null;
    return data as unknown as CreatorBalance;
  }
}

function event(overrides: Partial<AdEventRecord> = {}): AdEventRecord {
  return {
    id: 'evt_1',
    type: 'ad.impression',
    createdAt: '2026-12-17T10:00:00.000Z',
    appId: 'app_demo_influencers',
    placementId: 'plc_feed',
    placement: 'feed',
    creatorId: 'creator_123',
    impressionId: 'imp_1',
    campaignId: 'camp_1',
    creativeId: 'cr_1',
    currency: 'USD',
    billedMicros: '4000',
    publisherShareMicros: '2800',
    platformShareMicros: '1200',
    ...overrides,
  };
}

describe('axe ads ledger', () => {
  it('dedupes on impression id and type and adds only the publisher share', async () => {
    const db = new MemoryLedger();
    const first = await recordAdEvent(db, event(), '2026-12-17T10:00:01.000Z');
    const duplicate = await recordAdEvent(db, event({ id: 'evt_again' }), '2026-12-17T10:00:02.000Z');
    const click = await recordAdEvent(
      db,
      event({
        id: 'evt_click',
        type: 'ad.click',
        billedMicros: '250000',
        publisherShareMicros: '175000',
        platformShareMicros: '75000',
      }),
      '2026-12-17T10:00:03.000Z',
    );

    expect(first).toBe('stored');
    expect(duplicate).toBe('duplicate');
    expect(click).toBe('stored');
    expect(db.balance('creator_123')).toMatchObject({
      impressions: 1,
      clicks: 1,
      earningsMicros: '177800',
      currency: 'USD',
    });
    expect(db.docs.get(`${COLLECTIONS.axeAdEvents}/${eventDocumentId('imp_1', 'ad.impression')}`)).toBeTruthy();
    expect(db.docs.get(`${COLLECTIONS.axeAdEvents}/${eventDocumentId('imp_1', 'ad.click')}`)).toBeTruthy();
  });

  it('stores an event with no creator without a balance', async () => {
    const db = new MemoryLedger();
    const status = await recordAdEvent(db, event({ creatorId: null }), '2026-12-17T10:00:01.000Z');
    expect(status).toBe('stored');
    expect(db.balance('creator_123')).toBeNull();
    expect([...db.docs.keys()].some((key) => key.startsWith(COLLECTIONS.axeCreatorBalances))).toBe(false);
  });

  it('keeps slashes out of the event document id', () => {
    expect(eventDocumentId('imp/1', 'ad.impression')).toBe('imp_1__ad.impression');
  });
});
