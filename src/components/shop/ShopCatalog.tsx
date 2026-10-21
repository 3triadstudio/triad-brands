import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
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
import { optimizeImageUrl } from "@/lib/utils";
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
  toast.success(`Added ${quantity > 1 ? `${quantity} × ` : ""}${item.title} to your cart`);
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
  blockId,
  style,
}: {
  heading?: string | undefined;
  blockId?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const { data: products, isPending, isError, refetch } = useProducts();
  const { data: settings } = useSiteSettings();
  const cartItems = useCart();
  const [activeCategory, setActiveCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("featured");
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [orderingProduct, setOrderingProduct] = useState<ShopProduct | null>(null);
  const whatsappNumber = settings?.contacts?.whatsapp;

  const categories = useMemo(
    () => ["All", ...new Set((products ?? []).map((product) => product.category).filter(Boolean))],
    [products],
  );
  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = (products ?? []).filter((product) => {
      const matchesCategory = activeCategory === "All" || product.category === activeCategory;
      const searchable =
        `${product.title} ${product.subtitle} ${product.category} ${product.sku}`.toLowerCase();
      return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
    return sortProducts(filtered, sort);
  }, [activeCategory, products, query, sort]);

  const hasFilters = activeCategory !== "All" || query.trim() !== "";
  const clearFilters = () => {
    setActiveCategory("All");
    setQuery("");
  };

  /** Products with nothing to configure go straight into the cart. */
  const startAdd = (product: ShopProduct) => {
    if (sizeOptions(product).length || colorOptions(product).length) {
      setOrderingProduct(product);
    } else {
      addLineToCart(cartLine(product));
    }
  };

  return (
    <section
      className="mx-auto max-w-[1400px] px-6 pb-24 md:px-12 md:pb-32"
      {...(blockId ? { "data-cms-block": blockId } : {})}
      {...(style ? { style } : {})}
    >
      {heading ? (
        <h2
          className="display mb-10 break-words text-[clamp(2rem,5vw,4rem)]"
          data-cms-field="heading"
        >
          {heading}
          <span className="text-accent">.</span>
        </h2>
      ) : null}

      <div className="mb-10 flex flex-col gap-4 border-y border-border py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="label-mono text-muted-foreground" aria-live="polite">
            {isPending
              ? "Loading catalog…"
              : `${visible.length} ${visible.length === 1 ? "item" : "items"}`}
          </p>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex min-w-0 items-center gap-2 rounded-full border border-border px-4 py-2 text-muted-foreground focus-within:border-foreground sm:w-72">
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
            <label className="flex min-w-0 items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground focus-within:border-foreground">
              <span className="label-mono shrink-0">Sort</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                aria-label="Sort products"
                className="min-w-0 flex-1 bg-transparent text-foreground outline-none"
              >
                {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                  <option key={key} value={key}>
                    {SORT_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {categories.length > 1 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                aria-pressed={activeCategory === category}
                className={`label-mono max-w-full truncate rounded-full border px-4 py-2 transition-colors ${
                  activeCategory === category
                    ? "border-transparent bg-foreground text-background"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {isError ? (
        <div className="rounded-[var(--radius)] border border-border bg-muted/40 px-6 py-12 text-center">
          <p className="text-muted-foreground">We couldn’t load the catalog right now.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="label-mono mt-4 text-accent underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : isPending ? (
        <div
          className="grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2 xl:grid-cols-3"
          aria-hidden="true"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="min-w-0">
              <div className="h-80 animate-pulse rounded-[var(--radius)] bg-muted" />
              <div className="mt-5 h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="mt-4 h-6 w-3/4 animate-pulse rounded bg-muted" />
              <div className="mt-3 h-4 w-full animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((product) => {
            const image = product.images?.[0] || product.image_url;
            const isAdded = cartItems.some((item) => item.id === product.id);
            return (
              <article key={product.id} className="group flex min-w-0 flex-col">
                <Link
                  to="/product/$id"
                  params={{ id: product.id }}
                  className="block"
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <div className="relative overflow-hidden rounded-[var(--radius)] bg-muted">
                    {product.badges?.[0] || isOnSale(product) ? (
                      <span className="label-mono absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] truncate rounded-full bg-accent px-3 py-1.5 text-xs text-accent-foreground">
                        {product.badges?.[0] || "Sale"}
                      </span>
                    ) : null}
                    {image ? (
                      <img
                        src={optimizeImageUrl(image, 640)}
                        alt=""
                        width={640}
                        height={320}
                        loading="lazy"
                        className="h-80 w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-80 items-center justify-center text-muted-foreground">
                        No image available
                      </div>
                    )}
                  </div>
                </Link>
                <div className="mt-5 flex flex-1 flex-col">
                  <p className="label-mono truncate text-accent">{product.category}</p>
                  <Link to="/product/$id" params={{ id: product.id }}>
                    <h3 className="mt-3 break-words text-xl font-medium leading-snug tracking-tight transition-colors group-hover:text-accent">
                      {product.title}
                    </h3>
                  </Link>
                  <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">
                    {product.subtitle || product.description}
                  </p>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-6">
                    <div className="min-w-0">
                      <p className="label-mono text-muted-foreground">From</p>
                      <ProductPrice product={product} />
                    </div>
                    <button
                      type="button"
                      onClick={() => startAdd(product)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${
                        isAdded
                          ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700"
                          : "border-border hover:border-accent hover:text-accent"
                      }`}
                    >
                      {isAdded ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <ShoppingBag className="h-3.5 w-3.5" />
                      )}
                      {isAdded ? "Add another" : "Add to cart"}
                    </button>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="label-mono inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-accent"
                    >
                      Quick view <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      to="/product/$id"
                      params={{ id: product.id }}
                      className="label-mono inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-accent"
                    >
                      View details <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : hasFilters ? (
        <div className="flex flex-col items-center px-4 py-16 text-center">
          <p className="text-muted-foreground">
            No products match your search. Try a different category or keyword.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex items-center justify-center rounded-full border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center px-4 py-16 text-center">
          <p className="text-muted-foreground">
            Nothing is listed yet — tell us what you need and we will quote it.
          </p>
          <StartProjectDialog className="mt-5 inline-flex items-center justify-center rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background">
            Request a quote
          </StartProjectDialog>
        </div>
      )}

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
          <div className="min-w-0 bg-muted">
            {image ? (
              <img
                src={optimizeImageUrl(image, 900)}
                alt={product.title}
                className="h-full max-h-[50vh] min-h-[240px] w-full object-cover md:max-h-none md:min-h-[280px]"
              />
            ) : (
              <div className="flex h-full min-h-[240px] items-center justify-center text-muted-foreground">
                No image available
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

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="label-mono text-muted-foreground">From</p>
                <ProductPrice product={product} className="mt-2 text-2xl font-semibold" />
              </div>
              <span className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground">
                {product.stock_quantity > 0
                  ? `${product.stock_quantity} in stock`
                  : "Made to order"}
              </span>
            </div>

            {sizes.length || colors.length ? (
              <div className="mt-6 space-y-4 rounded-[var(--radius)] border border-border bg-muted/30 p-4">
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
                className="inline-flex items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-background"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to cart
              </button>
              <StartProjectDialog
                quoteItems={[cartLine(product)]}
                className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2.5 text-sm font-medium text-foreground"
              >
                Request a quote
              </StartProjectDialog>
              <Link
                to="/product/$id"
                params={{ id: product.id }}
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center justify-center rounded-full px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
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
            Choose your options, then add it to your cart or continue the order on WhatsApp.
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
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-50"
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
                className="h-10 w-20 rounded-lg border border-border bg-background text-center text-sm outline-none focus:ring-2 focus:ring-accent/50"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((current) => Math.min(maxQuantity, current + 1))}
                disabled={quantity >= maxQuantity}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-50"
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
                    className={`min-w-0 truncate rounded-lg border px-3 py-2 text-sm font-medium transition-all ${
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
              className="mt-3 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent/50"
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
              Add to cart
            </button>
            <button
              type="button"
              onClick={() => void orderViaWhatsApp()}
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent py-3.5 text-sm font-semibold text-accent-foreground transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-70"
            >
              Send order via WhatsApp
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
