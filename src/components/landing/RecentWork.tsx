import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { AccentStop } from "@/components/AccentStop";
import { useProjects } from "@/lib/storefront";
import { optimizeImageUrl, responsiveImageSrcSet } from "@/lib/utils";

/**
 * Three recent case studies in a card row under the home page sections.
 * Renders nothing until at least one published project has a photo.
 */
export function RecentWork() {
  const { data } = useProjects();
  const projects = (data ?? []).filter((project) => project.image_url).slice(0, 3);
  if (!projects.length) return null;

  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6 md:px-12 md:pb-28">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="display text-[clamp(1.9rem,4vw,3rem)]">
          <AccentStop text="Recent work" />
        </h2>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          Identity, print and merchandise runs we have designed and produced for clients across
          Kenya.
        </p>
      </div>
      <div className="mt-10 grid gap-4 md:mt-12 md:grid-cols-3">
        {projects.map((project) => (
          <Link
            key={project.id}
            to="/work/$slug"
            params={{ slug: project.slug }}
            className="group flex flex-col rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-2 transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="overflow-hidden rounded-[var(--radius)] bg-muted">
              <img
                src={optimizeImageUrl(project.image_url!, 640, 65)}
                srcSet={responsiveImageSrcSet(project.image_url!, [360, 480, 640], 65)}
                sizes="(min-width: 768px) 33vw, 100vw"
                alt=""
                loading="lazy"
                decoding="async"
                width={640}
                height={400}
                className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
              <p className="text-xs font-medium text-muted-foreground">
                {[project.client, project.year].filter(Boolean).join(" · ") || project.category}
              </p>
              <h3 className="mt-1 text-lg font-semibold leading-snug tracking-tight">
                {project.title}
              </h3>
              {project.summary ? (
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                  {project.summary}
                </p>
              ) : null}
              <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium group-hover:text-accent">
                Read the case study
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
