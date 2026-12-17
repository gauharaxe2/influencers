import { creatorIdForAds, readAxeAdsPublicConfig, safeHttpUrl } from 'axe-ads-sdk';

describe('axe public config', () => {
  const env = {
    NEXT_PUBLIC_AXE_ADS_API_BASE: 'https://ads.example/',
    NEXT_PUBLIC_AXE_ADS_APP_ID: 'app_demo_influencers',
    NEXT_PUBLIC_AXE_ADS_PUBLIC_KEY: 'axe_pk_test_demo_influencers_public',
    NEXT_PUBLIC_AXE_ADS_PLACEMENT_FEED: 'plc_demo_influencers_feed',
    NEXT_PUBLIC_AXE_ADS_PLACEMENT_BANNER: 'plc_demo_influencers_banner',
  };

  it('turns ads off when a public value is missing', () => {
    expect(readAxeAdsPublicConfig({})).toBeNull();
    expect(readAxeAdsPublicConfig({ ...env, NEXT_PUBLIC_AXE_ADS_PUBLIC_KEY: '  ' })).toBeNull();
  });

  it('refuses a secret key in the public slot', () => {
    expect(
      readAxeAdsPublicConfig({ ...env, NEXT_PUBLIC_AXE_ADS_PUBLIC_KEY: 'axe_sk_test_secret' }),
    ).toBeNull();
  });

  it('reads the public placement ids', () => {
    expect(readAxeAdsPublicConfig(env)).toEqual({
      baseUrl: 'https://ads.example',
      appId: 'app_demo_influencers',
      publicKey: 'axe_pk_test_demo_influencers_public',
      placements: {
        feed: 'plc_demo_influencers_feed',
        banner: 'plc_demo_influencers_banner',
      },
    });
  });

  it('accepts http(s) destinations and creator ids', () => {
    expect(safeHttpUrl('https://example.com/axe')).toBe('https://example.com/axe');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(creatorIdForAds('creator_123')).toBe('creator_123');
    expect(creatorIdForAds('bad id')).toBeNull();
  });
});