const MICRO = 1_000_000n;

function groupWhole(whole: bigint): string {
  return whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Format integer micros (1_000_000 = 1.00) as currency. Amounts under one cent keep extra decimals. */
export function formatMicros(micros: string, currency: "USD" | "PKR" = "USD"): string {
  const match = /^(-?)(\d+)$/.exec(micros.trim());
  if (!match) return "—";
  const sign = match[1] ?? "";
  const digits = match[2] ?? "0";
  const value = BigInt(digits);
  const whole = value / MICRO;
  const fraction = (value % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  const decimals = fraction.length < 2 ? fraction.padEnd(2, "0") : fraction;
  const symbol = currency === "PKR" ? "PKR " : "$";
  return `${sign}${symbol}${groupWhole(whole)}.${decimals}`;
}

export function addMicros(left: string, right: string): string {
  return (BigInt(left) + BigInt(right)).toString();
}
