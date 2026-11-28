import { useCallback, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AccentStop } from "@/components/AccentStop";
import { heroSlides, trustBadges } from "@/lib/catalog-data";
import { StartProjectDialog } from "@/components/StartProjectDialog";
import { cn } from "@/lib/utils";
import { optimizeImageUrl, responsiveImageSrcSet } from "@/lib/utils";
import { useHeroSlides } from "@/lib/storefront";

export function HeroCarousel({
  content = {},
  design = {},
  items = [],
}: {
  content?: Record<string, string>;
  design?: CSSProperties;
  items?: {
    id: string;
    label: string;
    description: string;
    href: string;
    image?: string;
    visible?: boolean;
    sortOrder?: number;
  }[];
}) {
  const [i, setI] = useState(0);
  const { data: remoteSlides } = useHeroSlides();
  const slides = remoteSlides?.length
    ? remoteSlides.map((slide) => ({
        id: slide.id,
        img: slide.image_url ?? heroSlides[0]!.img,
        eyebrow: slide.eyebrow,
        title: slide.headline,
        body: slide.subtext,
      }))
    : heroSlides;
  const documentSlides = items.length
    ? items
        .filter((item) => item.visible !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((item) => ({
          id: item.id,
          img: item.image ?? heroSlides[0]!.img,
          eyebrow: item.label,
          title: item.label,
          body: item.description,
        }))
    : slides;
  const count = documentSlides.length;
  const go = useCallback((n: number) => setI((c) => (c + n + count) % count), [count]);

  if (!count) return null;
  const slide = documentSlides[i % count]!;
  const ctaButtonStyle = {
    backgroundColor: content["hero.cta_button.backgroundColor"],
    color: content["hero.cta_button.color"],
    borderRadius: content["hero.cta_button.borderRadius"],
    fontSize: content["hero.cta_button.fontSize"],
    padding: content["hero.cta_button.padding"],
  } satisfies CSSProperties;

  return (
    <section className="px-3 pt-3 md:px-6 md:pt-4" data-cms-block="hero" style={design}>
      <div
        className="relative mx-auto flex min-h-[34rem] max-w-[1400px] flex-col overflow-hidden rounded-[calc(var(--radius)+0.5rem)] bg-primary text-primary-foreground md:min-h-[40rem]"
        aria-roledescription="carousel"
        aria-label="Featured work"
      >
        {documentSlides.map((s, idx) =>
          idx === i ? (
            <img
              key={s.id}
              src={optimizeImageUrl(content["hero.image"] ?? s.img, 1280, 65)}
              srcSet={responsiveImageSrcSet(
                content["hero.image"] ?? s.img,
                [640, 960, 1280, 1920],
                65,
              )}
              sizes="100vw"
              alt=""
              width={1920}
              height={1080}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              data-cms-field="hero.image"
            />
          ) : null,
        )}
        <div className="absolute inset-0 bg-[#101532]/60" aria-hidden="true" />

        {/* Top: headline block on the left, slide controls on the right. */}
        <div className="relative flex items-start justify-between gap-6 p-6 sm:p-8 md:p-12">
          <div className="max-w-3xl">
            <p className="text-sm text-primary-foreground/75" data-cms-field="hero.eyebrow">
              {content["hero.eyebrow"] ?? slide.eyebrow}
            </p>
            <h1 className="display mt-3 text-[clamp(2.5rem,6.2vw,5.25rem)] text-balance">
              <span data-cms-field="hero.headline">
                <AccentStop text={content["hero.headline"] ?? slide.title} />
              </span>
            </h1>
            <div className="mt-5 flex max-w-lg gap-3">
              <ArrowDownRight
                className="mt-1 h-4 w-4 shrink-0 text-primary-foreground/70"
                aria-hidden="true"
              />
              <p
                className="text-sm leading-relaxed text-primary-foreground/80 md:text-base"
                data-cms-field="hero.subtext"
              >
                {content["hero.subtext"] ?? slide.body}
              </p>
            </div>
          </div>

          {count > 1 ? (
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <span className="sr-only" aria-live="polite">
                Slide {i + 1} of {count}
              </span>
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => go(-1)}
                className="icon-btn border-primary-foreground/25 bg-primary-foreground/15 text-primary-foreground backdrop-blur-md hover:bg-primary-foreground/30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => go(1)}
                className="icon-btn border-transparent bg-primary-foreground text-primary hover:bg-primary-foreground/85"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom: the primary action, centred, with the catalog link under it. */}
        <div className="relative mt-auto flex flex-col items-center gap-4 px-6 pb-8 md:pb-10">
          <div className="flex items-center gap-1.5">
            <StartProjectDialog
              className="group inline-flex items-center gap-1.5 focus-visible:outline-none"
              data-cms-field="hero.cta_button"
            >
              <>
                <span
                  className="pill min-h-12 border-transparent bg-primary-foreground px-6 font-semibold text-primary group-hover:bg-accent group-hover:text-accent-foreground"
                  style={ctaButtonStyle}
                  data-cms-field="hero.cta_label"
                >
                  {content["hero.cta_label"] ?? "Request a custom quote"}
                </span>
                <span className="icon-btn h-12 w-12 border-transparent bg-primary-foreground text-primary group-hover:bg-accent group-hover:text-accent-foreground">
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </>
            </StartProjectDialog>
          </div>
          <Link
            to="/shop"
            className="text-sm font-medium text-primary-foreground/85 underline-offset-4 hover:text-primary-foreground hover:underline"
          >
            Browse the catalog
          </Link>
          {count > 1 ? (
            <div className="flex items-center gap-1 sm:hidden">
              {documentSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  aria-current={idx === i}
                  onClick={() => setI(idx)}
                  className="grid h-8 w-8 place-items-center"
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-full transition-[width,background-color]",
                      idx === i ? "w-6 bg-primary-foreground" : "w-1.5 bg-primary-foreground/45",
                    )}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <p className="label-mono absolute bottom-10 left-12 hidden max-w-[16rem] text-primary-foreground/60 xl:block">
          {trustBadges.join(" · ")}
        </p>
      </div>
    </section>
  );
}
