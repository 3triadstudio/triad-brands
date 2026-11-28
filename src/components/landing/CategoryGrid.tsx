import type { CSSProperties } from "react";
import { ArrowUpRight, Coffee, Flag, Gift, Shirt } from "lucide-react";
import type { PageBlockItem } from "@/lib/page-editor";
import {
  categoryCards,
  categorySlugFromHref,
  displayCategory,
  getCategoryConfig,
} from "@/lib/catalog-data";
import { useProducts } from "@/lib/storefront";
import { AccentStop } from "@/components/AccentStop";
import { cn, optimizeImageUrl, responsiveImageSrcSet } from "@/lib/utils";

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
  // One card per canonical category, so "Apparel" and "Apparel & Wearables"
  // products share a card instead of showing up as two categories.
  // The first product in sort order supplies each category's photo.
  const firstBySlug = new Map<string, NonNullable<typeof products>[number]>();
  for (const product of products ?? []) {
    if (!product.category?.trim()) continue;
    const { slug } = displayCategory(product.category);
    if (!firstBySlug.has(slug)) firstBySlug.set(slug, product);
  }
  const liveCategories = Array.from(firstBySlug.entries()).map(([slug, product]) => {
    const { name } = displayCategory(product.category);
    const config = getCategoryConfig(slug);
    return {
      id: slug,
      name,
      blurb: config.blurb || product.subtitle || product.description,
      icon: iconFor(name, slug) ?? ("gift" as IconKey),
      slug,
      href: `/category/${slug}`,
      buttonLabel: "Browse",
      img: product.images[0] ?? categoryCards[0]!.img,
    };
  });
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
  const [lead, ...rest] = categories;
  const tiles = rest.slice(0, 4);
  const more = rest.slice(4);
  const hrefFor = (c: (typeof categories)[number]) => c.href || `/category/${c.slug}`;

  return (
    <section className="px-3 pt-20 md:px-6 md:pt-28" data-cms-block="categories" style={design}>
      <div className="mx-auto max-w-[1400px] sm:px-3 md:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="display text-[clamp(1.9rem,4vw,3rem)]" data-cms-field="categories.heading">
            <AccentStop
              text={content["categories.heading"] ?? "Shop branded merchandise by category"}
            />
          </h2>
          <p
            className="mt-4 leading-relaxed text-muted-foreground"
            data-cms-field="categories.body"
          >
            {content["categories.body"] ??
              "Apparel, drinkware, event gear and gifts, all branded in our Nairobi workshop with a proof before every run."}
          </p>
        </div>

        {lead ? (
          <div className="mt-10 grid gap-3 md:mt-12 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2">
            {/* Lead category: a large photo card spanning two rows. */}
            <a
              href={hrefFor(lead)}
              className="stone-panel group flex flex-col p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:col-span-2 lg:row-span-2"
            >
              <div className="relative min-h-64 flex-1 overflow-hidden rounded-[var(--radius)] bg-muted md:min-h-80">
                <img
                  src={optimizeImageUrl(lead.img, 960, 65)}
                  srcSet={responsiveImageSrcSet(lead.img, [480, 720, 960], 65)}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={960}
                  height={720}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex items-end justify-between gap-4 px-4 pb-4 pt-6 md:px-5">
                <div className="min-w-0">
                  <h3 className="display text-2xl md:text-3xl">{lead.name}</h3>
                  {lead.blurb ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {lead.blurb}
                    </p>
                  ) : null}
                </div>
                <span className="icon-btn group-hover:border-accent group-hover:bg-accent group-hover:text-accent-foreground">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">{lead.buttonLabel}</span>
                </span>
              </div>
            </a>

            {/* Up to four more: a white card with a photo stacked on the panel. */}
            {tiles.map((c, index) => {
              const Icon = icons[c.icon];
              // An odd tile out stretches across both columns so the grid
              // never ends on an empty cell.
              const wide = tiles.length % 2 === 1 && index === tiles.length - 1;
              return (
                <a
                  key={c.id}
                  href={hrefFor(c)}
                  className={cn(
                    "stone-panel group flex flex-col p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    wide && "md:col-span-2",
                  )}
                >
                  <div className="flex items-center gap-3 px-3 pb-3 pt-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-accent">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="min-w-0 flex-1 truncate font-semibold tracking-tight">
                      {c.name}
                    </h3>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="relative mt-auto overflow-hidden rounded-[var(--radius)] bg-card p-1.5">
                    <img
                      src={optimizeImageUrl(c.img, 480, 60)}
                      srcSet={responsiveImageSrcSet(c.img, [320, 480], 60)}
                      sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 100vw"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={480}
                      height={300}
                      className={cn(
                        "h-auto w-full rounded-[calc(var(--radius)-0.375rem)] bg-muted object-cover transition-transform duration-700 group-hover:scale-[1.03]",
                        wide ? "aspect-[16/10] md:aspect-[16/6]" : "aspect-[16/10]",
                      )}
                    />
                  </div>
                </a>
              );
            })}
          </div>
        ) : null}

        {more.length ? (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">Also browse</span>
            {more.map((c) => (
              <a key={c.id} href={hrefFor(c)} className="pill hover:border-foreground">
                {c.name}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
