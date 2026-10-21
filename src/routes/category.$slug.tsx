import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { legacyBlocks, useProducts, usePublishedPage } from "@/lib/storefront";
import { categoryRouteConfig, effectivePrice, getCategoryConfig } from "@/lib/catalog-data";
import { ProductPrice } from "@/components/shop/ShopCatalog";
import { breadcrumbLd, pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/category/$slug")({
  component: CategoryDetail,
  // Only the configured categories exist; anything else is a real 404 rather
  // than an indexable empty page.
  beforeLoad: ({ params }) => {
    if (!Object.hasOwn(categoryRouteConfig, params.slug.trim().toLowerCase())) throw notFound();
  },
  head: ({ params }) => {
    const category = getCategoryConfig(params.slug);
    const seo = pageSeo({
      path: `/category/${params.slug}`,
      title: `${category.name} in Nairobi | Triad Brands`,
      // Real per-category copy rather than a templated sentence, so the four
      // category pages do not read as near-duplicates of each other.
      description: category.description,
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(
            breadcrumbLd([
              { name: "Home", path: "/" },
              { name: "Shop", path: "/shop" },
              { name: category.name, path: `/category/${params.slug}` },
            ]),
          ),
        },
      ],
    };
  },
});

function CategoryDetail() {
  const { slug } = Route.useParams();
  const { data: products } = useProducts();
  const { data: pageDocument } = usePublishedPage("category");
  const intro = legacyBlocks(pageDocument).find((block) => block.id === "category_intro");
  const productsBlock = legacyBlocks(pageDocument).find(
    (block) => block.id === "category_products",
  );

  const category = getCategoryConfig(slug);
  const acceptedCategories = new Set(category.aliases.map((alias) => alias.trim().toLowerCase()));
  const filtered =
    products?.filter((p) => {
      const productCategory = p.category.trim().toLowerCase();
      return (
        acceptedCategories.has(productCategory) ||
        productCategory.replace(/[^a-z0-9]+/g, "-") === slug.trim().toLowerCase()
      );
    }) || [];
  const categoryName = category.name;
  const description = category.description;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border px-6 py-4 md:px-12">
        <Link
          to="/shop"
          className="label-mono inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to shop
        </Link>
      </div>

      {/* Hero */}
      <div
        className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24"
        data-cms-block="category_intro"
      >
        <p className="label-mono text-accent" data-cms-field="eyebrow">
          {intro?.content["eyebrow"] || "Product category"}
        </p>
        {/* The CMS heading is shared by every category ("Browse the
            collection."), so the H1 is always the category's own name. */}
        <h1 className="display mt-4 break-words text-4xl md:text-5xl">{categoryName}</h1>
        <p
          className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground"
          data-cms-field="body"
        >
          {intro?.content["body"] || description}
        </p>
      </div>

      {/* Products */}
      <div className="mx-auto max-w-[1400px] px-6 md:px-12" data-cms-block="category_products">
        {productsBlock?.visible === false ? null : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 pb-20 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <Link
                key={p.id}
                to="/product/$id"
                params={{ id: p.id }}
                className="group flex min-w-0 flex-col overflow-hidden rounded-[var(--radius)] border border-border bg-card transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-30px_oklch(0.209_0.079_271.5/40%)]"
              >
                <div className="relative overflow-hidden bg-muted">
                  {p.badges?.[0] || effectivePrice(p) < p.price_from ? (
                    <span className="label-mono absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] truncate rounded-full bg-accent px-3 py-1.5 text-xs text-accent-foreground">
                      {p.badges?.[0] || "Sale"}
                    </span>
                  ) : null}
                  {p.images?.[0] || p.image_url ? (
                    <img
                      src={p.images?.[0] || p.image_url || undefined}
                      alt={p.title}
                      width={1024}
                      height={768}
                      className="aspect-[4/3] h-auto w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center text-sm text-muted-foreground">
                      Image coming soon
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <span className="label-mono truncate text-xs text-accent">{p.category}</span>
                  <h3 className="mt-3 break-words text-lg font-medium tracking-tight group-hover:text-accent">
                    {p.title}
                  </h3>
                  <p className="mt-2 break-words text-sm text-muted-foreground">{p.subtitle}</p>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-6">
                    <div className="min-w-0">
                      <span className="label-mono text-muted-foreground">From</span>
                      <ProductPrice product={p} className="text-lg font-medium" />
                    </div>
                    <span className="label-mono inline-flex items-center gap-2 text-muted-foreground transition-colors group-hover:text-accent">
                      Configure
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-muted-foreground">
              Nothing is listed in this category yet — tell us what you need and we will quote it.
            </p>
            <Link
              to="/shop"
              className="label-mono mt-4 inline-flex items-center gap-2 text-accent hover:underline"
            >
              <ArrowUpRight className="h-4 w-4" />
              Browse the full catalog
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
