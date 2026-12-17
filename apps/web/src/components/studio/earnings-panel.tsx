import Link from "next/link";
import type { CreatorEarningsDto } from "@creator-platform/contracts";
import { formatMicros } from "axe-ads-sdk";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/format";

function money(micros: string, currency: CreatorEarningsDto["currency"]): string {
  if (currency !== "USD" && currency !== "PKR") return formatMicros(micros, "USD");
  return formatMicros(micros, currency);
}

export function EarningsPanel({
  earnings,
  compact = false,
}: {
  earnings: CreatorEarningsDto;
  compact?: boolean;
}) {
  const currency = earnings.currency ?? earnings.ledger.currency ?? "USD";
  const period =
    earnings.from && earnings.to
      ? `${formatDate(`${earnings.from}T00:00:00.000Z`)} – ${formatDate(`${earnings.to}T00:00:00.000Z`)}`
      : null;

  return (
    <section className="panel earnings-panel" aria-label="Ad earnings">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Ad earnings</span>
          <h2>{money(earnings.earningsMicros, currency)}</h2>
          <p>
            Your 70% share of ad revenue on your content
            {period ? `, ${period}, Pakistan time` : ""}. Influence keeps the other 30%.
          </p>
        </div>
        {compact ? (
          <Link className="text-link" href="/studio/earnings">
            View details <Icon name="arrow-right" width="16" height="16" />
          </Link>
        ) : null}
      </div>
      <div className="earnings-stats">
        <article>
          <span>Impressions</span>
          <strong>{earnings.impressions.toLocaleString("en")}</strong>
        </article>
        <article>
          <span>Clicks</span>
          <strong>{earnings.clicks.toLocaleString("en")}</strong>
        </article>
        <article>
          <span>Earnings</span>
          <strong>{money(earnings.earningsMicros, currency)}</strong>
        </article>
      </div>
      {compact ? null : (
        <p className="earnings-panel__note">
          {earnings.live
            ? `Events recorded in Influence: ${earnings.ledger.impressions.toLocaleString("en")} impressions, ${earnings.ledger.clicks.toLocaleString("en")} clicks, ${money(earnings.ledger.earningsMicros, earnings.ledger.currency ?? currency)}.`
            : "Live totals could not be loaded. These figures are the running balance stored from ad events."}
        </p>
      )}
    </section>
  );
}
