import { earningsWindow, pakistanDate } from './dates';

describe('pakistan earnings window', () => {
  it('uses the Asia/Karachi calendar day', () => {
    expect(pakistanDate(new Date('2026-12-17T18:30:00.000Z'))).toBe('2026-12-17');
    expect(pakistanDate(new Date('2026-12-17T20:00:00.000Z'))).toBe('2026-12-18');
  });

  it('starts the window on the first of the Pakistan month', () => {
    expect(earningsWindow(new Date('2026-12-17T20:00:00.000Z'))).toEqual({
      from: '2026-12-01',
      to: '2026-12-18',
    });
  });
});
