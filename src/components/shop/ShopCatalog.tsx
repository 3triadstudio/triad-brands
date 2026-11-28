import { useMemo, useState, type CSSProperties } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  Send,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { addToCart, useCart, type CartItem } from "@/lib/cart";
import { effectivePrice, formatKES } from "@/lib/catalog-data";
import { colorOptions, sizeOptions, swatchFor } from "@/lib/product-options";
import {
  logClick,
  logWhatsappLead,
  settleBeforeLeaving,
  useProducts,
  useSiteSettings,
  waLink,
} from "@/lib/storefront";
import { cn, optimizeImageUrl } from "@/lib/utils";
import { AccentStop } from "@/components/AccentStop";
import { ProductCard, ProductCardSkeleton } from "@/components/shop/ProductCard";
import { StartProjectDialog } from "@/components/StartProjectDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ShopProduct = NonNullable<ReturnType<typeof useProducts>["data"]>[number];

type SortKey = "featured" | "price-asc" | "price-desc" | "newest";

const SORT_LABELS: Record<SortKey, string> = {
  featured: "Featured",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  newest: "Newest",
};

function isOnSale(product: ShopProduct) {
  return effectivePrice(product) < product.price_from;
}

/** `created_at` comes back from `select("*")` but isn't on the DbProduct type. */
function createdAt(product: ShopProduct) {
  const value = (product as { created_at?: unknown }).created_at;
  return typeof value === "string" ? value : null;
}

function sortProducts(products: ShopProduct[], sort: SortKey) {
  const list = [...products];
  switch (sort) {
    case "price-asc":
      return list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    case "price-desc":
      return list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    case "newest":
      return list.sort((a, b) => {
        const aDate = createdAt(a);
        const bDate = createdAt(b);
        if (aDate && bDate && aDate !== bDate) return bDate.localeCompare(aDate);
        return b.sort_order - a.sort_order;
      });
    case "featured":
    default:
      // Featured products first; otherwise keep the admin's sort order.
      return list.sort(
        (a, b) => Number(b.featured) - Number(a.featured) || a.sort_order - b.sort_order,
      );
  }
}

function cartLine(
  product: ShopProduct,
  options: {
    quantity?: number;
    size?: string | undefined;
    color?: string | undefined;
    notes?: string;
  } = {},
): CartItem {
  return {
    id: product.id,
    title: product.title,
    from: effectivePrice(product),
    ...(options.quantity ? { quantity: options.quantity } : {}),
    ...(options.size ? { size: options.size } : {}),
    ...(options.color ? { color: options.color } : {}),
    ...(options.notes ? { notes: options.notes } : {}),
  };
}

function addLineToCart(item: CartItem) {
  addToCart(item);
  const quantity = item.quantity ?? 1;
  toast.success(`Added ${quantity > 1 ? `${quantity} × ` : ""}${item.title} to your quote list`);
}

/** Price with the struck-through list price when the product is on sale. */
export function ProductPrice({
  product,
  quantity = 1,
  className = "mt-1 text-lg font-semibold",
}: {
  product: { price_from: number; sale_price?: number | null };
  quantity?: number;
  className?: string;
}) {
  const price = effectivePrice(product);
  const onSale = price < product.price_from;
  return (
    <p className={className}>
      {formatKES(price * quantity)}
      {onSale ? (
        <>
          <span className="sr-only">, was </span>
          <span className="ml-2 text-sm font-normal text-muted-foreground line-through">
            {formatKES(product.price_from * quantity)}
          </span>
        </>
      ) : null}
    </p>
  );
}

/**
 * The working storefront catalog: search, category filter, sort, product grid,
 * quick view and add-to-cart / order dialogs. Used by /shop and by published
 * pages that contain a product block.
 */
