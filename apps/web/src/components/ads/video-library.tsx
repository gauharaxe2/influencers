"use client";

import { useEffect, useState } from "react";
import type { VideoDto } from "@creator-platform/contracts";
import { VideoStatusBadge, VisibilityBadge } from "@/components/studio/status-badge";
import { Icon } from "@/components/icons";
import { withInStreamSlots } from "axe-ads-sdk";
import { formatBytes, formatDate } from "@/lib/format";
import { SponsoredAd } from "./sponsored-ad";

const DESKTOP_LIBRARY = "(min-width: 681px)";

export function VideoLibrary({
  videos,
  ad,
}: {
  videos: VideoDto[];
  ad: {
    creatorId: string;
    country: string;
    language: string;
    viewerId: string;
  } | null;
}) {
  const [wide, setWide] = useState<boolean | null>(null);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_LIBRARY);
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const tableBlocks = wide === true && ad ? withInStreamSlots(videos) : videos.map((video) => ({ kind: "item" as const, item: video, key: video.id }));
  const cardBlocks = wide === false && ad ? withInStreamSlots(videos) : videos.map((video) => ({ kind: "item" as const, item: video, key: video.id }));

  return (
    <>
      <div className="video-table-wrap panel">
        <table className="video-table">
          <caption className="sr-only">Your uploaded videos, including visibility, status, file size, and upload date</caption>
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Visibility</th>
              <th scope="col">Status</th>
              <th scope="col">Size</th>
              <th scope="col">Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {tableBlocks.map((block) =>
              block.kind === "item" ? (
                <VideoRow key={block.key} video={block.item} />
              ) : (
                <tr key={block.key}>
                  <td className="video-table__ad" colSpan={5}>
                    {ad ? <FeedAd {...ad} slotKey={block.key} /> : null}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <div className="video-card-list">
        {cardBlocks.map((block) =>
          block.kind === "item" ? (
            <article className="panel video-card" key={block.key}>
              <div className="video-card__title">
                <span className="video-card__icon"><Icon name="video" /></span>
                <h2>{block.item.title}</h2>
              </div>
              <div className="video-card__badges">
                <VisibilityBadge visibility={block.item.visibility} />
                <VideoStatusBadge status={block.item.status} />
              </div>
              <dl>
                <div><dt>File size</dt><dd>{formatBytes(block.item.sizeBytes)}</dd></div>
                <div><dt>Uploaded</dt><dd><time dateTime={block.item.createdAt}>{formatDate(block.item.createdAt)}</time></dd></div>
              </dl>
            </article>
          ) : (
            ad ? <FeedAd key={block.key} {...ad} slotKey={block.key} /> : null
          ),
        )}
      </div>
    </>
  );
}

function FeedAd({
  creatorId,
  country,
  language,
  viewerId,
  slotKey,
}: {
  creatorId: string;
  country: string;
  language: string;
  viewerId: string;
  slotKey: string;
}) {
  return (
    <SponsoredAd
      key={slotKey}
      placement="feed"
      creatorId={creatorId}
      country={country}
      language={language}
      contentCategory="entertainment"
      viewerId={viewerId}
    />
  );
}

function VideoRow({ video }: { video: VideoDto }) {
  return (
    <tr>
      <td>
        <div className="video-title-cell">
          <span className="video-title-cell__icon"><Icon name="video" /></span>
          <div>
            <strong>{video.title}</strong>
            <small>{video.fileName}</small>
          </div>
        </div>
      </td>
      <td><VisibilityBadge visibility={video.visibility} /></td>
      <td><VideoStatusBadge status={video.status} /></td>
      <td className="video-table__number">{formatBytes(video.sizeBytes)}</td>
      <td><time dateTime={video.createdAt}>{formatDate(video.createdAt)}</time></td>
    </tr>
  );
}
