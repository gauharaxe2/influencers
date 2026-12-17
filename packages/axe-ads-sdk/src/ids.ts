/** Axe Ads signs creator ids that match this pattern into the tracking token. */
export const CREATOR_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;

export function isCreatorId(value: string): boolean {
  return CREATOR_ID_PATTERN.test(value);
}