export function ShopCatalog({
  heading,
  body,
  blockId,
  style,
  variant = "full",
  limit,
  categoryFilter,
}: {
  heading?: string | undefined;
  body?: string | undefined;
  blockId?: string | undefined;
  style?: CSSProperties | undefined;
  /**
   * "full" is the /shop catalog with search and sort. "featured" is the home
   * page selection: a centred heading, category tabs, featured products first
   * and a link through to the full catalog.
   */
  variant?: "full" | "featured";
  limit?: number | undefined;
  /** Restricts the catalog to these categories (lower-cased), e.g. on /category. */
  categoryFilter?: Set<string> | undefined;
}) {
  const { data: allProducts, isPending, isError, refetch } = useProducts();
  const { data: settings } = useSiteSettings();
  const cartItems = useCart();
  // The header's search box and category links land on /shop?q=…&category=….
  const initialSearch = useRouterState({
    select: (state) => state.location.search as Record<string, unknown>,
  });
  const [activeCategory, setActiveCategory] = useState(() =>
    typeof initialSearch["category"] === "string" && variant === "full"
      ? initialSearch["category"]
      : "All",
  );
  const [query, setQuery] = useState(() =>
    typeof initialSearch["q"] === "string" && variant === "full" ? initialSearch["q"] : "",
  );
  const [sort, setSort] = useState<SortKey>("featured");
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [orderingProduct, setOrderingProduct] = useState<ShopProduct | null>(null);
  const whatsappNumber = settings?.contacts?.whatsapp;
  const isFeatured = variant === "featured";

  const products = useMemo(
    () =>
      categoryFilter
        ? (allProducts ?? []).filter((product) =>
            categoryFilter.has(product.category.trim().toLowerCase()),
          )
        : allProducts,
    [allProducts, categoryFilter],
  );

  const categories = useMemo(
    () => ["All", ...new Set((products ?? []).map((product) => product.category).filter(Boolean))],
    [products],
  );
  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = (products ?? []).filter((product) => {
      const matchesCategory =
        activeCategory === "All" ||
        product.category.trim().toLowerCase() === activeCategory.trim().toLowerCase();
      const searchable =
        `${product.title} ${product.subtitle} ${product.category} ${product.sku}`.toLowerCase();
      return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
    const sorted = sortProducts(filtered, sort);
    return limit ? sorted.slice(0, limit) : sorted;
  }, [activeCategory, limit, products, query, sort]);

  const hasFilters = activeCategory !== "All" || query.trim() !== "";
  const clearFilters = () => {
    setActiveCategory("All");
    setQuery("");
  };

  /** Products with nothing to configure go straight into the quote list. */
  const startAdd = (product: ShopProduct) => {
    if (sizeOptions(product).length || colorOptions(product).length) {
      setOrderingProduct(product);
    } else {
      addLineToCart(cartLine(product));
    }
  };

  const categoryTabs =
    categories.length > 2 ? (
      <div
        className={cn(
          "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden",
          isFeatured && "sm:justify-center",
        )}
        role="group"
        aria-label="Filter by category"
      >
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setActiveCategory(category)}
            aria-pressed={activeCategory === category}
            className={cn(
              "pill shrink-0 px-5",
              activeCategory === category
                ? "border-foreground bg-foreground text-background"
                : "text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {category}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <section
      className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6 md:px-12 md:pb-28"
      {...(blockId ? { "data-cms-block": blockId } : {})}
      {...(style ? { style } : {})}
    >
      {heading ? (
        <div className={cn("mb-8 md:mb-10", isFeatured && "text-center")}>
          <h2
            className="display break-words text-[clamp(1.9rem,4vw,3rem)]"
            data-cms-field="heading"
          >
            <AccentStop text={heading} />
          </h2>
          {body ? (
            <p
              className={cn(
                "mt-4 max-w-2xl leading-relaxed text-muted-foreground",
                isFeatured && "mx-auto",
              )}
            >
              {body}
            </p>
          ) : null}
        </div>
      ) : null}

      {isFeatured ? (
        <div className="mb-8 md:mb-10">{categoryTabs}</div>
      ) : (
        <div className="mb-8 flex flex-col gap-4 md:mb-10">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <label className="pill min-w-0 flex-1 justify-start px-4 text-muted-foreground focus-within:border-foreground md:max-w-md">
                <Search className="h-4 w-4 shrink-0" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search products"
                  aria-label="Search products"
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </label>
              <label className="pill min-w-0 justify-start px-4 text-muted-foreground focus-within:border-foreground">
                <span className="shrink-0 text-xs">Sort</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  aria-label="Sort products"
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
                >
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                    <option key={key} value={key}>
                      {SORT_LABELS[key]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="shrink-0 text-sm text-muted-foreground" aria-live="polite">
              {isPending
                ? "Loading catalog…"
                : `${visible.length} ${visible.length === 1 ? "product" : "products"}`}
            </p>
          </div>
          {categoryTabs}
        </div>
      )}

      {isError ? (
        <div className="stone-panel px-6 py-12 text-center">
          <p className="text-muted-foreground">We couldn’t load the catalog right now.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="pill mt-4 hover:border-foreground"
          >
            Try again
          </button>
        </div>
      ) : isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: limit ?? 6 }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      ) : visible.length ? (
        <div
          className={cn(
            "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3",
            // Phones get four on the home page; the rest are one tap away.
            isFeatured && "max-sm:[&>*:nth-child(n+5)]:hidden",
          )}
        >
          {visible.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              priority={index < 3}
              isAdded={cartItems.some((item) => item.id === product.id)}
              onAdd={startAdd}
              onQuickView={setSelectedProduct}
            />
          ))}
        </div>
      ) : hasFilters ? (
        <div className="stone-panel flex flex-col items-center px-4 py-16 text-center">
          <p className="text-muted-foreground">
            No products match your search. Try a different category or keyword.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="pill mt-5 hover:border-foreground"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="stone-panel flex flex-col items-center px-4 py-16 text-center">
          <p className="text-muted-foreground">
            Nothing is listed yet — tell us what you need and we will quote it.
          </p>
          <StartProjectDialog className="pill mt-5 border-foreground bg-foreground text-background">
            Request a quote
          </StartProjectDialog>
        </div>
      )}

      {isFeatured && visible.length ? (
        <div className="mt-10 flex justify-center">
          <Link
            to="/shop"
            className="group inline-flex items-center gap-1.5 rounded-full text-sm font-medium focus-visible:outline-none"
          >
            <span className="pill border-foreground bg-foreground text-background group-hover:bg-accent group-hover:border-accent">
              View all products
            </span>
            <span className="icon-btn border-foreground bg-foreground text-background group-hover:bg-accent group-hover:border-accent">
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      ) : null}
      {selectedProduct ? (
        <ProductQuickViewDialog
          product={selectedProduct}
          open
          onOpenChange={(open) => {
            if (!open) setSelectedProduct(null);
          }}
          onAdd={(product) => {
            setSelectedProduct(null);
            startAdd(product);
          }}
        />
      ) : null}
      {orderingProduct ? (
        <ProductOrderDialog
          whatsappNumber={whatsappNumber}
          product={orderingProduct}
          open
          onOpenChange={(open) => {
            if (!open) setOrderingProduct(null);
          }}
        />
      ) : null}
    </section>
  );
}

