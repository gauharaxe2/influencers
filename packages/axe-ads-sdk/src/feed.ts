export type FeedBlock<T> =
  | { kind: "item"; item: T; key: string }
  | { kind: "ad"; key: string };

/** Place an in-stream slot after every third item, and after a shorter list. */
export function withInStreamSlots<T extends { id: string }>(items: readonly T[]): FeedBlock<T>[] {
  const blocks: FeedBlock<T>[] = [];
  items.forEach((item, index) => {
    blocks.push({ kind: "item", item, key: item.id });
    const endOfGroup = (index + 1) % 3 === 0;
    const shortFeed = index === items.length - 1 && (index + 1) % 3 !== 0;
    if (endOfGroup || shortFeed) {
      blocks.push({ kind: "ad", key: `ad-${item.id}` });
    }
  });
  return blocks;
}
