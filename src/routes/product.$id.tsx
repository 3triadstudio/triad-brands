import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { ArrowLeft, Check, ChevronUp, ChevronDown, ImageOff, Send } from "lucide-react";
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
import { formatKES } from "@/lib/catalog-data";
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

  const [quantity, setQuantity] = useState(1);
  const sizes = product ? sizeOptions(product) : [];
  const colors = product ? colorOptions(product) : [];
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  // Fall back to the first option until the shopper picks one; options come
  // from the product, so they aren't known on the first render.
  const size = selectedSize && sizes.includes(selectedSize) ? selectedSize : (sizes[1] ?? sizes[0]);
  const color = selectedColor && colors.includes(selectedColor) ? selectedColor : colors[0];
  const [notes, setNotes] = useState("");
  const maxQuantity =
    product?.stock_quantity && product.stock_quantity > 0 ? product.stock_quantity : 999;
  const unitPrice =
    product && product.sale_price !== null && product.sale_price < product.price_from
      ? product.sale_price
      : (product?.price_from ?? 0);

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
      ...(product.stock_quantity > 0 ? { max: product.stock_quantity } : {}),
    });
    toast.success(`${product.title} added to your quote`, {
      description: "Open the bag at the top of the page to send it.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border px-6 py-4 md:px-12">
        <Link
          to="/shop"
          className="label-mono inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </div>

      {/* Main Content */}
      <div
        className="mx-auto max-w-4xl px-6 py-12 md:px-12 md:py-20"
        data-cms-block="product_detail"
      >
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Product Image Carousel */}
          <div className="flex flex-col gap-4">
            {images.length === 0 ? (
              <div className="grid aspect-square w-full place-items-center rounded-2xl bg-muted text-muted-foreground">
                <span className="flex flex-col items-center gap-2 text-sm">
                  <ImageOff className="h-8 w-8" aria-hidden="true" />
                  Photos coming soon
                </span>
              </div>
            ) : (
              <div className="relative w-full overflow-hidden rounded-2xl bg-muted">
                <Carousel setApi={setCarouselApi} className="w-full">
                  <CarouselContent className="w-full">
                    {images.map((img, idx) => (
                      <CarouselItem key={idx} className="w-full">
                        <div className="relative w-full">
                          <img
                            src={img}
                            alt={`${product.title} - Image ${idx + 1}`}
                            className="h-96 w-full object-cover md:h-full md:min-h-[500px]"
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
            )}

            {/* Thumbnail Gallery */}
            {images.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Show image ${idx + 1}`}
                    onClick={() => {
                      carouselApi?.scrollTo(idx);
                      setCurrentImageIndex(idx);
                    }}
                    className={`relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      currentImageIndex === idx
                        ? "border-accent shadow-md"
                        : "border-border hover:border-accent/50"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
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
              <span className="label-mono text-sm text-accent">{product.category}</span>
              <h1 className="display mt-2 text-3xl md:text-4xl">{product.title}</h1>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {product.subtitle || "High-quality customizable product for your brand."}
              </p>
              <div className="mt-6">
                <p className="label-mono text-muted-foreground">Starting from</p>
                <p className="text-3xl font-bold text-foreground">
                  {formatKES(unitPrice)}
                  {product.sale_price !== null && product.sale_price < product.price_from ? (
                    <span className="ml-2 text-base font-normal text-muted-foreground line-through">
                      {formatKES(product.price_from)}
                    </span>
                  ) : null}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {product.stock_quantity > 0
                    ? `${product.stock_quantity} available`
                    : "Made to order"}
                </p>
                {/* Badges */}
                {product.badges?.length ? (
                  <ul className="mt-4 space-y-2">
                    {product.badges.map((badge) => (
                      <li
                        key={badge}
                        className="label-mono flex items-center gap-2 text-xs text-muted-foreground"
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
                <label className="label-mono block text-sm font-semibold text-foreground">
                  Quantity
                </label>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                    disabled={quantity === 1}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    value={quantity}
                    min={1}
                    max={maxQuantity}
                    onChange={(e) =>
                      setQuantity(Math.min(maxQuantity, Math.max(1, parseInt(e.target.value) || 1)))
                    }
                    className="h-10 w-16 rounded-lg border border-border bg-background text-center text-sm font-medium outline-none focus:ring-2 focus:ring-accent/50"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={quantity >= maxQuantity}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {sizes.length ? (
                <div>
                  <p className="label-mono block text-sm font-semibold text-foreground">Size</p>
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
                  <p className="label-mono block text-sm font-semibold text-foreground">
                    Color <span className="normal-case tracking-normal">· {color}</span>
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
                <label className="label-mono block text-sm font-semibold text-foreground">
                  Special requests (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Custom imprints, specific requirements, etc."
                  className="mt-3 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/50"
                  rows={3}
                />
              </div>

              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={handleAddToQuote}
                  className="w-full rounded-full border border-border bg-background py-4 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
                >
                  Add configured item to quote shortlist
                </button>

                {/* Order Button */}
                <button
                  type="button"
                  onClick={() => void handleOrderViaWhatsApp()}
                  className="group w-full rounded-full bg-accent py-4 text-sm font-semibold text-accent-foreground transition-all"
                >
                  <span className="inline-flex items-center gap-2">
                    Send Order via WhatsApp
                    <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
