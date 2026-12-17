import { withInStreamSlots } from 'axe-ads-sdk';

describe('withInStreamSlots', () => {
  const item = (id: string) => ({ id });

  it('adds one slot after a short library and after every third video', () => {
    expect(withInStreamSlots([item('a')]).map((block) => block.kind)).toEqual(['item', 'ad']);
    expect(withInStreamSlots([item('a'), item('b'), item('c'), item('d')]).map((block) => block.kind)).toEqual([
      'item',
      'item',
      'item',
      'ad',
      'item',
      'ad',
    ]);
  });

  it('adds nothing to an empty library', () => {
    expect(withInStreamSlots([])).toEqual([]);
  });
});
