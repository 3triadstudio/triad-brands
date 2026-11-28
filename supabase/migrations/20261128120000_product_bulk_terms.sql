-- Bulk-order terms per product: minimum order, turnaround and quantity price
-- breaks. All three are optional; a NULL value hides that line on the product
-- page, so applying this migration changes nothing visible until an admin
-- fills them in under Admin -> Catalog.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS min_order_qty integer
    CHECK (min_order_qty IS NULL OR min_order_qty BETWEEN 1 AND 100000),
  -- Free text so it can say "5-7 working days" or "Same week".
  ADD COLUMN IF NOT EXISTS lead_time text
    CHECK (lead_time IS NULL OR char_length(btrim(lead_time)) BETWEEN 1 AND 80),
  -- [{"min_qty": 50, "unit_price": 750}, ...] in KES, one entry per break.
  ADD COLUMN IF NOT EXISTS price_tiers jsonb
    CHECK (price_tiers IS NULL OR jsonb_typeof(price_tiers) = 'array');
