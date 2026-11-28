import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ExternalLink, MoreHorizontal, PanelLeft, Search, X } from "lucide-react";
import {
  adminMobileTabs,
  adminNavGroups,
  type AdminNavModule,
} from "@/components/admin/navigation";

const itemClass =
  "group flex h-9 focus-visible:outline-offset-[-2px] items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-adm-ink-2 transition-colors hover:bg-adm-accent-soft hover:text-adm-ink";
const activeItemClass =
  "group flex h-9 focus-visible:outline-offset-[-2px] items-center gap-2.5 rounded-lg bg-adm-accent-soft px-2.5 text-[13.5px] font-semibold text-adm-ink shadow-[inset_2px_0_0_var(--adm-brand)] [&>svg]:text-adm-brand";

export function AdminSidebar({
  collapsed,
  onCollapse,
  drawerOpen,
  onDrawerChange,
  onPaletteOpen,
  pendingLeads,
}: {
  collapsed: boolean;
  onCollapse: () => void;
  drawerOpen: boolean;
  onDrawerChange: (open: boolean) => void;
  onPaletteOpen: () => void;
  pendingLeads: number;
}) {
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDrawerChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, onDrawerChange]);

  return (
    <>
      <a
        href="#main-content"
        className="adm-shadow-md sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-adm-card focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-adm-ink"
      >
        Skip to content
      </a>

      <aside
        className="adm-side sticky top-0 hidden h-dvh flex-col gap-2 overflow-hidden bg-adm-page p-2.5 md:flex"
        aria-label="Admin"
      >
        <div
          className={`flex items-center justify-between gap-1 py-1.5 ${collapsed ? "flex-col px-0" : "pl-1 pr-0.5"}`}
        >
          <SidebarBrand collapsed={collapsed} />
          <button
            type="button"
            onClick={onCollapse}
            title={collapsed ? "Expand (⌘B)" : "Collapse (⌘B)"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-adm-ink-2 transition-colors hover:bg-adm-sub hover:text-adm-ink"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onPaletteOpen}
          title="Search (⌘K)"
          aria-label="Search the dashboard"
          className={`flex h-9 items-center gap-2 rounded-lg border border-adm-line bg-adm-inset text-[13px] text-adm-ink-3 transition-colors hover:border-adm-line-2 hover:text-adm-ink-2 ${collapsed ? "justify-center px-0" : "px-2"}`}
        >
          <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {collapsed ? null : (
            <>
              <span className="flex-1 text-left">Search…</span>
              <kbd className="rounded-md bg-adm-sub px-1.5 font-sans text-[11px] leading-[18px] text-adm-ink-2">
                ⌘K
              </kbd>
            </>
          )}
        </button>

        <SidebarNavigation collapsed={collapsed} pendingLeads={pendingLeads} />

        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          title="View the storefront"
          className={`${itemClass} ${collapsed ? "justify-center px-0" : ""}`}
        >
          <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {collapsed ? null : <span>View storefront</span>}
        </a>
      </aside>

      {drawerOpen ? (
        <div
          className="adm-scrim fixed inset-0 z-[60] md:hidden"
          onClick={() => onDrawerChange(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="adm-side adm-sheet adm-shadow-lg flex h-full w-[min(288px,86vw)] flex-col gap-2 overflow-y-auto overscroll-contain bg-adm-page p-2.5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between py-1.5 pl-1">
              <SidebarBrand collapsed={false} />
              <button
                type="button"
                onClick={() => onDrawerChange(false)}
                aria-label="Close navigation"
                className="grid h-10 w-10 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink"
              >
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <SidebarNavigation
              collapsed={false}
              pendingLeads={pendingLeads}
              onNavigate={() => onDrawerChange(false)}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}

export function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  if (collapsed) {
    return (
      <Link
        to="/admin"
        title="Triad Brands"
        aria-label="Triad Brands dashboard"
        className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-adm-inverse"
      >
        {/* The logo's two marks: the red "t" corner and the yellow "i" dot. */}
        <i className="absolute left-[7px] top-[7px] h-[9px] w-[7px] rounded-bl-full bg-adm-brand" />
        <i className="absolute right-[7px] top-[7px] h-[6px] w-[6px] rounded-bl-full bg-adm-sun" />
        <b className="mt-2 font-display text-[15px] font-extrabold leading-none text-adm-on-inverse">
          t
        </b>
      </Link>
    );
  }
  return (
    <Link
      to="/admin"
      aria-label="Triad Brands dashboard"
      className="flex min-w-0 items-end gap-2.5 rounded-md px-1 py-0.5"
    >
      <img src="/TRIAD_LOGO_ON WHITE.svg" alt="" className="adm-logo-light h-[26px] w-auto" />
      <img src="/TRIAD_LOGO_ON DARK.svg" alt="" className="adm-logo-dark h-[26px] w-auto" />
      <span className="adm-label mb-px truncate text-adm-ink-3">Dashboard</span>
    </Link>
  );
}

function SidebarNavigation({
  collapsed,
  pendingLeads,
  onNavigate,
}: {
  collapsed: boolean;
  pendingLeads: number;
  onNavigate?: () => void;
}) {
  return (
    <nav
      className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden [scrollbar-width:thin]"
      aria-label="Admin navigation"
    >
      {adminNavGroups.map((group, index) => (
        <div
          key={group.label || index}
          className={`grid gap-0.5 py-1 ${collapsed && index > 0 ? "mx-2 border-t border-adm-line pt-2" : ""}`}
        >
          {group.label && !collapsed ? (
            <h2 className="adm-label flex h-8 items-center px-2 text-adm-ink-3">{group.label}</h2>
          ) : null}
          {group.modules.map((module) => (
            <AdminNavLink
              key={module.to}
              module={module}
              collapsed={collapsed}
              onNavigate={onNavigate}
              badge={module.to === "/admin/leads" ? pendingLeads : 0}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

function AdminNavLink({
  module,
  collapsed,
  onNavigate,
  badge,
}: {
  module: AdminNavModule;
  collapsed: boolean;
  onNavigate?: (() => void) | undefined;
  badge: number;
}) {
  const Icon = module.icon;
  const layout = collapsed ? "relative justify-center px-0" : "";
  return (
    <Link
      to={module.to}
      onClick={() => onNavigate?.()}
      activeOptions={{ exact: Boolean(module.exact) }}
      title={module.label}
      className={`${itemClass} ${layout}`}
      activeProps={{ className: `${activeItemClass} ${layout}` }}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {collapsed ? (
        badge > 0 ? (
          <span className="absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-adm-brand" />
        ) : null
      ) : (
        <>
          <span className="truncate">{module.label}</span>
          {badge > 0 ? (
            <span className="ml-auto rounded-md bg-adm-brand-soft px-1.5 text-[11px] font-semibold leading-[18px] text-adm-brand-ink tabular-nums">
              {badge > 99 ? "99+" : badge}
              <span className="sr-only"> pending</span>
            </span>
          ) : null}
        </>
      )}
    </Link>
  );
}

export function AdminTabBar({
  onMore,
  moreOpen,
  pendingLeads,
}: {
  onMore: () => void;
  moreOpen: boolean;
  pendingLeads: number;
}) {
  const tabClass =
    "flex min-w-0 flex-col items-center gap-0.5 text-[11px] font-medium text-adm-ink-2";
  const pill = "relative grid h-[30px] w-[52px] place-items-center rounded-full transition-colors";
  return (
    <nav
      aria-label="Quick navigation"
      className="adm-tabbar fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-adm-line px-2 pb-[calc(6px+env(safe-area-inset-bottom))] pt-1.5 md:hidden"
    >
      {adminMobileTabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: Boolean(tab.exact) }}
            className={tabClass}
            activeProps={{
              className: `${tabClass} !text-adm-ink [&_.tab-pill]:bg-adm-accent-soft [&_svg]:text-adm-brand`,
            }}
          >
            <span className={`tab-pill ${pill}`}>
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              {tab.to === "/admin/leads" && pendingLeads > 0 ? (
                <span className="absolute right-2.5 top-1 h-1.5 w-1.5 rounded-full bg-adm-brand" />
              ) : null}
            </span>
            <span className="max-w-full truncate">{tab.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        aria-expanded={moreOpen}
        className={`${tabClass} ${moreOpen ? "!text-adm-ink" : ""}`}
      >
        <span className={`${pill} ${moreOpen ? "bg-adm-accent-soft" : ""}`}>
          <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </span>
        More
      </button>
    </nav>
  );
}
