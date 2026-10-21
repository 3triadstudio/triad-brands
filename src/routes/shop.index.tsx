import { createFileRoute } from "@tanstack/react-router";
import { legacyBlocks, usePublishedPage } from "@/lib/storefront";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { pageCopy, pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/shop/")({
  component: ShopIndex,
  head: () => pageSeo(pageCopy.shop),
});

const DEFAULT_INTRO = {
  eyebrow: "Browse the catalog",
  heading: "Branded merchandise, made to order.",
  body: "Live pricing on branded apparel, drinkware, event gear and corporate gifts. Add what fits your brief to the cart, or send us a spec and we will quote the custom version — branding, sizing and delivery included.",
};

/** Splits a trailing full stop off so it can be drawn in the accent colour. */
function splitTrailingStop(heading: string) {
  return heading.endsWith(".") ? [heading.slice(0, -1), "."] : [heading, ""];
}

function ShopIndex() {
  // The published "shop" document only supplies the intro copy; the catalog
  // itself always renders, so /shop keeps search, filters and add-to-cart.
  const { data: pageDocument, isPending } = usePublishedPage("shop");
  const intro = legacyBlocks(pageDocument).find((block) => block.id === "shop_intro");
  const content = (intro?.content ?? {}) as Record<string, string | undefined>;
  const eyebrow = content["eyebrow"] || DEFAULT_INTRO.eyebrow;
  const heading = content["heading"] || DEFAULT_INTRO.heading;
  const body = content["body"] || DEFAULT_INTRO.body;
  const [headingText, headingStop] = splitTrailingStop(heading);

  return (
    <>
      {intro?.visible === false ? (
        <h1 className="sr-only">Shop</h1>
      ) : (
        <section
          className="mx-auto max-w-[1400px] px-6 pb-14 pt-16 md:px-12 md:pb-20 md:pt-24"
          data-cms-block="shop_intro"
        >
          {/* Keep the default copy's box while the document loads, then fade the
              CMS copy in, so the catalog below doesn't jump. */}
          <div
            className={`transition-opacity duration-300 ${isPending ? "opacity-0" : "opacity-100"}`}
          >
            <p className="label-mono text-accent" data-cms-field="eyebrow">
              {eyebrow}
            </p>
            <div className="mt-6 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="min-w-0">
                <h1
                  className="display max-w-4xl break-words text-[clamp(2.4rem,7vw,6rem)]"
                  data-cms-field="heading"
                >
                  {headingText}
                  {headingStop ? <span className="text-amber">{headingStop}</span> : null}
                </h1>
                <p
                  className="mt-8 max-w-2xl text-lg leading-relaxed text-muted-foreground"
                  data-cms-field="body"
                >
                  {body}
                </p>
              </div>
              <div className="label-mono flex shrink-0 items-center gap-2 text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live catalog
              </div>
            </div>
          </div>
        </section>
      )}

      <ShopCatalog blockId="shop_products" />
    </>
  );
}
