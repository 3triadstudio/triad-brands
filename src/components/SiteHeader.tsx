import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LazyBuilderCanvas } from "@/components/builder/LazyBuilderCanvas";
import { isBuilderDocument } from "@/lib/builder/types";
import { ArrowUpRight, ChevronRight, Menu, Search, X } from "lucide-react";
import { StartProjectDialog } from "@/components/StartProjectDialog";
import { usePublishedPage, useSiteSettings } from "@/lib/storefront";
import { Cart } from "@/components/Cart";
import { optimizeImageUrl } from "@/lib/utils";

const nav = [
  { label: "About", href: "/about" },
  { label: "Solutions", href: "/solutions" },
  { label: "Shop", href: "/shop" },
  { label: "Contact", href: "/contact" },
] as const;

const logoOnWhite = "/TRIAD_LOGO_ON WHITE.svg";

export function SiteHeader() {
  const { data: region } = usePublishedPage("header");
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: settings } = useSiteSettings();
  const links: Array<{ label: string; href: string; target: "_self" | "_blank" }> = (
    (settings?.navigation?.length ? settings.navigation : nav) as Array<{
      label: string;
      href: string;
      target?: "_self" | "_blank";
    }>
  ).map((link) => ({
    label: link.label,
    href: link.href,
    target: link.target ?? "_self",
  }));

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  // The desktop nav appears at lg, so the menu button must cover everything
  // below it (it used to stop at sm, leaving tablets with no navigation).
  const menuToggle = (
    <button
      type="button"
      onClick={() => setMobileOpen((open) => !open)}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border p-2 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:hidden"
      aria-label="Toggle navigation"
      aria-expanded={mobileOpen}
      aria-controls="mobile-navigation"
    >
      {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
    </button>
  );
  // Desktop search lives in the shop bar under the header; below lg this
  // shortcut opens the catalog, whose search box is at the top.
  const searchLink = (
    <Link
      to="/shop"
      aria-label="Search products"
      className="grid min-h-11 min-w-11 place-items-center rounded-full text-foreground transition-colors hover:bg-muted lg:hidden"
    >
      <Search className="h-4 w-4" />
    </Link>
  );
  const mobileNav = mobileOpen ? (
    <nav id="mobile-navigation" className="mt-4 grid gap-1 border-t border-border pt-3 lg:hidden">
      {links.map((link, index) => (
        <Link
          key={`${link.label}-${link.href}`}
          to={link.href as "/"}
          target={link.target}
          onClick={() => setMobileOpen(false)}
          className="flex min-h-12 items-center justify-between rounded-xl px-3 text-base text-foreground hover:bg-muted"
        >
          <span data-cms-field={`nav.${index}.label`}>{link.label}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ))}
    </nav>
  ) : null;

  // A published header region replaces the built-in markup, so every link,
  // label and logo inside it is editable from the builder. The cart isn't a
  // builder widget, so it stays pinned beside the region — without it,
  // shoppers could add items but never open their shortlist. It's always
  // shown (with an empty state) so the header doesn't shift once items load.
  // The region's own nav hides on phones, so the menu button comes along too.
  if (isBuilderDocument(region)) {
    return (
      <header
        className="sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-5"
        data-cms-block="global-header"
      >
        <div className="mx-auto max-w-[1400px] rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card/95 px-4 py-1 backdrop-blur-md md:px-5">
          <div className="flex items-center gap-2">
            {/* Below lg the menu button carries the links, so the region's own
                inline nav is hidden there instead of wrapping over the logo. */}
            <div className="min-w-0 flex-1 max-lg:[&_[data-builder-type=nav]]:hidden [&_[data-builder-type=button]]:whitespace-nowrap max-sm:[&_[data-builder-type=button]]:hidden">
              <LazyBuilderCanvas root={region.root} />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {searchLink}
              <Cart />
              {menuToggle}
            </div>
          </div>
          {mobileNav ? <div className="pb-3">{mobileNav}</div> : null}
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-5" data-cms-block="global-header">
      <div className="mx-auto max-w-[1400px] rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card/95 px-4 py-3 backdrop-blur-md md:px-5">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex min-w-0 shrink-0 items-center">
            <img
              src={optimizeImageUrl(settings?.branding.logo_url || logoOnWhite, 180)}
              alt="Triad Brands"
              width={180}
              height={64}
              className="h-8 w-auto max-w-[120px] object-contain md:h-9 md:max-w-[180px]"
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = logoOnWhite;
              }}
            />
          </Link>

          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3 md:gap-7">
            <nav className="hidden items-center gap-7 lg:flex">
              {links.map((n) => (
                <Link
                  key={`${n.label}-${n.href}`}
                  to={n.href as "/"}
                  target={n.target}
                  className="label-mono relative text-muted-foreground transition-colors hover:text-foreground"
                  activeProps={{
                    className:
                      "label-mono relative text-foreground after:absolute after:-bottom-3 after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-accent",
                  }}
                  activeOptions={{ exact: n.href === "/" }}
                >
                  <span data-cms-field={`nav.${links.indexOf(n)}.label`}>{n.label}</span>
                </Link>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
              {searchLink}
              <Cart />
              <StartProjectDialog className="label-mono group hidden items-center gap-2 rounded-full bg-accent px-4 py-3 text-accent-foreground transition-colors hover:bg-primary sm:inline-flex md:px-5">
                <>
                  <span>Request Quote</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </>
              </StartProjectDialog>
              {menuToggle}
            </div>
          </div>
        </div>
        {mobileNav}
      </div>
    </header>
  );
}
