import type { CSSProperties } from "react";
import { ShopCatalog } from "@/components/shop/ShopCatalog";

/**
 * Home page product selection: a centred heading, category tabs and six
 * products (featured first), with the same quick view and add-to-quote
 * actions as /shop and a link through to the full catalog.
 */
export function FeaturedSolutions({
  content = {},
  design = {},
}: {
  content?: Record<string, string>;
  design?: CSSProperties;
}) {
  return (
    <div className="pt-20 md:pt-28" data-cms-block="featured">
      <ShopCatalog
        variant="featured"
        limit={6}
        heading={content["featured.heading"] ?? "Popular branded products"}
        body={
          content["featured.body"] ??
          "Live pricing on the pieces teams order most. Add what fits to your quote list, or open one to choose sizes and colours."
        }
        style={design}
      />
    </div>
  );
}
