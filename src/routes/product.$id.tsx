import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { ArrowLeft, Check, ImageOff, Minus, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import {
  legacyBlocks,
  logClick,
  logWhatsappLead,
  settleBeforeLeaving,
  useSiteSettings,
  usePublishedPage,
  waLink,
} from "@/lib/storefront";
import type { DbProduct } from "@/lib/storefront";
import { supabase } from "@/integrations/supabase/client";
import { addToCart } from "@/lib/cart";
import { colorOptions, sizeOptions, swatchFor } from "@/lib/product-options";
import { displayCategory, formatKES, valueProps } from "@/lib/catalog-data";
import { normalizeTiers, tierPriceFor } from "@/lib/bulk-pricing";
import { optimizeImageUrl } from "@/lib/utils";
import { breadcrumbLd, pageSeo, productLd } from "@/lib/seo";
import type { CarouselApi } from "@/components/ui/carousel";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

export const Route = createFileRoute("/product/$id")({
  component: ProductConfigurator,
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", params.id)
      .eq("active", true)
      .maybeSingle();
    // A malformed id is just a missing product; anything else is a real failure.
    if (error && error.code !== "22P02") throw new Error(error.message);
    if (!data) throw notFound();
    const product = data as unknown as DbProduct;
    return {
      product: {
        ...product,
        images: product.images?.length
          ? product.images
          : product.image_url
            ? [product.image_url]
            : [],
      },
    };
  },
  head: ({ params, loaderData }) => {
    const product = loaderData?.product ?? null;
    const productName = product?.title ?? "Product";
    const productSummary =
      product?.subtitle ||
      product?.description ||
      "Custom branded merchandise produced in Nairobi by Triad Brands, with bulk pricing and delivery across Kenya.";
    const ogImage = product?.images?.[0];
    const price =
      product && product.sale_price !== null && product.sale_price < product.price_from
        ? product.sale_price
        : (product?.price_from ?? 0);
    const scripts = product
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify(
              productLd({
                id: product.id,
                name: product.title,
                description: productSummary,
                images: product.images.map((src) =>
                  src.startsWith("http") ? src : `https://www.triadbrands.co.ke${src}`,
                ),
                sku: product.sku,
                price,
                inStock: (product.stock_quantity ?? 0) > 0,
              }),
            ),
          },
          {
            type: "application/ld+json",
            children: JSON.stringify(
              breadcrumbLd([
                { name: "Home", path: "/" },
                { name: "Shop", path: "/shop" },
                { name: product.title, path: `/product/${params.id}` },
              ]),
            ),
          },
        ]
      : [];
    const seo = pageSeo({
      path: `/product/${params.id}`,
      title: product
        ? `${productName} | Branded Merchandise Nairobi | Triad Brands`
        : `${productName} | Triad Brands`,
      description: productSummary,
      type: "product",
      ...(ogImage ? { image: ogImage } : {}),
      ...(product ? {} : { robots: "noindex, follow" }),
    });
    return { ...seo, scripts };
  },
});

