import { Controller, Get } from '@nestjs/common';
import type { CreatorAdSurfacesDto, CreatorEarningsDto } from '@creator-platform/contracts';
import type { User } from '../domain/types';
import { CurrentUser } from '../security/current-user.decorator';
import { Roles } from '../security/roles.decorator';
import { AxeAdsService } from './axe-ads.service';

@Controller('creator')
@Roles('CREATOR')
export class AxeAdsCreatorController {
  constructor(private readonly ads: AxeAdsService) {}

  @Get('ad-surfaces')
  surfaces(@CurrentUser() user: User): Promise<CreatorAdSurfacesDto> {
    return this.ads.adSurfaces(user);
  }

  @Get('earnings')
  earnings(@CurrentUser() user: User): Promise<CreatorEarningsDto> {
    return this.ads.earningsFor(user);
  }
}
