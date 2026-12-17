const PAKISTAN_TIME_ZONE = 'Asia/Karachi';

export function pakistanDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PAKISTAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function pakistanMonthStart(today = pakistanDate()): string {
  return `${today.slice(0, 8)}01`;
}

export function earningsWindow(now: Date = new Date()): { from: string; to: string } {
  const to = pakistanDate(now);
  return { from: pakistanMonthStart(to), to };
}
