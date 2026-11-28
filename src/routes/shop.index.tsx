import { createFileRoute } from "@tanstack/react-router";
import { legacyBlocks, usePublishedPage } from "@/lib/storefront";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { pageCopy, pageSeo } from "@/lib/seo";
import { AccentStop } from "@/components/AccentStop";

export const Route = createFileRoute("/shop/")({
  component: ShopIndex,
  head: () => pageSeo(pageCopy.shop),
});

const DEFAULT_INTRO = {
  eyebrow: "Browse the catalog",
  heading: "Branded merchandise, made to order.",
  body: "Live pricing on branded apparel, drinkware, event gear and corporate gifts. Add what fits your brief to your quote list, or send us a spec and we will quote the custom version — branding, sizing and delivery included.",
};

function ShopIndex() {
  // The published "shop" document only supplies the intro copy; the catalog
  // itself always renders, so /shop keeps search, filters and add-to-cart.
  const { data: pageDocument, isPending } = usePublishedPage("shop");
  const intro = legacyBlocks(pageDocument).find((block) => block.id === "shop_intro");
  const content = (intro?.content ?? {}) as Record<string, string | undefined>;
  const eyebrow = content["eyebrow"] || DEFAULT_INTRO.eyebrow;
  const heading = content["heading"] || DEFAULT_INTRO.heading;
  const body = content["body"] || DEFAULT_INTRO.body;

  return (
    <>
      {intro?.visible === false ? (
        <h1 className="sr-only">Shop</h1>
      ) : (
        <section
          className="mx-auto max-w-[1400px] px-6 pb-10 pt-14 text-center md:px-12 md:pb-14 md:pt-20"
          data-cms-block="shop_intro"
        >
          {/* Keep the default copy's box while the document loads, then fade the
              CMS copy in, so the catalog below doesn't jump. */}
          <div
            className={`transition-opacity duration-300 ${isPending ? "opacity-0" : "opacity-100"}`}
          >
            <p
              className="inline-flex rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground"
              data-cms-field="eyebrow"
            >
              {eyebrow}
            </p>
            <h1
              className="display mx-auto mt-6 max-w-4xl text-balance break-words text-[clamp(2.3rem,5.6vw,4.5rem)]"
              data-cms-field="heading"
            >
              <AccentStop text={heading} />
            </h1>
            <p
              className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground"
              data-cms-field="body"
            >
              {body}
            </p>
          </div>
        </section>
      )}

      <ShopCatalog blockId="shop_products" />
    </>
  );
}
