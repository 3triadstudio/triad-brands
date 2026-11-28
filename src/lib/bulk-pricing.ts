/** A quantity price break: from `min_qty` units up, each unit costs `unit_price` KES. */
export interface PriceTier {
  min_qty: number;
  unit_price: number;
}

/** Bulk-order fields on a product. Absent until the product_bulk_terms migration runs. */
export interface BulkTerms {
  min_order_qty?: number | null;
  lead_time?: string | null;
  price_tiers?: unknown;
}

/** Valid tiers only, one per quantity, sorted from the smallest quantity up. */
export function normalizeTiers(raw: unknown): PriceTier[] {
  if (!Array.isArray(raw)) return [];
  const byQty = new Map<number, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const minQty = Math.round(Number((entry as Record<string, unknown>)["min_qty"]));
    const unitPrice = Math.round(Number((entry as Record<string, unknown>)["unit_price"]));
    if (Number.isFinite(minQty) && minQty >= 1 && Number.isFinite(unitPrice) && unitPrice >= 0) {
      byQty.set(minQty, unitPrice);
    }
  }
  return [...byQty.entries()]
    .map(([min_qty, unit_price]) => ({ min_qty, unit_price }))
    .sort((a, b) => a.min_qty - b.min_qty);
}

/** Unit price for `quantity`: the deepest tier reached, else `fallback`. */
export function tierPriceFor(tiers: PriceTier[], quantity: number, fallback: number) {
  let price = fallback;
  for (const tier of tiers) {
    if (quantity >= tier.min_qty) price = Math.min(price, tier.unit_price);
  }
  return price;
}

/** Admin text format, one break per line: "50: 750". */
export function formatTierText(tiers: PriceTier[]) {
  return tiers.map((tier) => `${tier.min_qty}: ${tier.unit_price}`).join("\n");
}

/**
 * Parses the admin text format. Accepts "50: 750", "50 = 750", "50+ 750" and
 * thousands separators; returns the lines it could not read so the form can
 * say which one is wrong.
 */
export function parseTierText(text: string): { tiers: PriceTier[]; invalid: string[] } {
  const parsed: PriceTier[] = [];
  const invalid: string[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.replace(/,/g, "").match(/^(\d+)\s*\+?\s*[:=\s]\s*(?:KES\s*)?(\d+)$/i);
    if (match) parsed.push({ min_qty: Number(match[1]), unit_price: Number(match[2]) });
    else invalid.push(trimmed);
  }
  return { tiers: normalizeTiers(parsed), invalid };
}
