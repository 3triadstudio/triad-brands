import type { CSSProperties } from "react";
import { ArrowUpRight, Coffee, Flag, Gift, Shirt } from "lucide-react";
import type { PageBlockItem } from "@/lib/page-editor";
import { categoryCards, categorySlugFromHref } from "@/lib/catalog-data";
import { useProducts } from "@/lib/storefront";
import { optimizeImageUrl, responsiveImageSrcSet } from "@/lib/utils";

const icons = { shirt: Shirt, mug: Coffee, flag: Flag, gift: Gift } as const;
type IconKey = keyof typeof icons;

// Live categories carry no icon of their own, so pick one from the name/slug
// instead of giving every card the same gift tile.
function iconFor(...names: Array<string | undefined>): IconKey | undefined {
  const text = names.filter(Boolean).join(" ").toLowerCase();
  if (!text) return undefined;
  if (/apparel|shirt|wear|cloth|uniform|cap|hoodie/.test(text)) return "shirt";
  if (/drink|mug|cup|bottle|flask|coffee/.test(text)) return "mug";
  if (/event|banner|flag|display|signage|exhibit|conference|stand/.test(text)) return "flag";
  if (/promo|gift|merch|corporate/.test(text)) return "gift";
  return undefined;
}

export function CategoryGrid({
  content = {},
  items,
  design,
}: {
  content?: Record<string, string>;
  items?: PageBlockItem[];
  design?: CSSProperties;
}) {
  const { data: products } = useProducts();
  const liveCategories = Array.from(
    new Map(
      (products ?? []).map((product) => [product.category.trim().toLowerCase(), product]),
    ).values(),
  ).map((product) => ({
    id: product.category,
    name: product.category,
    blurb: product.subtitle || product.description,
    icon: iconFor(product.category) ?? ("gift" as IconKey),
    slug: categorySlugFromHref(undefined, product.category),
    href: `/category/${categorySlugFromHref(undefined, product.category)}`,
    buttonLabel: "Browse",
    img: product.images[0] ?? categoryCards[0]!.img,
  }));
  const categories = items?.length
    ? items
        .filter((item) => item.visible !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((item, index) => ({
          ...(liveCategories.find(
            (category) => category.name.trim().toLowerCase() === item.label.trim().toLowerCase(),
          ) ??
            liveCategories[index] ??
            categoryCards[index % categoryCards.length]!),
          id: item.id,
          icon:
            iconFor(item.label, item.href) ??
            (liveCategories[index] ?? categoryCards[index % categoryCards.length]!).icon,
          name: item.label,
          blurb: item.description,
          slug: categorySlugFromHref(item.href, item.id),
          href: item.href,
          buttonLabel: item.buttonLabel || "Browse",
          img: item.image ?? categoryCards[index % categoryCards.length]!.img,
        }))
    : liveCategories.length
      ? liveCategories
      : categoryCards.map((category) => ({
          ...category,
          slug: category.id,
          href: `/category/${category.id}`,
          buttonLabel: "Browse",
        }));
  return (
    <section className="px-3 md:px-6" data-cms-block="categories" style={design}>
      <div className="mx-auto max-w-[1400px] px-5 py-20 sm:px-6 md:px-14 md:py-28">
        <h2 className="display text-[clamp(2rem,5vw,4rem)]" data-cms-field="categories.heading">
          {content["categories.heading"] ?? "Shop branded merchandise by category"}
          <span className="text-accent">.</span>
        </h2>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const Icon = icons[c.icon];
            return (
              <a
                key={c.id}
                href={c.href || `/category/${c.slug}`}
                className="group flex min-h-[25rem] flex-col overflow-hidden rounded-xl bg-background shadow-[0_10px_30px_-24px_oklch(0.209_0.079_271.5/45%)] transition-[transform,box-shadow] duration-300 hover:shadow-[0_20px_38px_-24px_oklch(0.209_0.079_271.5/45%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <div className="flex flex-1 flex-col p-7">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[0.25rem] bg-accent/10 text-accent">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-8 text-lg font-medium tracking-tight">{c.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.blurb}</p>
                  <span className="label-mono mt-6 inline-flex items-center gap-2 text-muted-foreground transition-colors group-hover:text-accent">
                    {c.buttonLabel}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
                <img
                  src={optimizeImageUrl(c.img, 480, 60)}
                  srcSet={responsiveImageSrcSet(c.img, [320, 420, 480], 60)}
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  alt={c.name}
                  loading="lazy"
                  fetchPriority="low"
                  decoding="async"
                  width={640}
                  height={360}
                  className="aspect-[16/9] h-auto w-full object-cover"
                />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
