import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo } from "react";
import { legacyBlocks, useProducts, usePublishedPage } from "@/lib/storefront";
import { categoryRouteConfig, getCategoryConfig } from "@/lib/catalog-data";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { AccentStop } from "@/components/AccentStop";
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
  // A product belongs here when its category is one of this page's aliases, or
  // when its category slugifies to this page's slug.
  const categoryFilter = useMemo(() => {
    const accepted = new Set(category.aliases.map((alias) => alias.trim().toLowerCase()));
    for (const product of products ?? []) {
      const name = product.category.trim().toLowerCase();
      if (name.replace(/[^a-z0-9]+/g, "-") === slug.trim().toLowerCase()) accepted.add(name);
    }
    return accepted;
  }, [category.aliases, products, slug]);

  return (
    <div className="bg-background">
      <section
        className="mx-auto max-w-[1400px] px-6 pb-10 pt-10 text-center md:px-12 md:pb-14 md:pt-14"
        data-cms-block="category_intro"
      >
        <nav aria-label="Breadcrumb" className="flex justify-center">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link to="/" className="hover:text-foreground">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link to="/shop" className="hover:text-foreground">
                Shop
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-foreground" aria-current="page">
              {category.name}
            </li>
          </ol>
        </nav>
        {/* The CMS heading is shared by every category ("Browse the
            collection."), so the H1 is always the category's own name. */}
        <h1 className="display mx-auto mt-6 max-w-4xl break-words text-[clamp(2.3rem,5.6vw,4.5rem)]">
          <AccentStop text={category.name} />
        </h1>
        <p
          className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground"
          data-cms-field="body"
        >
          {intro?.content["body"] || category.description}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {Object.entries(categoryRouteConfig).map(([otherSlug, other]) => (
            <Link
              key={otherSlug}
              to="/category/$slug"
              params={{ slug: otherSlug }}
              className={
                otherSlug === slug
                  ? "pill border-foreground bg-foreground text-background"
                  : "pill text-muted-foreground hover:border-foreground hover:text-foreground"
              }
            >
              {other.name}
            </Link>
          ))}
        </div>
      </section>

      {productsBlock?.visible === false ? null : (
        <ShopCatalog blockId="category_products" categoryFilter={categoryFilter} />
      )}
    </div>
  );
}
