import { Injectable } from '@nestjs/common';
import type { DocumentReference } from 'firebase-admin/firestore';
import { FirestoreService } from '../firestore/firestore.service';
import { COLLECTIONS } from '../firestore/collections';
import { balanceFromData, recordAdEvent } from './ledger';
import type { AdEventRecord, AxeAdsLedger, CreatorBalance, LedgerDatabase } from './ledger';

@Injectable()
export class FirestoreAxeAdsLedger implements AxeAdsLedger {
  constructor(private readonly firestoreService: FirestoreService) {}

  record(event: AdEventRecord, nowIso = new Date().toISOString()): Promise<'stored' | 'duplicate'> {
    const database = this.firestoreService.firestore;
    const db: LedgerDatabase = {
      collection: (name) => ({
        doc: (id) => database.collection(name).doc(id),
      }),
      runTransaction: (fn) =>
        this.firestoreService.runTransaction((transaction) =>
          fn({
            get: (ref) => transaction.get(ref as DocumentReference),
            set: (ref, data) => {
              transaction.set(ref as DocumentReference, data);
            },
          }),
        ),
    };
    return recordAdEvent(db, event, nowIso);
  }

  async readBalance(creatorId: string): Promise<CreatorBalance | null> {
    const snap = await this.firestoreService.firestore.collection(COLLECTIONS.axeCreatorBalances).doc(creatorId).get();
    if (!snap.exists) {
      return null;
    }
    return balanceFromData(creatorId, snap.data());
  }
}
