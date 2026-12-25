// negotiation-script — the counteroffer script behind /salary-negotiation-tool/.
// Two amounts and the visitor's leverage in; a spoken script out, quoting
// their numbers and leverage verbatim. Pure text composition in the
// browser: no payments, checkout, products or prices are involved anywhere
// (this site sells nothing — publicSalesAllowed is false). It is interview
// advice: how to say a number in a room.

export interface NegotiationScript {
  opening: string;
  counter: string;
  justification: string[];
  fallback: string;
  gap: number;
  gapPercent: number;
}

/** "$95,000" | "95000" | "95k" → 95000. Ranges and nonsense return null. */
export function parseAmount(raw: string): number | null {
  const s = raw.trim();
  if (/\d\s*(-|–|to|\/)\s*\d/i.test(s)) return null; // a range, not an amount
  const m = s.match(/([\d.,]+)\s*(k\b)?/i);
  if (!m) return null;
  let digits = m[1].replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(digits)) return null;
  let value = Number(digits);
  if (m[2]) value *= 1000; // "95k"
  if (!Number.isFinite(value) || value <= 0 || value > 100_000_000) return null;
  return Math.round(value);
}

export function formatAmount(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

export function buildNegotiationScript(current: number, target: number, leverage: string): NegotiationScript {
  const c = formatAmount(current);
  const t = formatAmount(target);
  const gap = Math.max(0, target - current);
  const gapPercent = current > 0 ? Math.round((gap / current) * 100) : 0;
  const lev = leverage.trim();
  const levShort = lev.length > 0 ? (lev.endsWith(".") ? lev.slice(0, -1) : lev) : "";

  const opening =
    `Thank you — I'm glad we got here, and I'm excited about the role. Before I accept, I want to talk about the number. ` +
    `The offer is ${c}, and I'd like to see it closer to ${t}.`;

  const counter =
    `I want to be direct and easy to say yes to. Considering what this role owns` +
    (levShort ? ` and ${levShort.charAt(0).toLowerCase()}${levShort.slice(1)}` : "") +
    `, the number that works for me is ${t}. What flexibility do you have?`;

  const justification = [
    `The market: my number is anchored to what this role pays for this scope, not to a wish.`,
    `The value: in the first 90 days I can take the work this hire exists to do off your plate.`,
    levShort
      ? `My position: ${levShort}. That is leverage I would bring with me on day one.`
      : `My position: I am comparing offers, and yours is the one I want to choose — help me choose it.`,
  ];

  const fallback =
    `If ${t} truly isn't possible this cycle, I can be flexible on structure: a signing bonus to close the gap, ` +
    `a six-month review with the number written down, or the title adjusted to match the scope. Which of those is easiest for you?`;

  return { opening, counter, justification, fallback, gap, gapPercent };
}
