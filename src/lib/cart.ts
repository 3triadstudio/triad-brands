import { useSyncExternalStore } from "react";

export type CartItem = {
  id: string;
  lineId?: string;
  title: string;
  from: number;
  quantity?: number;
  size?: string;
  color?: string;
  notes?: string;
  /** Units in stock when added; caps the quantity. Absent for made-to-order. */
  max?: number;
};

const HARD_MAX = 9999;

function clampQuantity(quantity: number, max?: number) {
  const cap = max && max > 0 ? Math.min(max, HARD_MAX) : HARD_MAX;
  return Math.min(cap, Math.max(1, Math.floor(Number(quantity) || 1)));
}

const KEY = "triad.cart";
let items: CartItem[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CartItem[];
      items = parsed.map((item) => ({
        ...item,
        lineId: item.lineId ?? item.id,
        quantity: Math.max(1, Number(item.quantity) || 1),
      }));
    }
  } catch {
    items = [];
  }
}

function emit() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

// Another tab changed the cart: reload it so every open tab agrees.
function onStorage(event: StorageEvent) {
  if (event.key !== KEY) return;
  loaded = false;
  items = [];
  load();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

const emptyItems: CartItem[] = [];

export function useCart() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => items,
    () => emptyItems,
  );
  return snapshot;
}

export function addToCart(item: CartItem) {
  load();
  const nextItem = {
    ...item,
    lineId: item.lineId ?? buildLineId(item),
    quantity: clampQuantity(item.quantity ?? 1, item.max),
  };
  const existingIndex = items.findIndex((current) => getCartItemKey(current) === nextItem.lineId);
  if (existingIndex >= 0) {
    items = items.map((current, index) =>
      index === existingIndex
        ? {
            ...current,
            ...nextItem,
            quantity: clampQuantity((current.quantity ?? 1) + nextItem.quantity, nextItem.max),
          }
        : current,
    );
  } else {
    items = [...items, nextItem];
  }
  emit();
  return nextItem.lineId;
}

export function getCartItemKey(item: CartItem) {
  return item.lineId ?? item.id;
}

function buildLineId(item: CartItem) {
  return [item.id, item.size ?? "", item.color ?? "", item.notes ?? ""].join("::");
}

export function updateCartQuantity(lineId: string, quantity: number) {
  load();
  items = items.map((item) =>
    getCartItemKey(item) === lineId
      ? { ...item, quantity: clampQuantity(quantity, item.max) }
      : item,
  );
  emit();
}

export function removeFromCart(lineId: string) {
  load();
  items = items.filter((item) => getCartItemKey(item) !== lineId);
  emit();
}

export function clearCart() {
  items = [];
  emit();
}

export function cartQuantity(itemsToFormat: CartItem[]) {
  return itemsToFormat.reduce((total, item) => total + (item.quantity ?? 1), 0);
}

export function cartEstimate(itemsToFormat: CartItem[]) {
  return itemsToFormat.reduce((total, item) => total + item.from * (item.quantity ?? 1), 0);
}

/**
 * Bring stored lines in line with the live catalog: drop products that were
 * removed or hidden, and refresh titles and prices that changed since adding.
 */
export function reconcileCart(
  products: { id: string; title: string; price: number; stock: number }[],
) {
  load();
  if (!items.length) return;
  const byId = new Map(products.map((product) => [product.id, product]));
  let changed = false;
  const next: CartItem[] = [];
  for (const item of items) {
    const live = byId.get(item.id);
    if (!live) {
      changed = true;
      continue;
    }
    const max = live.stock > 0 ? live.stock : undefined;
    const quantity = clampQuantity(item.quantity ?? 1, max);
    if (
      live.title !== item.title ||
      live.price !== item.from ||
      quantity !== item.quantity ||
      max !== item.max
    ) {
      changed = true;
      const { max: _previousMax, ...rest } = item;
      next.push({
        ...rest,
        title: live.title,
        from: live.price,
        quantity,
        ...(max ? { max } : {}),
      });
    } else {
      next.push(item);
    }
  }
  if (changed) {
    items = next;
    emit();
  }
}

export function buildCartQuoteMessage(
  itemsToFormat: CartItem[],
  { greeting = true }: { greeting?: boolean } = {},
) {
  return [
    greeting ? "Hello Triad Brands, I'd like to request a quote for these items." : null,
    ...itemsToFormat.map((item, index) =>
      [
        `${index + 1}. ${item.title}`,
        `Quantity: ${item.quantity ?? 1}`,
        item.size ? `Size: ${item.size}` : null,
        item.color ? `Color: ${item.color}` : null,
        item.notes ? `Special requests: ${item.notes}` : null,
        `Starting estimate: KES ${(item.from * (item.quantity ?? 1)).toLocaleString("en-KE")}`,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    `Estimated total from: KES ${cartEstimate(itemsToFormat).toLocaleString("en-KE")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
