import type { Metadata } from "next";
import { EnableCreatorButton } from "@/components/studio/enable-creator-button";
import { EarningsPanel } from "@/components/studio/earnings-panel";
import { Icon } from "@/components/icons";
import { getCreatorEarnings } from "@/lib/creator";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Ad earnings" };

export default async function EarningsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  if (user.role !== "CREATOR") {
    return (
      <div className="studio-page">
        <div className="page-heading">
          <div>
            <span className="eyebrow">Ad earnings</span>
            <h1>Earnings follow a creator profile.</h1>
            <p>Ad revenue is attributed to the creator who owns the content.</p>
          </div>
        </div>
        <section className="panel empty-panel">
          <span className="empty-panel__icon"><Icon name="wallet" /></span>
          <h2>{user.role === "VIEWER" ? "Enable a creator profile to see ad earnings." : "Creator earnings require a creator account."}</h2>
          <p>{user.role === "VIEWER" ? "You’ll keep this account. Once you publish, impressions on your content can earn the creator share." : "Use a creator account to view ad impressions, clicks, and earnings."}</p>
          {user.role === "VIEWER" ? <EnableCreatorButton /> : null}
        </section>
      </div>
    );
  }

  const earnings = await getCreatorEarnings();

  return (
    <div className="studio-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Ad earnings</span>
          <h1>What your content earned.</h1>
          <p>Totals come from Axe Ads. The amount shown is already your 70% share.</p>
        </div>
      </div>
      {!earnings ? (
        <section className="panel empty-panel" role="status">
          <span className="empty-panel__icon"><Icon name="wallet" /></span>
          <h2>Ad earnings could not be loaded.</h2>
          <p>The studio is still available. Refresh this page when the earnings service responds.</p>
        </section>
      ) : earnings.enabled ? (
        <EarningsPanel earnings={earnings} />
      ) : (
        <section className="panel empty-panel">
          <span className="empty-panel__icon"><Icon name="wallet" /></span>
          <h2>Ad earnings are not available on this account yet.</h2>
          <p>When ad delivery is turned on for your country, impressions, clicks, and your 70% share appear here.</p>
        </section>
      )}
    </div>
  );
}