function ProductQuickViewDialog({
  product,
  open,
  onOpenChange,
  onAdd,
}: {
  product: ShopProduct;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (product: ShopProduct) => void;
}) {
  const image = product.images?.[0] || product.image_url;
  const sizes = sizeOptions(product);
  const colors = colorOptions(product);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto border-0 bg-background p-0">
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="min-w-0 p-2">
            {image ? (
              <img
                src={optimizeImageUrl(image, 900)}
                alt={product.title}
                className="aspect-square h-auto max-h-[50vh] w-full rounded-[var(--radius)] bg-muted object-cover md:max-h-none"
              />
            ) : (
              <div className="flex aspect-square items-center justify-center rounded-[var(--radius)] bg-muted text-muted-foreground">
                Photo coming soon
              </div>
            )}
          </div>
          <div className="min-w-0 p-6 md:p-8">
            <DialogHeader className="mb-5 text-left">
              <p className="label-mono text-accent">{product.category}</p>
              <DialogTitle className="mt-2 break-words text-2xl font-semibold">
                {product.title}
              </DialogTitle>
              <DialogDescription className="mt-2 break-words text-base leading-relaxed text-muted-foreground">
                {product.subtitle || product.description}
              </DialogDescription>
            </DialogHeader>

            <div>
              <p className="label-mono text-muted-foreground">From</p>
              <ProductPrice product={product} className="mt-2 text-2xl font-semibold" />
              <p className="mt-2 text-sm text-muted-foreground">
                {product.stock_quantity > 0
                  ? `${product.stock_quantity} in stock`
                  : "Made to order"}
              </p>
            </div>

            {sizes.length || colors.length ? (
              <div className="mt-6 space-y-4 border-t border-border pt-4">
                {sizes.length ? (
                  <div>
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
                      Sizes
                    </p>
                    <p className="mt-1 break-words text-sm">{sizes.join(", ")}</p>
                  </div>
                ) : null}
                {colors.length ? (
                  <div>
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
                      Colours
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {colors.map((option) => (
                        <li
                          key={option}
                          className="inline-flex max-w-full items-center gap-1.5 text-sm"
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                            style={{ background: swatchFor(option) ?? "var(--muted)" }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{option}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onAdd(product)}
                className="pill border-foreground bg-foreground text-background hover:border-accent hover:bg-accent"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to quote
              </button>
              <StartProjectDialog
                quoteItems={[cartLine(product)]}
                className="pill hover:border-foreground"
              >
                Request a quote
              </StartProjectDialog>
              <Link
                to="/product/$id"
                params={{ id: product.id }}
                onClick={() => onOpenChange(false)}
                className="pill border-transparent bg-transparent text-muted-foreground hover:text-foreground"
              >
                View details
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProductOrderDialog({
  product,
  whatsappNumber,
  open,
  onOpenChange,
}: {
  product: ShopProduct;
  whatsappNumber: string | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const maxQuantity = product.stock_quantity > 0 ? product.stock_quantity : 999;
  const sizes = sizeOptions(product);
  const colors = colorOptions(product);
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState<string | undefined>(sizes[1] ?? sizes[0]);
  const [color, setColor] = useState<string | undefined>(colors[0]);
  const [notes, setNotes] = useState("");

  const line = () => cartLine(product, { quantity, size, color, notes: notes.trim() });

  const addToCartAndClose = () => {
    addLineToCart(line());
    onOpenChange(false);
  };

  const [sending, setSending] = useState(false);
  const orderViaWhatsApp = async () => {
    if (sending) return;
    setSending(true);
    const message = [
      product.whatsapp_payload || "Hello Triad Brands, I'd like to order a product.",
      `Product: ${product.title}`,
      `Quantity: ${quantity}`,
      size ? `Size: ${size}` : null,
      color ? `Color: ${color}` : null,
      `Special requests: ${notes.trim() || "None"}`,
      `Price estimate: From ${formatKES(effectivePrice(product) * quantity)}`,
    ]
      .filter(Boolean)
      .join("\n");
    // Record the order so it reaches the admin lead inbox; the wait is capped.
    await settleBeforeLeaving([
      logClick({
        kind: "whatsapp",
        label: product.title,
        category: product.category,
        product_id: product.id,
      }),
      logWhatsappLead({
        phone: "",
        message,
        product_id: product.id,
        product_title: product.title,
      }),
    ]);
    window.location.assign(waLink(whatsappNumber, message));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="break-words">Configure {product.title}</DialogTitle>
          <DialogDescription>
            Choose your options, then add it to your quote list or order on WhatsApp.
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-5">
          <div>
            <label htmlFor={`qty-${product.id}`} className="label-mono block text-sm font-semibold">
              Quantity
            </label>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                disabled={quantity === 1}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border hover:bg-muted disabled:opacity-50"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <input
                id={`qty-${product.id}`}
                type="number"
                min={1}
                max={maxQuantity}
                value={quantity}
                onChange={(event) =>
                  setQuantity(
                    Math.min(
                      maxQuantity,
                      Math.max(1, Number.parseInt(event.target.value, 10) || 1),
                    ),
                  )
                }
                className="h-10 w-20 rounded-md border border-border bg-background text-center text-sm outline-none focus:ring-2 focus:ring-accent/50"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((current) => Math.min(maxQuantity, current + 1))}
                disabled={quantity >= maxQuantity}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border hover:bg-muted disabled:opacity-50"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            </div>
          </div>

          {sizes.length ? (
            <div>
              <p className="label-mono block text-sm font-semibold">Size</p>
              <div
                className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
                role="radiogroup"
                aria-label="Size"
              >
                {sizes.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={size === option}
                    onClick={() => setSize(option)}
                    className={`min-w-0 truncate rounded-full border px-3 py-2 text-sm font-medium transition-all ${
                      size === option
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-background hover:border-accent/50"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {colors.length ? (
            <div>
              <p className="label-mono block text-sm font-semibold">
                Color <span className="normal-case tracking-normal">· {color}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
                {colors.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={color === option}
                    onClick={() => setColor(option)}
                    title={option}
                    className={`inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm font-medium transition-all ${
                      color === option
                        ? "border-accent ring-2 ring-accent/25"
                        : "border-border bg-background hover:border-accent/50"
                    }`}
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                      style={{ background: swatchFor(option) ?? "var(--muted)" }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{option}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor={`notes-${product.id}`}
              className="label-mono block text-sm font-semibold"
            >
              Special requests
            </label>
            <textarea
              id={`notes-${product.id}`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Branding method, artwork, delivery date, anything else we should know"
              rows={3}
              className="mt-3 w-full rounded-md border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent/50"
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <p className="label-mono text-muted-foreground">Estimate from</p>
            <ProductPrice product={product} quantity={quantity} className="text-lg font-semibold" />
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={addToCartAndClose}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-foreground py-3.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              <ShoppingBag className="h-4 w-4" />
              Add to quote
            </button>
            <button
              type="button"
              onClick={() => void orderViaWhatsApp()}
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent py-3.5 text-sm font-semibold text-accent-foreground transition-all disabled:opacity-70"
            >
              Order on WhatsApp
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
