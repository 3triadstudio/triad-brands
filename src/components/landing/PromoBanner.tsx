import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { StartProjectDialog } from "@/components/StartProjectDialog";
import { AccentStop } from "@/components/AccentStop";
import { useProducts } from "@/lib/storefront";
import { optimizeImageUrl } from "@/lib/utils";

export function PromoBanner({
  content = {},
  design = {},
}: {
  content?: Record<string, string>;
  design?: CSSProperties;
}) {
  const { data: products } = useProducts();
  // The offer card shows a real product photo: the first featured one with an
  // image, else any product with an image.
  const withImage = (products ?? []).filter((product) => product.images?.[0] || product.image_url);
  const pick = withImage.find((product) => product.featured) ?? withImage[0];
  const image = pick ? pick.images?.[0] || pick.image_url : null;

  return (
    <section className="px-3 pt-20 md:px-6 md:pt-28" data-cms-block="promo" style={design}>
      <div className="stone-panel mx-auto grid max-w-[1400px] items-center gap-10 overflow-hidden px-6 py-10 sm:px-10 md:grid-cols-[1.1fr_1fr] md:px-14 md:py-14">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-accent" data-cms-field="promo.eyebrow">
            {content["promo.eyebrow"] ?? "Bulk order offer"}
          </p>
          <h2
            className="display mt-3 text-[clamp(1.8rem,3.6vw,2.9rem)]"
            data-cms-field="promo.heading"
          >
            <AccentStop
              text={
                content["promo.heading"] ??
                "Bundle event branding and corporate gifts, save up to 15%"
              }
            />
          </h2>
          <p
            className="mt-4 max-w-lg leading-relaxed text-muted-foreground"
            data-cms-field="promo.body"
          >
            {content["promo.body"] ??
              "Put branded apparel, event gear and gifting through one production run and we price the whole bundle together, with a single delivery."}
          </p>
          <StartProjectDialog className="group mt-8 inline-flex items-center gap-1.5 focus-visible:outline-none">
            <>
              <span
                className="pill min-h-12 border-foreground bg-foreground px-6 font-semibold text-background group-hover:border-accent group-hover:bg-accent"
                data-cms-field="promo.cta_label"
              >
                {content["promo.cta_label"] ?? "Get a bulk estimate"}
              </span>
              <span className="icon-btn h-12 w-12 border-foreground bg-foreground text-background group-hover:border-accent group-hover:bg-accent">
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </span>
            </>
          </StartProjectDialog>
        </div>

        {/* A stacked offer card: two paper layers behind a white card. */}
        <div className="relative mx-auto w-full max-w-md pt-6" aria-hidden="true">
          <div className="absolute inset-x-10 top-0 h-16 rounded-[var(--radius)] bg-card/50" />
          <div className="absolute inset-x-5 top-3 h-16 rounded-[var(--radius)] bg-card/75" />
          <div className="relative grid grid-cols-[1.15fr_1fr] gap-4 rounded-[var(--radius)] bg-card p-2 shadow-[0_18px_40px_-30px_color-mix(in_oklab,var(--foreground)_50%,transparent)]">
            <div className="aspect-[4/5] overflow-hidden rounded-[calc(var(--radius)-0.375rem)] bg-muted">
              {image ? (
                <img
                  src={optimizeImageUrl(image, 420, 65)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={420}
                  height={525}
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <div className="flex flex-col justify-between py-3 pr-3">
              <p className="display text-4xl md:text-5xl" data-cms-field="promo.stat">
                {content["promo.stat"] ?? "15%"}
              </p>
              <p className="text-sm leading-snug text-muted-foreground">
                <span data-cms-field="promo.stat_label">
                  {content["promo.stat_label"] ?? "Bundle saving"}
                </span>
                <br />
                <span className="text-foreground">Apparel · Events · Gifts</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
