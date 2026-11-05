import { useEffect } from "react";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  cartEstimate,
  cartQuantity,
  getCartItemKey,
  useCart,
  removeFromCart,
  updateCartQuantity,
  clearCart,
  reconcileCart,
} from "@/lib/cart";
import { effectivePrice, formatKES } from "@/lib/catalog-data";
import { useProducts } from "@/lib/storefront";
import { StartProjectDialog } from "@/components/StartProjectDialog";

export function Cart() {
  const items = useCart();
  const hasItems = items.length > 0;
  const { data: products } = useProducts({ enabled: hasItems });
  const units = cartQuantity(items);

  // Lines are saved in the browser, so a product can be hidden, renamed or
  // repriced after it was added. Sync with the catalog before it's quoted.
  useEffect(() => {
    if (!hasItems || !products) return;
    reconcileCart(
      products.map((product) => ({
        id: product.id,
        title: product.title,
        price: effectivePrice(product),
        stock: product.stock_quantity,
      })),
    );
  }, [hasItems, products]);

  return (
    <Popover>
      <PopoverTrigger
        aria-label={
          units ? `Quote shortlist, ${units} ${units === 1 ? "item" : "items"}` : "Quote shortlist"
        }
        className="relative grid min-h-11 min-w-11 place-items-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ShoppingBag className="h-4.5 w-4.5" />
        {units > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-medium tabular-nums text-accent-foreground"
            aria-hidden="true"
          >
            {units > 99 ? "99+" : units}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="label-mono text-muted-foreground">Quote shortlist</p>
          {items.length ? (
            <span className="text-xs text-muted-foreground">
              {units} {units === 1 ? "item" : "items"}
            </span>
          ) : null}
        </div>
        {items.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nothing added yet. Add items from the catalog to request a quote.
          </p>
        ) : (
          <>
            <ul className="-mx-1 mt-4 max-h-[min(50vh,22rem)] space-y-3 overflow-y-auto px-1">
              {items.map((i) => (
                <li key={getCartItemKey(i)} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-medium">{i.title}</span>
                    <span className="label-mono text-muted-foreground">
                      From {formatKES(i.from * (i.quantity ?? 1))}
                    </span>
                    {i.size || i.color ? (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {[i.size, i.color].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                    <div className="mt-2 inline-flex items-center overflow-hidden rounded-[calc(1.5rem-1.25rem)] border border-border">
                      <button
                        type="button"
                        aria-label={`Decrease ${i.title} quantity`}
                        onClick={() =>
                          updateCartQuantity(getCartItemKey(i), Math.max(1, (i.quantity ?? 1) - 1))
                        }
                        className="grid h-8 w-8 place-items-center text-muted-foreground hover:bg-muted"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-semibold">
                        {i.quantity ?? 1}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${i.title} quantity`}
                        onClick={() => updateCartQuantity(getCartItemKey(i), (i.quantity ?? 1) + 1)}
                        disabled={i.max !== undefined && (i.quantity ?? 1) >= i.max}
                        className="grid h-8 w-8 place-items-center text-muted-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${i.title}`}
                    onClick={() => removeFromCart(getCartItemKey(i))}
                    className="grid min-h-9 min-w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">Starting estimate</span>
              <span className="font-semibold">{formatKES(cartEstimate(items))}</span>
            </div>
            <div className="mt-6 flex items-center gap-2">
              <StartProjectDialog
                quoteItems={items}
                className="min-h-11 flex-1 rounded-full bg-accent px-4 py-2.5 text-center text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
              >
                <>Request quote</>
              </StartProjectDialog>
              <button
                type="button"
                onClick={clearCart}
                className="label-mono rounded-full border border-border px-3 py-2.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                Clear
              </button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
