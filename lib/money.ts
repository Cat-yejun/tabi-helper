type Amount = { total: number | null; currency: string | null };

const SYMBOL: Record<string, string> = { JPY: "¥", KRW: "₩", USD: "$", EUR: "€" };
const code = (c: string | null) => (c || "JPY").trim().toUpperCase() || "JPY";

export function formatMoney(amount: number, currency: string | null = "JPY"): string {
  const c = code(currency);
  const n = c === "JPY" || c === "KRW" ? Math.round(amount) : amount;
  return SYMBOL[c] ? `${SYMBOL[c]}${n.toLocaleString()}` : `${n.toLocaleString()} ${c}`;
}

// 통화가 다르면 더하지 않고 나란히 적는다: "¥1,200 + ₩3,000"
export function formatTotal(rows: Amount[]): string {
  const sums = new Map<string, number>();
  for (const r of rows) sums.set(code(r.currency), (sums.get(code(r.currency)) || 0) + (Number(r.total) || 0));
  if (!sums.size) return "¥0";
  return [...sums].map(([c, n]) => formatMoney(n, c)).join(" + ");
}