function ProductConfigurator() {
  // The loader already fetched this product (and rendered it on the server),
  // so the page never flashes "not found" while a client query catches up.
  const { product } = Route.useLoaderData();
  const { data: settings } = useSiteSettings();
  const { data: pageDocument } = usePublishedPage("product");
  const productBlock = legacyBlocks(pageDocument).find((block) => block.id === "product_detail");

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();

  const images = product?.images?.length
    ? product.images
    : product?.image_url
      ? [product.image_url]
      : [];

  const [requestedQuantity, setQuantity] = useState(1);
  const minQuantity = Math.max(1, product?.min_order_qty ?? 1);
  const priceTiers = normalizeTiers(product?.price_tiers);
  // A minimum order or price breaks mean the item is produced per order, so
  // shelf stock no longer caps how many can be ordered.
  const stockCapped =
    !!product && product.stock_quantity > 0 && minQuantity === 1 && priceTiers.length === 0;
  const maxQuantity = stockCapped ? product.stock_quantity : 9999;
  const quantity = Math.min(maxQuantity, Math.max(minQuantity, requestedQuantity));
  const sizes = product ? sizeOptions(product) : [];
  const colors = product ? colorOptions(product) : [];
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  // Fall back to the first option until the shopper picks one; options come
  // from the product, so they aren't known on the first render.
  const size = selectedSize && sizes.includes(selectedSize) ? selectedSize : (sizes[1] ?? sizes[0]);
  const color = selectedColor && colors.includes(selectedColor) ? selectedColor : colors[0];
  const [notes, setNotes] = useState("");
  const baseUnitPrice =
    product && product.sale_price !== null && product.sale_price < product.price_from
      ? product.sale_price
      : (product?.price_from ?? 0);
  const unitPrice = tierPriceFor(priceTiers, quantity, baseUnitPrice);
  const activeTier = [...priceTiers].reverse().find((tier) => quantity >= tier.min_qty);

  // Update current index when carousel changes
  useEffect(() => {
    if (!carouselApi) {
      return;
    }

    const handleSelect = () => {
      setCurrentImageIndex(carouselApi.selectedScrollSnap());
    };

    carouselApi.on("select", handleSelect);
    return () => {
      carouselApi.off("select", handleSelect);
    };
  }, [carouselApi]);

  if (!product || productBlock?.visible === false) {
    return (
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-6 py-20">
        <p className="text-muted-foreground">Product not found</p>
        <Link
          to="/shop"
          className="label-mono mt-4 inline-flex items-center gap-2 text-accent hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to catalog
        </Link>
      </div>
    );
  }

  const handleOrderViaWhatsApp = async () => {
    const message = [
      product.whatsapp_payload || "Hello Triad Brands, I'd like to order a product.",
      `Product: ${product.title}`,
      `Quantity: ${quantity}`,
      size ? `Size: ${size}` : null,
      color ? `Color: ${color}` : null,
      `Special requests: ${notes || "None"}`,
      `Price estimate: From ${formatKES(unitPrice * quantity)}`,
    ]
      .filter(Boolean)
      .join("\n");

    // Record the order before leaving for WhatsApp, so it shows up in the
    // admin lead inbox; settleBeforeLeaving caps the wait so the shopper is
    // never stuck on a slow network.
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
    window.location.assign(waLink(settings?.contacts.whatsapp, message));
  };

  const handleAddToQuote = () => {
    addToCart({
      id: product.id,
      title: product.title,
      from: unitPrice,
      quantity,
      ...(size ? { size } : {}),
      ...(color ? { color } : {}),
      notes,
      ...(stockCapped ? { max: product.stock_quantity } : {}),
    });
    toast.success(`${product.title} added to your quote list`, {
      description: "Open the bag at the top of the page to send it.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Main Content */}
      <div
        className="mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 md:px-12 md:pb-24 md:pt-8"
        data-cms-block="product_detail"
      >
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link to="/shop" className="inline-flex items-center gap-1.5 hover:text-foreground">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Shop
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="truncate">{product.category}</li>
            <li aria-hidden="true">/</li>
            <li className="truncate text-foreground" aria-current="page">
              {product.title}
            </li>
          </ol>
        </nav>
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
          {/* Product Image Carousel */}
          <div className="flex flex-col gap-3 lg:sticky lg:top-28 lg:self-start">
            {images.length === 0 ? (
              <div className="grid aspect-square w-full place-items-center rounded-[calc(var(--radius)+0.25rem)] bg-muted text-muted-foreground">
                <span className="flex flex-col items-center gap-2 text-sm">
                  <ImageOff className="h-8 w-8" aria-hidden="true" />
                  Photos coming soon
                </span>
              </div>
            ) : (
              <>
                {/* md and up: a mosaic — the selected photo large, up to three
                  more beside it. Tapping a tile makes it the main photo. */}
                <div
                  className={`hidden gap-2 md:grid ${images.length > 1 ? "md:grid-cols-[1.5fr_1fr]" : ""}`}
                >
                  <div className="relative overflow-hidden rounded-[calc(var(--radius)+0.25rem)] bg-muted">
                    {product.badges?.[0] ? (
                      <span className="absolute right-3 top-3 z-10 rounded-full bg-card/95 px-3 py-1 text-xs font-medium">
                        {product.badges[0]}
                      </span>
                    ) : null}
                    <img
                      src={optimizeImageUrl(images[currentImageIndex] ?? images[0]!, 1100, 75)}
                      alt={`${product.title} — photo ${currentImageIndex + 1} of ${images.length}`}
                      className="aspect-[4/5] h-full w-full object-cover"
                    />
                  </div>
                  {images.length > 1 ? (
                    <div
                      className={`grid gap-2 ${
                        images.length >= 4
                          ? "grid-cols-2 grid-rows-2"
                          : images.length === 3
                            ? "grid-rows-2"
                            : "grid-rows-1"
                      }`}
                    >
                      {images
                        .map((img, idx) => ({ img, idx }))
                        .filter(({ idx }) => idx !== currentImageIndex)
                        .slice(0, 3)
                        .map(({ img, idx }, position, tiles) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setCurrentImageIndex(idx);
                              carouselApi?.scrollTo(idx);
                            }}
                            aria-label={`Show photo ${idx + 1}`}
                            className={`group overflow-hidden rounded-[calc(var(--radius)+0.25rem)] bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                              tiles.length === 3 && position === 2 ? "col-span-2" : ""
                            }`}
                          >
                            <img
                              src={optimizeImageUrl(img, 560, 70)}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                            />
                          </button>
                        ))}
                    </div>
                  ) : null}
                </div>

                {/* Phones: swipeable photos with thumbnails. */}
                <div className="relative w-full overflow-hidden rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-2 md:hidden">
                  <Carousel setApi={setCarouselApi} className="w-full">
                    <CarouselContent className="w-full">
                      {images.map((img, idx) => (
                        <CarouselItem key={idx} className="w-full">
                          <div className="relative w-full">
                            <img
                              src={optimizeImageUrl(img, 800, 70)}
                              alt={`${product.title} — photo ${idx + 1} of ${images.length}`}
                              className="aspect-square w-full rounded-[var(--radius)] bg-muted object-cover"
                            />
                            {/* Image counter */}
                            <div className="absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur">
                              <span>{idx + 1}</span>
                              <span className="text-muted-foreground">/ {images.length}</span>
                            </div>
                          </div>
                        </CarouselItem>
                      ))}
                    </CarouselContent>
                    {images.length > 1 ? (
                      <>
                        <CarouselPrevious className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-background/90 hover:bg-background" />
                        <CarouselNext className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-background/90 hover:bg-background" />
                      </>
                    ) : null}
                  </Carousel>
                </div>
              </>
            )}

            {/* Thumbnail Gallery */}
            {images.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto md:hidden">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Show image ${idx + 1}`}
                    onClick={() => {
                      carouselApi?.scrollTo(idx);
                      setCurrentImageIndex(idx);
                    }}
                    className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                      currentImageIndex === idx
                        ? "border-accent shadow-md"
                        : "border-border hover:border-accent/50"
                    }`}
                  >
                    <img
                      src={optimizeImageUrl(img, 160, 60)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Configuration Panel */}
          <div className="flex flex-col">
            {/* Product Info */}
            <div className="mb-8">
              <span className="text-sm font-medium text-accent">
                {displayCategory(product.category).name}
              </span>
              <h1 className="display mt-2 text-[clamp(2rem,3.6vw,3rem)]">{product.title}</h1>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {product.subtitle ||
                  "Custom branded merchandise produced in Nairobi by Triad Brands, with bulk pricing and delivery across Kenya."}
              </p>
              {product.description?.trim() && product.description.trim() !== product.subtitle ? (
                <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">
                  {product.description.trim()}
                </p>
              ) : null}
              <div className="mt-6">
                {/* Price bar: a dark panel, as the storefront's one strong block. */}
                <div className="flex flex-wrap items-end justify-between gap-4 rounded-[calc(var(--radius)+0.25rem)] bg-primary px-5 py-4 text-primary-foreground">
                  <div>
                    <p className="text-sm text-primary-foreground/70">
                      {activeTier ? "Your unit price" : "Starting from"}
                    </p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums">
                      {formatKES(unitPrice)}
                      {!activeTier &&
                      product.sale_price !== null &&
                      product.sale_price < product.price_from ? (
                        <span className="ml-2 text-base font-normal text-primary-foreground/60 line-through">
                          {formatKES(product.price_from)}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <p className="rounded-full bg-primary-foreground/10 px-3 py-1.5 text-sm text-primary-foreground/85">
                    {stockCapped
                      ? `${product.stock_quantity} ready to ship · larger runs made to order`
                      : "Made to order"}
                  </p>
                </div>
                {minQuantity > 1 || product.lead_time?.trim() ? (
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    {minQuantity > 1 ? (
                      <div className="rounded-[var(--radius)] border border-border bg-card px-4 py-3">
                        <dt className="text-muted-foreground">Minimum order</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {minQuantity.toLocaleString("en-KE")} units
                        </dd>
                      </div>
                    ) : null}
                    {product.lead_time?.trim() ? (
                      <div className="rounded-[var(--radius)] border border-border bg-card px-4 py-3">
                        <dt className="text-muted-foreground">Lead time</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {product.lead_time.trim()}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                ) : null}
                {priceTiers.length ? (
                  <table className="mt-4 w-full text-sm">
                    <caption className="mb-2 text-left font-medium text-foreground">
                      Price per unit by quantity
                    </caption>
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">Quantity</th>
                        <th scope="col">Unit price</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        className={
                          !activeTier
                            ? "bg-muted font-medium text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        <td className="rounded-l-md px-3 py-1.5">
                          {minQuantity.toLocaleString("en-KE")}–
                          {(priceTiers[0]!.min_qty - 1).toLocaleString("en-KE")}
                        </td>
                        <td className="rounded-r-md px-3 py-1.5 text-right tabular-nums">
                          {formatKES(baseUnitPrice)}
                        </td>
                      </tr>
                      {priceTiers.map((tier) => (
                        <tr
                          key={tier.min_qty}
                          className={
                            tier === activeTier
                              ? "bg-muted font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          <td className="rounded-l-md px-3 py-1.5">
                            {tier.min_qty.toLocaleString("en-KE")}+
                          </td>
                          <td className="rounded-r-md px-3 py-1.5 text-right tabular-nums">
                            {formatKES(tier.unit_price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                {/* Badges */}
                {product.badges?.length ? (
                  <ul className="mt-4 space-y-2">
                    {product.badges.map((badge) => (
                      <li
                        key={badge}
                        className="flex items-center gap-2 text-sm text-muted-foreground"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                        {badge}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>

            {/* Configurator */}
            <div className="space-y-6">
              {/* Quantity */}
              <div>
                <label
                  htmlFor="product-quantity"
                  className="block text-sm font-semibold text-foreground"
                >
                  Quantity
                </label>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity(Math.max(minQuantity, quantity - 1))}
                    className="icon-btn hover:border-foreground disabled:opacity-40"
                    disabled={quantity <= minQuantity}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id="product-quantity"
                    type="number"
                    inputMode="numeric"
                    value={quantity}
                    min={minQuantity}
                    max={maxQuantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.min(
                          maxQuantity,
                          Math.max(minQuantity, parseInt(e.target.value) || minQuantity),
                        ),
                      )
                    }
                    className="h-11 w-20 rounded-full border border-border bg-card text-center text-sm font-medium outline-none focus:border-foreground"
                  />
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={quantity >= maxQuantity}
                    className="icon-btn hover:border-foreground disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {stockCapped && quantity >= maxQuantity ? (
                  <p className="mt-2 text-sm text-muted-foreground" role="status">
                    Need more than {maxQuantity}? Add these to your quote list and put the full
                    quantity in special requests. We&apos;ll quote the larger run.
                  </p>
                ) : null}
              </div>

              {sizes.length ? (
                <div>
                  <p className="block text-sm font-semibold text-foreground">Size</p>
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
                        onClick={() => setSelectedSize(option)}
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
                  <p className="block text-sm font-semibold text-foreground">
                    Colour <span className="font-normal text-muted-foreground">· {color}</span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
                    {colors.map((option) => {
                      const swatch = swatchFor(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={color === option}
                          onClick={() => setSelectedColor(option)}
                          title={option}
                          className={`inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm font-medium transition-all ${
                            color === option
                              ? "border-accent ring-2 ring-accent/25"
                              : "border-border bg-background hover:border-accent/50"
                          }`}
                        >
                          <span
                            className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                            style={{ background: swatch ?? "var(--muted)" }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{option}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Notes */}
              <div>
                <label className="block text-sm font-semibold text-foreground">
                  Special requests (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Custom imprints, specific requirements, etc."
                  className="mt-3 w-full rounded-[var(--radius)] border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-foreground"
                  rows={3}
                />
              </div>

              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={handleAddToQuote}
                  className="pill min-h-13 w-full py-3.5 font-semibold hover:border-foreground"
                >
                  Add to quote list
                </button>

                {/* Order Button */}
                <button
                  type="button"
                  onClick={() => void handleOrderViaWhatsApp()}
                  className="group pill min-h-13 w-full border-foreground bg-foreground py-3.5 font-semibold text-background hover:border-accent hover:bg-accent"
                >
                  <span className="inline-flex items-center gap-2">
                    Order on WhatsApp
                    <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              </div>

              <section aria-labelledby="bulk-orders-heading" className="stone-panel p-5">
                <h2 id="bulk-orders-heading" className="text-sm font-semibold text-foreground">
                  How bulk orders work
                </h2>
                <ul className="mt-3 space-y-3">
                  {valueProps.map((item) => (
                    <li key={item.title} className="flex gap-3 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <span>
                        <span className="font-medium text-foreground">{item.title}.</span>{" "}
                        <span className="text-muted-foreground">{item.body}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
