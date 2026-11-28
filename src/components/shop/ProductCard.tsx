import { Link } from "@tanstack/react-router";
import { Check, Eye, ShoppingBag } from "lucide-react";
import { effectivePrice, formatKES } from "@/lib/catalog-data";
import { cn, optimizeImageUrl, responsiveImageSrcSet } from "@/lib/utils";
import type { ShopProduct } from "@/components/shop/ShopCatalog";

/**
 * The storefront product card: a white card holding a framed photo, the title,
 * a two-line description and a footer with the price pill and icon actions.
 * Used by the home page selection, /shop and the category pages.
 */
export function ProductCard({
  product,
  isAdded = false,
  onAdd,
  onQuickView,
  priority = false,
}: {
  product: ShopProduct;
  isAdded?: boolean;
  onAdd?: (product: ShopProduct) => void;
  onQuickView?: (product: ShopProduct) => void;
  priority?: boolean;
}) {
  const image = product.images?.[0] || product.image_url;
  const price = effectivePrice(product);
  const onSale = price < product.price_from;
  const badge = product.badges?.[0] || (onSale ? "Sale" : "");

  return (
    <article className="group relative flex min-w-0 flex-col rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-2 transition-[border-color,box-shadow] duration-300 hover:border-foreground/20 hover:shadow-[0_18px_40px_-28px_color-mix(in_oklab,var(--foreground)_45%,transparent)]">
      <div className="relative overflow-hidden rounded-[var(--radius)] bg-muted">
        {badge ? (
          <span className="absolute left-3 top-3 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-card/95 px-3 py-1 text-xs font-medium text-foreground">
            {badge}
          </span>
        ) : null}
        {image ? (
          <img
            src={optimizeImageUrl(image, 640, 70)}
            srcSet={responsiveImageSrcSet(image, [360, 480, 640], 70)}
            sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw"
            alt=""
            width={640}
            height={520}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="aspect-[5/4] h-auto w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex aspect-[5/4] items-center justify-center text-sm text-muted-foreground">
            Photo coming soon
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <p className="truncate text-xs font-medium text-muted-foreground">{product.category}</p>
        <h3 className="mt-1 break-words text-lg font-semibold leading-snug tracking-tight">
          {/* The title link covers the whole card, so the photo and copy open
              the product too; the action buttons sit above it. */}
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            className="after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
          >
            {product.title}
          </Link>
        </h3>
        {product.subtitle || product.description ? (
          <p className="mt-1.5 line-clamp-2 break-words text-sm leading-relaxed text-muted-foreground">
            {product.subtitle || product.description}
          </p>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <p className="inline-flex min-w-0 items-baseline gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-semibold transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-background">
            <span className="text-xs font-normal opacity-70">From</span>
            <span className="truncate">{formatKES(price)}</span>
            {onSale ? (
              <>
                <span className="sr-only">, was </span>
                <span className="text-xs font-normal line-through opacity-60">
                  {formatKES(product.price_from)}
                </span>
              </>
            ) : null}
          </p>
          <div className="relative z-10 flex shrink-0 items-center gap-1.5">
            {onQuickView ? (
              <button
                type="button"
                onClick={() => onQuickView(product)}
                aria-label={`Quick view: ${product.title}`}
                className="icon-btn hover:border-foreground"
              >
                <Eye className="h-4 w-4" />
              </button>
            ) : null}
            {onAdd ? (
              <button
                type="button"
                onClick={() => onAdd(product)}
                aria-label={
                  isAdded
                    ? `Add another ${product.title} to your quote list`
                    : `Add ${product.title} to your quote list`
                }
                className={cn(
                  "icon-btn",
                  isAdded
                    ? "border-transparent bg-foreground text-background"
                    : "hover:border-accent hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {isAdded ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Loading placeholder with the same footprint as {@link ProductCard}. */
export function ProductCardSkeleton() {
  return (
    <div
      className="rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-2"
      aria-hidden="true"
    >
      <div className="aspect-[5/4] animate-pulse rounded-[var(--radius)] bg-muted" />
      <div className="px-3 pb-3 pt-4">
        <div className="h-3 w-20 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-full animate-pulse rounded bg-muted" />
        <div className="mt-6 flex items-center justify-between">
          <div className="h-8 w-28 animate-pulse rounded-lg bg-muted" />
          <div className="h-11 w-24 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
