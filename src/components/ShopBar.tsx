import { useState, type FormEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Search } from "lucide-react";
import { categoryRouteConfig } from "@/lib/catalog-data";
import { cn } from "@/lib/utils";

const shortName = (name: string) => name.split(" & ")[0] ?? name;

/**
 * The storefront's second row on desktop: a link to the full catalog, product
 * search and one pill per category. /shop and /category pages carry their own
 * search and filters, so the bar steps aside there.
 */
export function ShopBar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  if (pathname.startsWith("/shop") || pathname.startsWith("/category/")) return null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    void navigate({ to: "/shop", search: q ? { q } : {} });
  };

  return (
    <nav
      aria-label="Shop"
      className="mx-auto hidden w-full max-w-[1400px] items-center gap-2 px-3 pt-3 md:px-6 lg:flex"
    >
      <Link to="/shop" className="pill shrink-0 hover:border-foreground">
        Shop all
      </Link>
      <form onSubmit={onSubmit} role="search" className="min-w-0 flex-1">
        <label className="pill w-full justify-start px-4 text-muted-foreground focus-within:border-foreground">
          <span className="sr-only">Search products</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search polos, mugs, banners…"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            aria-label="Search"
            className="-mr-2 grid h-9 w-9 place-items-center rounded-full hover:bg-muted"
          >
            <Search className="h-4 w-4" />
          </button>
        </label>
      </form>
      {Object.entries(categoryRouteConfig).map(([slug, category]) => (
        <Link
          key={slug}
          to="/category/$slug"
          params={{ slug }}
          className="pill shrink-0 text-muted-foreground hover:border-foreground hover:text-foreground"
          activeProps={{ className: cn("pill shrink-0 border-foreground text-foreground") }}
        >
          {shortName(category.name)}
        </Link>
      ))}
      <Link
        to="/solutions"
        className="pill shrink-0 border-transparent bg-transparent text-muted-foreground hover:text-foreground"
      >
        Custom work
        <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </nav>
  );
}
