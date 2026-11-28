import { ArrowUpRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { StartProjectDialog } from "@/components/StartProjectDialog";
import { SITE_URL } from "@/lib/seo";
import { LazyBuilderCanvas } from "@/components/builder/LazyBuilderCanvas";
import { isBuilderDocument, type BuilderDocument } from "@/lib/builder/types";
import { useProjects, useServices } from "@/lib/storefront";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { AccentStop } from "@/components/AccentStop";
import { optimizeImageUrl } from "@/lib/utils";
import type { PageBlock, PageDocument } from "@/lib/page-editor";
import { CategoryGrid } from "@/components/landing/CategoryGrid";
import { FeaturedSolutions } from "@/components/landing/FeaturedSolutions";
import { HeroCarousel } from "@/components/landing/HeroCarousel";
import { PromoBanner } from "@/components/landing/PromoBanner";
import { ValuePropsRow } from "@/components/landing/ValuePropsRow";

function baseDesign(design: PageBlock["design"]) {
  return Object.fromEntries(Object.entries(design).filter(([key]) => !key.includes(".")));
}

function ResponsiveBlockStyles({ block }: { block: PageBlock }) {
  const rules = (breakpoint: "tablet" | "mobile") =>
    Object.entries(block.design)
      .filter(([key]) => key.startsWith(`${breakpoint}.`))
      .map(
        ([key, value]) =>
          `${key.slice(breakpoint.length + 1).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`,
      )
      .join(";");
  const tablet = rules("tablet");
  const mobile = rules("mobile");
  if (!tablet && !mobile) return null;
  const selector = `[data-cms-block="${block.id.replace(/[^a-zA-Z0-9_-]/g, "")}"]`;
  return (
    <style>{`${tablet ? `@media (max-width: 1024px){${selector}{${tablet}}}` : ""}${mobile ? `@media (max-width: 640px){${selector}{${mobile}}}` : ""}`}</style>
  );
}

function NestedLayout({ block }: { block: PageBlock }) {
  const children = block.children ?? [];
  return (
    <section
      data-cms-block={block.id}
      style={baseDesign(block.design)}
      className={
        block.kind === "columns"
          ? "mx-auto grid max-w-[1400px] gap-6 px-6 md:grid-cols-2 md:px-12"
          : "mx-auto max-w-[1400px] px-6 md:px-12"
      }
    >
      {children.map((child) => (
        <div key={child.id}>
          <PublishedBlock block={child} />
        </div>
      ))}
    </section>
  );
}

function PublishedBlock({ block }: { block: PageBlock }) {
  if (block.kind === "container" || block.kind === "columns") return <NestedLayout block={block} />;
  if (block.kind === "rich_text") return <RichText block={block} isLead={false} />;
  if (block.kind === "featured") return <Products block={block} />;
  if (block.kind === "services") return <Services block={block} />;
  if (block.kind === "projects") return <Projects block={block} />;
  if (block.kind === "contact_form") return <ContactCta block={block} />;
  return null;
}

function RichText({ block, isLead = true }: { block: PageBlock; isLead?: boolean }) {
  const content = block.content as Record<string, string | undefined>;
  const eyebrow = content["eyebrow"] ?? "";
  const heading = content["heading"] ?? "";
  const body = content["body"] ?? "";
  // Only the page's first rich-text block is the <h1>. Every later section is a
  // subheading, so a policy page no longer ships nine competing <h1>s.
  const Heading = isLead ? "h1" : "h2";
  // The page's lead block is a centred intro; later rich-text blocks read as
  // left-aligned body sections.
  return (
    <section
      className={
        isLead
          ? "mx-auto max-w-[1400px] px-6 pb-14 pt-14 text-center md:px-12 md:pb-20 md:pt-20"
          : "mx-auto max-w-[1400px] px-6 pb-14 pt-6 md:px-12 md:pb-20"
      }
      data-cms-block={block.id}
      style={baseDesign(block.design)}
    >
      {eyebrow ? (
        <p
          className={
            isLead
              ? "inline-flex rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground"
              : "text-sm font-medium text-accent"
          }
          data-cms-field="eyebrow"
        >
          {eyebrow}
        </p>
      ) : null}
      <Heading
        className={
          isLead
            ? "display mx-auto mt-6 max-w-4xl text-balance text-[clamp(2.3rem,5.6vw,4.5rem)]"
            : "display mt-4 max-w-4xl text-[clamp(1.6rem,3.4vw,2.5rem)]"
        }
        data-cms-field="heading"
      >
        {heading}
      </Heading>
      {body ? (
        <p
          className={
            isLead
              ? "mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground"
              : "mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground"
          }
          data-cms-field="body"
        >
          {body}
        </p>
      ) : null}
    </section>
  );
}

function Products({ block }: { block: PageBlock }) {
  // Builder-published pages get the same working catalog as /shop: search,
  // filters, sort, quick view and add to cart.
  return (
    <ShopCatalog
      heading={block.content["heading"] ?? "Browse the catalog"}
      blockId={block.id}
      style={baseDesign(block.design)}
    />
  );
}

function Services({ block }: { block: PageBlock }) {
  const { data, isError } = useServices();
  const categoryHref = (index: number) =>
    (["/category/apparel", "/category/drinkware", "/category/event", "/category/promo"] as const)[
      index % 4
    ];
  return (
    <section
      className="mx-auto max-w-[1400px] px-6 pb-24 md:px-12 md:pb-32"
      data-cms-block={block.id}
      style={block.design}
    >
      {isError ? (
        <p className="text-sm text-muted-foreground">
          Services could not be loaded. Please try again.
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(data ?? []).map((service, index) => {
          const href = service.categoryHref ?? categoryHref(index);
          return (
            <Link
              key={service.id}
              to={href as "/category/$slug"}
              params={{ slug: href.split("/").pop() ?? "promo" }}
              className="stone-panel group flex flex-col p-7 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:p-9"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span className="text-sm font-medium text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2 className="display mt-2 text-2xl md:text-3xl">{service.name}</h2>
                </div>
                <span className="icon-btn group-hover:border-accent group-hover:bg-accent group-hover:text-accent-foreground">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
                {service.detail}
              </p>
              {service.deliverables.length ? (
                <ul className="mt-6 flex flex-wrap gap-2">
                  {service.deliverables.map((item) => (
                    <li
                      key={item}
                      className="max-w-full break-words rounded-full bg-card px-3 py-1.5 text-sm"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Projects({ block }: { block: PageBlock }) {
  const { data, isError } = useProjects();
  return (
    <section
      className="mx-auto max-w-[1400px] px-6 pb-24 md:px-12 md:pb-32"
      data-cms-block={block.id}
      style={block.design}
    >
      {block.content["heading"] ? (
        <h2 className="display mb-10 text-center text-[clamp(1.9rem,4vw,3rem)]">
          <AccentStop text={block.content["heading"]} />
        </h2>
      ) : null}
      {isError ? (
        <p className="text-sm text-muted-foreground">
          Projects could not be loaded. Please try again.
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {(data ?? []).map((project) => (
          <Link
            key={project.id}
            to="/work/$slug"
            params={{ slug: project.slug }}
            className="group rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-2 transition-colors hover:border-foreground/20"
          >
            <div className="overflow-hidden rounded-[var(--radius)] bg-muted">
              {project.image_url ? (
                <img
                  src={optimizeImageUrl(project.image_url, 960, 65)}
                  alt={project.title}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="aspect-[16/10]" />
              )}
            </div>
            <div className="flex items-center justify-between gap-4 px-3 pb-3 pt-4">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-tight">{project.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {project.meta || project.category}
                </p>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-accent"
                aria-hidden="true"
              />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Founders({ block }: { block: PageBlock }) {
  const founders = [1, 2, 3].map((index) => ({
    name: block.content[`founder_${index}_name`] ?? `Founder ${index}`,
    role: block.content[`founder_${index}_role`] ?? "Triad Brands",
    bio: block.content[`founder_${index}_bio`] ?? "",
  }));
  return (
    <section
      className="mx-auto max-w-[1400px] px-6 pb-24 md:px-12 md:pb-32"
      data-cms-block={block.id}
      style={baseDesign(block.design)}
    >
      <p className="label-mono text-accent" data-cms-field="eyebrow">
        {block.content["eyebrow"] ?? "The founders"}
      </p>
      <h2 className="display mt-5 max-w-3xl text-[clamp(2rem,5vw,4rem)]" data-cms-field="heading">
        {block.content["heading"] ?? "Three points of view. One standard."}
      </h2>
      <p
        className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground"
        data-cms-field="body"
      >
        {block.content["body"]}
      </p>
      <div className="mt-12 grid gap-3 md:grid-cols-3">
        {founders.map((founder, index) => (
          <article key={founder.name} className="stone-panel p-8 md:p-10">
            <span className="label-mono text-accent">0{index + 1}</span>
            <h3 className="display mt-4 text-2xl md:text-3xl">{founder.name}</h3>
            <p className="label-mono mt-3 text-muted-foreground">{founder.role}</p>
            <p className="mt-6 leading-relaxed text-muted-foreground">{founder.bio}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ContactCta({ block }: { block: PageBlock }) {
  return (
    <section className="px-3 pb-20 md:px-6 md:pb-28" data-cms-block={block.id} style={block.design}>
      <div className="stone-panel mx-auto flex max-w-[1400px] flex-col items-center px-6 py-14 text-center md:px-14 md:py-20">
        <h2
          className="display max-w-3xl text-balance text-[clamp(1.9rem,4vw,3rem)]"
          data-cms-field="heading"
        >
          <AccentStop text={block.content["heading"] ?? "Let’s make it work together."} />
        </h2>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
          Tell us what you need in two quick steps and we will pick it up with you on WhatsApp.
        </p>
        <StartProjectDialog className="group mt-8 inline-flex items-center gap-1.5 focus-visible:outline-none">
          <>
            <span className="pill min-h-12 border-foreground bg-foreground px-6 font-semibold text-background group-hover:border-accent group-hover:bg-accent">
              Start a project
            </span>
            <span className="icon-btn h-12 w-12 border-foreground bg-foreground text-background group-hover:border-accent group-hover:bg-accent">
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </>
        </StartProjectDialog>
      </div>
    </section>
  );
}

export function PublishedPage({ document }: { document: PageDocument | BuilderDocument }) {
  useEffect(() => {
    const setMeta = (attribute: "name" | "property", key: string, value: string) => {
      if (!value) return;
      let meta = window.document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!meta) {
        meta = window.document.createElement("meta");
        meta.setAttribute(attribute, key);
        window.document.head.appendChild(meta);
      }
      meta.content = value;
    };

    if (document.seo.title) window.document.title = document.seo.title;
    setMeta("name", "description", document.seo.description);
    const metaValues: Array<["name" | "property", string, string | undefined]> = [
      ["property", "og:title", document.seo.ogTitle || document.seo.title],
      ["property", "og:description", document.seo.ogDescription || document.seo.description],
      ["property", "og:image", document.seo.ogImage],
      ["name", "twitter:card", document.seo.twitterCard],
      ["name", "twitter:title", document.seo.ogTitle || document.seo.title],
      ["name", "twitter:description", document.seo.ogDescription || document.seo.description],
      ["name", "twitter:image", document.seo.ogImage],
    ];
    for (const [attribute, key, value] of metaValues) {
      if (value) setMeta(attribute, key, value);
    }
    // `noindex` only exists on builder documents; legacy ones stay indexable.
    if (isBuilderDocument(document)) {
      const robots = document.seo.noindex ? "noindex, follow" : "index, follow";
      setMeta("name", "robots", robots);
    }

    if (document.seo.canonical) {
      // Stored canonicals may be relative ("/about"). Resolve them against the
      // production origin so the tag is absolute and never points at a preview
      // or localhost host.
      const href = new URL(document.seo.canonical, SITE_URL).toString();
      const canonical = window.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (canonical) canonical.href = href;
      else {
        const link = window.document.createElement("link");
        link.rel = "canonical";
        link.href = href;
        window.document.head.appendChild(link);
      }
    }
  }, [document]);

  if (isBuilderDocument(document)) {
    return (
      <LazyBuilderCanvas
        root={document.root}
        fallback={
          <div
            className="flex min-h-[50vh] items-center justify-center"
            role="status"
            aria-label="Loading page content"
          >
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
          </div>
        }
      />
    );
  }

  return (
    <>
      {(() => {
        const visibleBlocks = document.blocks.filter((block) => block.visible);
        const leadRichTextId = visibleBlocks.find((block) => block.kind === "rich_text")?.id;
        return visibleBlocks.map((block) => {
          const rendered = (() => {
            switch (block.kind) {
              case "container":
              case "columns":
                return <NestedLayout key={block.id} block={block} />;
              case "hero":
                return (
                  <HeroCarousel
                    key={block.id}
                    content={block.content}
                    design={baseDesign(block.design)}
                    items={block.items}
                  />
                );
              case "featured":
                return block.id === "shop_products" || block.id === "category_products" ? (
                  <Products key={block.id} block={block} />
                ) : (
                  <FeaturedSolutions
                    key={block.id}
                    content={block.content}
                    design={baseDesign(block.design)}
                  />
                );
              case "categories":
                return (
                  <CategoryGrid
                    key={block.id}
                    content={block.content}
                    items={block.items}
                    design={baseDesign(block.design)}
                  />
                );
              case "promo":
                return (
                  <PromoBanner
                    key={block.id}
                    content={block.content}
                    design={baseDesign(block.design)}
                  />
                );
              case "value_props":
                return <ValuePropsRow key={block.id} design={baseDesign(block.design)} />;
              case "rich_text":
                return (
                  <RichText key={block.id} block={block} isLead={block.id === leadRichTextId} />
                );
              case "services":
                return <Services key={block.id} block={block} />;
              case "projects":
                return <Projects key={block.id} block={block} />;
              case "founders":
                return <Founders key={block.id} block={block} />;
              case "contact_form":
                return <ContactCta key={block.id} block={block} />;
              default:
                return null;
            }
          })();
          return rendered ? (
            <div key={`frame-${block.id}`} className="contents">
              {rendered}
              <ResponsiveBlockStyles block={block} />
            </div>
          ) : null;
        });
      })()}
    </>
  );
}
