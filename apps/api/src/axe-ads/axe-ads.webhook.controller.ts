import { Controller, HttpCode, HttpException, Post, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../security/public.decorator';
import { AxeAdsService } from './axe-ads.service';

function rawBodyFrom(request: Request): string | null {
  if (Buffer.isBuffer(request.body)) {
    return request.body.toString('utf8');
  }
  const withRaw = request as Request & { rawBody?: Buffer | string };
  if (Buffer.isBuffer(withRaw.rawBody)) {
    return withRaw.rawBody.toString('utf8');
  }
  if (typeof withRaw.rawBody === 'string') {
    return withRaw.rawBody;
  }
  return null;
}

@Public()
@SkipThrottle()
@Controller('axe-ads')
export class AxeAdsWebhookController {
  constructor(private readonly ads: AxeAdsService) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(@Req() request: Request): Promise<{ status: 'stored' | 'duplicate' }> {
    const result = await this.ads.acceptWebhook({
      rawBody: rawBodyFrom(request),
      signature: request.header('x-axe-signature') ?? null,
      eventName: request.header('x-axe-event') ?? null,
    });
    if (!result.ok) {
      throw new HttpException({ statusCode: result.statusCode, message: result.message }, result.statusCode);
    }
    return { status: result.status };
  }
}
