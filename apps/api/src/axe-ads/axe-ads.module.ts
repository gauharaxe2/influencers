import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { AxeAdsCreatorController } from './axe-ads.creator.controller';
import { AxeAdsService } from './axe-ads.service';
import { AxeAdsWebhookController } from './axe-ads.webhook.controller';
import { FirestoreAxeAdsLedger } from './firestore-ledger';
import { AXE_ADS_LEDGER } from './ledger';

@Module({
  imports: [CommonModule],
  controllers: [AxeAdsWebhookController, AxeAdsCreatorController],
  providers: [
    FirestoreAxeAdsLedger,
    { provide: AXE_ADS_LEDGER, useExisting: FirestoreAxeAdsLedger },
    AxeAdsService,
  ],
})
export class AxeAdsModule {}
