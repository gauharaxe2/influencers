import { isCreatorId } from "./ids";
import type { PlacementFormat } from "./types";

export interface AxeAdsPublicConfig {
  baseUrl: string;
  appId: string;
  publicKey: string;
  placements: Partial<Record<PlacementFormat, string>>;
}

function readFrom(env: Record<string, string | undefined>, name: string): string | undefined {
  const value = env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Browser config. Missing public env vars, or a secret key in the public slot, turn ads off. */
export function readAxeAdsPublicConfig(
  env: Record<string, string | undefined> = process.env,
): AxeAdsPublicConfig | null {
  const baseUrl = readFrom(env, "NEXT_PUBLIC_AXE_ADS_API_BASE")?.replace(/\/+$/, "");
  const appId = readFrom(env, "NEXT_PUBLIC_AXE_ADS_APP_ID");
  const publicKey = readFrom(env, "NEXT_PUBLIC_AXE_ADS_PUBLIC_KEY");
  if (!baseUrl || !appId || !publicKey) return null;
  if (publicKey.startsWith("axe_sk_")) return null;

  const placements: AxeAdsPublicConfig["placements"] = {};
  const feed = readFrom(env, "NEXT_PUBLIC_AXE_ADS_PLACEMENT_FEED");
  const story = readFrom(env, "NEXT_PUBLIC_AXE_ADS_PLACEMENT_STORY");
  const banner = readFrom(env, "NEXT_PUBLIC_AXE_ADS_PLACEMENT_BANNER");
  if (feed) placements.feed = feed;
  if (story) placements.story = story;
  if (banner) placements.banner = banner;

  return { baseUrl, appId, publicKey, placements };
}

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function creatorIdForAds(value: string | null | undefined): string | null {
  if (!value || !isCreatorId(value)) return null;
  return value;
}
