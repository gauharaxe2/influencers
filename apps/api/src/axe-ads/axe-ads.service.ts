import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { CreatorAdSurfacesDto, CreatorEarningsDto } from '@creator-platform/contracts';
import type { User } from '../domain/types';
import { CountryPolicyService } from '../common/country-policy.service';
import { APP_CONFIG } from '../config/configuration';
import type { AppConfig } from '../config/configuration';
import { acceptAxeWebhook, creatorAdSurfaces, creatorEarnings } from './axe-ads.logic';
import type { WebhookAcceptance } from './axe-ads.logic';
import { AXE_ADS_LEDGER } from './ledger';
import type { AxeAdsLedger } from './ledger';

export const AXE_ADS_FETCH = Symbol('AXE_ADS_FETCH');

@Injectable()
export class AxeAdsService {
  private readonly logger = new Logger(AxeAdsService.name);
  private readonly fetchImpl: typeof fetch;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(AXE_ADS_LEDGER) private readonly ledger: AxeAdsLedger,
    private readonly countryPolicies: CountryPolicyService,
    @Optional() @Inject(AXE_ADS_FETCH) fetchImpl?: typeof fetch,
  ) {
    this.fetchImpl = fetchImpl ?? fetch;
  }

  async adSurfaces(user: User): Promise<CreatorAdSurfacesDto> {
    const policy = await this.countryPolicies.resolve(user.countryCode);
    return creatorAdSurfaces(user, policy);
  }

  earningsFor(user: User, now = new Date()): Promise<CreatorEarningsDto> {
    return creatorEarnings({
      settings: this.config.axeAds,
      ledger: this.ledger,
      fetchImpl: this.fetchImpl,
      user,
      now,
      onError: (message) => this.logger.warn(message),
    });
  }

  acceptWebhook(input: {
    rawBody: string | null;
    signature: string | null;
    eventName: string | null;
    now?: Date;
  }): Promise<WebhookAcceptance> {
    return acceptAxeWebhook(this.config.axeAds, this.ledger, input);
  }
}
