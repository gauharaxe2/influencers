import Link from "next/link";
import { VideoLibrary } from "@/components/ads/video-library";
import { EnableCreatorButton } from "@/components/studio/enable-creator-button";
import { Icon } from "@/components/icons";
import { getAdSurfaces, getCreatorVideos } from "@/lib/creator";
import { getCurrentUser } from "@/lib/session";

export default async function VideosPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  if (user.role !== "CREATOR") {
    return (
      <div className="studio-page">
        <div className="page-heading"><div><span className="eyebrow">Videos</span><h1>Your video library</h1><p>Creator tools are available after you enable a creator profile.</p></div></div>
        <section className="panel empty-panel">
          <span className="empty-panel__icon"><Icon name="video" /></span>
          <span className="eyebrow">{user.role === "VIEWER" ? "Viewer account" : "Admin account"}</span>
          <h2>{user.role === "VIEWER" ? "Create a creator profile to start your library." : "Creator tools require a creator account."}</h2>
          <p>{user.role === "VIEWER" ? "You’ll keep this same account and gain access to video uploads, visibility controls, and processing status." : "Your admin role does not include access to the creator video endpoints. Use a creator account to manage a video library."}</p>
          {user.role === "VIEWER" ? <EnableCreatorButton /> : null}
        </section>
      </div>
    );
  }

  const [videos, surfaces] = await Promise.all([getCreatorVideos(), getAdSurfaces()]);
  const ad =
    surfaces?.enabled && surfaces.creatorId
      ? {
          creatorId: surfaces.creatorId,
          country: surfaces.country,
          language: surfaces.language,
          viewerId: user.id,
        }
      : null;

  return (
    <div className="studio-page">
      <div className="page-heading"><div><span className="eyebrow">Library</span><h1>Your videos</h1><p>{videos.length ? `${videos.length} ${videos.length === 1 ? "video" : "videos"} in your creator library.` : "Upload your first video to start building your library."}</p></div><Link className="button button--primary" href="/studio/videos/new"><Icon name="upload" /> Upload video</Link></div>

      {videos.length === 0 ? (
        <section className="panel empty-panel">
          <span className="empty-panel__icon"><Icon name="film" /></span>
          <span className="eyebrow">A fresh start</span>
          <h2>Your library is empty.</h2>
          <p>Choose an MP4, WebM, or MOV file and share your first piece of work. You’ll be able to follow its processing status here.</p>
          <Link className="button button--primary" href="/studio/videos/new">Upload your first video <Icon name="arrow-right" /></Link>
        </section>
      ) : (
        <VideoLibrary videos={videos} ad={ad} />
      )}
    </div>
  );
}
