-- Per-product configurator options. NULL means "use the storefront default
-- for this kind of product" (sizes for apparel, the standard colour set for
-- everything); an empty array hides that picker for the product.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS size_options text[],
  ADD COLUMN IF NOT EXISTS color_options text[];
