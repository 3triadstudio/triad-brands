-- Product categories become managed content.
--
-- The four categories (apparel, drinkware, event, promo) used to be hard-coded
-- in src/lib/catalog-data.ts. This table lets the admin add, rename, reorder
-- and illustrate them; the home category grid, the category pages, the shop
-- filters and the product form all read from it. Until this migration runs the
-- site keeps showing the built-in four, so applying it changes nothing visible.

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  -- One line on the category card.
  blurb text NOT NULL DEFAULT '' CHECK (char_length(blurb) <= 160),
  -- Category page intro, also its meta description.
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 400),
  image_url text CHECK (image_url IS NULL OR char_length(image_url) <= 600),
  icon_key text NOT NULL DEFAULT 'gift' CHECK (char_length(icon_key) <= 40),
  -- Other names products may be filed under ("Apparel" for "Apparel &
  -- Wearables"), matched case-insensitively against products.category.
  aliases text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS categories_updated_at ON public.categories;
CREATE TRIGGER categories_updated_at
BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Visible categories are public" ON public.categories;
CREATE POLICY "Visible categories are public"
ON public.categories FOR SELECT TO anon, authenticated
USING (active);
DROP POLICY IF EXISTS "Catalog managers read all categories" ON public.categories;
CREATE POLICY "Catalog managers read all categories"
ON public.categories FOR SELECT TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'catalog')));
DROP POLICY IF EXISTS "Catalog managers manage categories" ON public.categories;
CREATE POLICY "Catalog managers manage categories"
ON public.categories FOR ALL TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'catalog')))
WITH CHECK ((SELECT public.has_capability(auth.uid(), 'catalog')));
-- Live sync: the storefront and the admin refetch the moment a category changes.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'categories'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
  END IF;
END $$;
-- The built-in four, with the copy they already had. Images stay NULL so the
-- site keeps its bundled photos until an admin uploads replacements.
INSERT INTO public.categories (slug, name, blurb, description, icon_key, aliases, sort_order)
VALUES
  (
    'apparel',
    'Apparel & Wearables',
    'Polos, T-shirts, hoodies and caps',
    'Custom branded apparel in Nairobi: embroidered polos, printed T-shirts, hoodies and caps for teams, events and staff uniforms.',
    'shirt',
    ARRAY['apparel', 'apparel & wearables'],
    0
  ),
  (
    'drinkware',
    'Drinkware & Office',
    'Mugs, flasks, notebooks and pens',
    'Branded drinkware and office essentials: printed mugs, engraved flasks, notebooks and pens for corporate gifting across Kenya.',
    'mug',
    ARRAY['drinkware', 'drinkware & office'],
    1
  ),
  (
    'event',
    'Event & Exhibition',
    'Banners, backdrops, podiums and flags',
    'Event and exhibition branding in Nairobi: pull-up banners, teardrop flags, stage backdrops and branded podiums, printed and delivered on schedule.',
    'flag',
    ARRAY['event', 'event & exhibition', 'conference equipment'],
    2
  ),
  (
    'promo',
    'Promotional Merchandise',
    'Keychains, lanyards and tote bags',
    'Promotional merchandise and corporate giveaways: branded keychains, lanyards, tote bags and gift sets produced in bulk in Nairobi.',
    'gift',
    ARRAY['promo', 'promotional merchandise'],
    3
  )
ON CONFLICT (slug) DO NOTHING;
