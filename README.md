# Influence

Creator studio for independent video. The site is Next.js (`apps/web`). The API is NestJS (`apps/api`) and is the only process that talks to Firebase. See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel, Firestore, and environment variables.

## Axe Ads

Influence requests ads from [Axe Ads](https://github.com/gauharaxe2/axe-ads) and attributes the publisher’s 70% share to the creator who owns the content. Axe Ads already keeps the platform’s 30%. This app does not apply that split again.

The typed client is vendored at `packages/axe-ads-sdk` (from `axe-ads` `sdk/` on branch `cursor/publisher-app-serving-3915`) so the Vercel build does not need the private Axe Ads repository. `sdk/src/react.tsx` records an impression as soon as an ad returns. Influence does not use that component. `apps/web/src/components/ads/sponsored-ad.tsx` waits until the card is at least half visible for one second, then calls `recordImpression`. Clicks use the signed `click_url`.

Where ads appear:

- **Feed** — an in-stream Sponsored card in the creator video library (`placement=feed`, `content_category=entertainment`).
- **Banner** — the studio sidebar and the profile page (`placement=banner`, `content_category=general`).
- **Story** — this app has no story or reel player, so no interstitial is rendered. `AXE_ADS_PLACEMENT_STORY` is reserved for that surface.

The card sends `creator_id` (the creator’s user id), `country`, `language` (`en`), and the content category. A no-fill or a request error leaves the page unchanged.

Earnings for the signed-in creator are loaded on the server from `GET /api/v1/earnings` with `AXE_ADS_SECRET_KEY`. The studio shows impressions, clicks, and earnings converted from micros. The webhook `POST /api/v1/axe-ads/webhook` checks `X-Axe-Signature` and stores events in Firestore, deduped on `impression_id` and type, for a running balance.

Leave the variables blank to disable the feature. Set them on the API and web Vercel projects as listed in [DEPLOYMENT.md](DEPLOYMENT.md). Server secrets:

- `AXE_ADS_API_BASE`
- `AXE_ADS_APP_ID`
- `AXE_ADS_SECRET_KEY`
- `AXE_ADS_WEBHOOK_SECRET`
- `AXE_ADS_PLACEMENT_FEED`
- `AXE_ADS_PLACEMENT_STORY`
- `AXE_ADS_PLACEMENT_BANNER`

Browser values, web project only:

- `NEXT_PUBLIC_AXE_ADS_API_BASE`
- `NEXT_PUBLIC_AXE_ADS_APP_ID`
- `NEXT_PUBLIC_AXE_ADS_PUBLIC_KEY`
- `NEXT_PUBLIC_AXE_ADS_PLACEMENT_FEED`
- `NEXT_PUBLIC_AXE_ADS_PLACEMENT_STORY`
- `NEXT_PUBLIC_AXE_ADS_PLACEMENT_BANNER`

Demo ids from the Axe Ads seed: app `app_demo_influencers`, public key `axe_pk_test_demo_influencers_public`, placements `plc_demo_influencers_feed`, `plc_demo_influencers_story`, and `plc_demo_influencers_banner`. The secret key and webhook secret are shown once in Axe Ads and are not written here.
