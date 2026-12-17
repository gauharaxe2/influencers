"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AxeAdsClient, readAxeAdsPublicConfig, safeHttpUrl, type PlacementFormat, type ServedAd } from "axe-ads-sdk";

const VIEWABLE_RATIO = 0.5;
const VIEWABLE_MS = 1000;

export function SponsoredAd({
  placement,
  creatorId,
  country,
  language,
  contentCategory,
  viewerId,
  className,
}: {
  placement: PlacementFormat;
  creatorId: string;
  country: string;
  language: string;
  contentCategory: string;
  viewerId?: string;
  className?: string;
}) {
  const config = useMemo(() => readAxeAdsPublicConfig(), []);
  const placementId = config?.placements[placement];
  const client = useMemo(() => {
    if (!config) return null;
    return new AxeAdsClient({ baseUrl: config.baseUrl, apiKey: config.publicKey });
  }, [config]);
  const [ad, setAd] = useState<ServedAd | null>(null);
  const [clickReady, setClickReady] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const impressionStarted = useRef(false);

  useEffect(() => {
    if (!client || !config || !placementId) return;
    let cancelled = false;
    client
      .requestAd({
        placement,
        placementId,
        appId: config.appId,
        context: {
          country,
          language,
          contentCategory,
          creatorId,
          userId: viewerId,
        },
      })
      .then((fill) => {
        if (cancelled) return;
        setAd(fill.ad?.token ? fill.ad : null);
      })
      .catch(() => {
        if (!cancelled) setAd(null);
      });
    return () => {
      cancelled = true;
    };
  }, [client, config, contentCategory, country, creatorId, language, placement, placementId, viewerId]);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || !ad?.token || !client || impressionStarted.current) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (entry) => entry.isIntersecting && entry.intersectionRatio >= VIEWABLE_RATIO,
        );
        if (!visible) {
          if (timer !== undefined) window.clearTimeout(timer);
          timer = undefined;
          return;
        }
        if (timer !== undefined || impressionStarted.current) return;
        timer = window.setTimeout(() => {
          timer = undefined;
          if (impressionStarted.current || !ad.token) return;
          impressionStarted.current = true;
          observer.disconnect();
          void client
            .recordImpression(ad.token)
            .then((result) => {
              if (result.status === "recorded" || result.status === "duplicate") {
                setClickReady(true);
              }
            })
            .catch(() => {
              setClickReady(false);
            });
        }, VIEWABLE_MS);
      },
      { threshold: [0, VIEWABLE_RATIO, 1] },
    );
    observer.observe(node);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [ad, client]);

  if (!config || !placementId || !ad) return null;

  const mediaUrl = mediaFailed ? null : safeHttpUrl(ad.mediaUrl);
  const clickUrl = clickReady ? safeHttpUrl(ad.clickUrl) : null;
  const label = ad.cta.trim() || "Learn more";

  return (
    <article
      ref={cardRef}
      className={`sponsored-ad sponsored-ad--${placement}${className ? ` ${className}` : ""}`}
      data-axe-placement={placement}
      aria-label="Sponsored"
    >
      {mediaUrl && ad.mediaType === "video" ? (
        <video
          className="sponsored-ad__media"
          src={mediaUrl}
          controls
          muted
          playsInline
          onError={() => setMediaFailed(true)}
        />
      ) : mediaUrl ? (
        <img className="sponsored-ad__media" src={mediaUrl} alt="" onError={() => setMediaFailed(true)} />
      ) : null}
      <div className="sponsored-ad__copy">
        <span className="sponsored-ad__label">Sponsored</span>
        <strong>{ad.headline}</strong>
        {placement === "banner" ? null : <p>{ad.body}</p>}
        {clickUrl ? (
          <a className="button button--secondary sponsored-ad__cta" href={clickUrl} target="_blank" rel="noopener noreferrer sponsored">
            {label}
          </a>
        ) : (
          <span className="button button--secondary sponsored-ad__cta" aria-disabled="true">
            {label}
          </span>
        )}
      </div>
    </article>
  );
}
