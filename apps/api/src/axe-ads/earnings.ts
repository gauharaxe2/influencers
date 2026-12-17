import type { EarningsReport } from 'axe-ads-sdk';

export interface CreatorEarningTotals {
  impressions: number;
  clicks: number;
  earningsMicros: string;
  currency: 'USD' | 'PKR';
  publisherShareBps: number;
}

export function selectCreatorEarnings(
  report: EarningsReport,
  creatorId: string,
  appId: string | null,
): CreatorEarningTotals {
  const apps = appId ? report.apps.filter((app) => app.appId === appId) : report.apps;
  const currency = apps[0]?.currency ?? 'USD';
  let impressions = 0;
  let clicks = 0;
  let micros = 0n;

  for (const app of apps) {
    if (app.currency !== currency) {
      continue;
    }
    for (const creator of app.creators) {
      if (creator.creatorId !== creatorId) {
        continue;
      }
      impressions += Number.isFinite(creator.impressions) ? creator.impressions : 0;
      clicks += Number.isFinite(creator.clicks) ? creator.clicks : 0;
      if (/^\d+$/.test(creator.earningsMicros)) {
        micros += BigInt(creator.earningsMicros);
      }
    }
  }

  return {
    impressions,
    clicks,
    earningsMicros: micros.toString(),
    currency,
    publisherShareBps: report.publisherShareBps,
  };
}
