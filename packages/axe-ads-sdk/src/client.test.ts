import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AxeAdsClient, toAdRequestBody } from "./client";
import { verifyWebhookSignature } from "./webhook";

describe("axe ads sdk", () => {
  it("builds the ad request body used by both apps", () => {
    expect(
      toAdRequestBody({
        placement: "story",
        placementId: "plc_demo_influencers_story",
        appId: "app_demo_influencers",
        context: { country: "PK", language: "ur", contentCategory: "fashion", creatorId: "creator_1" },
      }),
    ).toEqual({
      placement: "story",
      placement_id: "plc_demo_influencers_story",
      app_id: "app_demo_influencers",
      context: {
        country: "PK",
        city: undefined,
        age: undefined,
        gender: undefined,
        interests: undefined,
        language: "ur",
        content_category: "fashion",
        creator_id: "creator_1",
        user_id: undefined,
      },
    });
  });

  it("reads a fill and an earnings report", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      const path = String(url);
      if (path.endsWith("/ads/request")) {
        return new Response(
          JSON.stringify({
            request_id: "req_1",
            ad: {
              impression_id: "imp_1",
              headline: "Shop",
              body: "Example",
              cta: "Learn more",
              media_url: "https://cdn.example/ad.png",
              media_type: "image",
              destination_url: "https://example.com",
              click_url: "https://ads.example/click",
              impression_url: "https://ads.example/imp",
              token: "signed-token",
              format: "feed",
              creative_id: "cr_1",
              campaign_id: "camp_1",
              app_id: "app_demo_influencers",
              placement_id: "plc_feed",
              creator_id: "creator_1",
            },
          }),
        );
      }
      return new Response(
        JSON.stringify({
          publisher_share_bps: 7000,
          from: "2026-12-01T00:00:00.000Z",
          to: "2026-12-17T00:00:00.000Z",
          apps: [
            {
              app_id: "app_demo_influencers",
              app_name: "Influencers",
              currency: "USD",
              impressions: 2,
              clicks: 1,
              earnings_micros: "2800",
              creators: [{ creator_id: "creator_1", impressions: 2, clicks: 1, earnings_micros: "2800" }],
            },
          ],
        }),
      );
    }) as typeof fetch;

    const client = new AxeAdsClient({ baseUrl: "https://ads.example/", apiKey: "axe_pk_test_public", fetch: fetchImpl });
    const fill = await client.requestAd({ placement: "feed", context: { creatorId: "creator_1" } });
    expect(fill.ad?.token).toBe("signed-token");
    expect(fill.ad?.creatorId).toBe("creator_1");
    const earnings = await client.getEarnings({ creatorId: "creator_1" });
    expect(earnings.publisherShareBps).toBe(7000);
    expect(earnings.apps[0]?.creators[0]?.earningsMicros).toBe("2800");
    expect(calls[0]).toContain("POST https://ads.example/api/v1/ads/request");
    expect(calls[1]).toContain("creator_id=creator_1");
  });

  it("verifies the same HMAC header the server signs", async () => {
    const body = JSON.stringify({ creator_id: "creator_1", publisher_share_micros: "2800" });
    const header = `sha256=${createHmac("sha256", "whsec_test").update(body).digest("hex")}`;
    expect(await verifyWebhookSignature("whsec_test", body, header)).toBe(true);
    expect(await verifyWebhookSignature("whsec_test", `${body} `, header)).toBe(false);
    expect(await verifyWebhookSignature("whsec_test", body, null)).toBe(false);
  });
});
