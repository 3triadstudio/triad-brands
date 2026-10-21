import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  ChevronDown,
  CornerDownLeft,
  ExternalLink,
  Globe,
  LogOut,
  Moon,
  Search,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { getAdminAccess, listWhatsappLeads } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { AdminSidebar, AdminTabBar, SidebarBrand } from "@/components/admin/AdminSidebar";
import { adminNavGroups } from "@/components/admin/navigation";
import { useAdminTheme, useDismiss, useSidebarCollapsed } from "@/components/admin/preferences";
import { roleLabels, type AppRole } from "@/lib/access";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminShell,
});

type PendingLead = { id: string; name: string; product_title: string; status: string };

function AdminShell() {
  const accessFn = useServerFn(getAdminAccess);
  const leadsFn = useServerFn(listWhatsappLeads);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, toggle: toggleTheme } = useAdminTheme();
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [email, setEmail] = useState("");

  const access = useQuery({ queryKey: ["admin-access"], queryFn: () => accessFn({}) });

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? "");
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  const leads = useQuery({
    queryKey: ["admin-header-whatsapp-leads"],
    queryFn: () => leadsFn({}),
    refetchInterval: 60_000,
    enabled: access.data?.canViewDashboard === true,
  });

  useEffect(() => {
    if (!access.data?.canViewDashboard) return;
    const channel = supabase
      .channel("admin-header-whatsapp-leads")
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_leads" }, () =>
        queryClient.invalidateQueries({ queryKey: ["admin-header-whatsapp-leads"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [access.data?.canViewDashboard, queryClient]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (key === "b") {
        // The page builder's text fields keep ⌘B for bold.
        const target = e.target as HTMLElement | null;
        if (target?.closest("input, textarea, [contenteditable='true']")) return;
        e.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) toggleCollapsed();
        else setDrawerOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  const pendingLeads = ((leads.data ?? []) as PendingLead[]).filter(
    (lead) => lead.status === "pending",
  );
  const displayName = (email ? email.split("@")[0] : "") || "there";
  const roleLabel = access.data?.role ? roleLabels[access.data.role as AppRole] : "No role";

  return (
    <div className="admin-shell" data-theme={theme}>
      <div
        className="grid min-h-dvh grid-cols-1 transition-[grid-template-columns] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] md:grid-cols-[var(--side)_minmax(0,1fr)]"
        style={{ "--side": collapsed ? "56px" : "256px" } as CSSProperties}
      >
        <AdminSidebar
          collapsed={collapsed}
          onCollapse={toggleCollapsed}
          drawerOpen={drawerOpen}
          onDrawerChange={setDrawerOpen}
          onPaletteOpen={() => setPaletteOpen(true)}
          pendingLeads={pendingLeads.length}
        />
        <main
          id="main-content"
          className="min-w-0 bg-adm-inset px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-3 md:my-2 md:mr-2 md:rounded-xl md:border md:border-adm-line md:px-[clamp(16px,4vw,40px)] md:pb-16 md:pt-4 md:[box-shadow:var(--adm-shadow-sm)]"
        >
          <header className="mb-5 flex items-center justify-between gap-2 md:mb-6 md:justify-end">
            <div className="min-w-0 md:hidden">
              <SidebarBrand collapsed={false} />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search the dashboard"
                className="grid h-9 w-9 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink md:hidden"
              >
                <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="hidden h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-adm-ink-2 transition-colors hover:bg-adm-sub hover:text-adm-ink md:inline-flex"
              >
                <Globe className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                View the site
              </a>
              <NotificationsMenu leads={pendingLeads} />
              <UserMenu
                email={email}
                displayName={displayName}
                roleLabel={roleLabel}
                theme={theme}
                onToggleTheme={toggleTheme}
                onSignOut={() => void signOut()}
              />
            </div>
          </header>

          {access.isPending ? (
            <PageSkeleton />
          ) : !access.data?.canViewDashboard ? (
            <div className="mx-auto w-full max-w-[720px] rounded-xl border border-adm-line bg-adm-card p-8 adm-shadow-sm">
              <h1 className="text-[26px] leading-tight tracking-[-0.03em]">No access yet</h1>
              <p className="mt-3 text-sm text-adm-ink-2">
                This account is signed in but doesn't have a role assigned. Share this ID with a
                Triad Brands administrator to be granted access:
              </p>
              <code className="mt-4 block break-all rounded-lg bg-adm-sub px-3 py-2 font-mono text-xs">
                {access.data?.userId}
              </code>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      <AdminTabBar
        onMore={() => setDrawerOpen((v) => !v)}
        moreOpen={drawerOpen}
        pendingLeads={pendingLeads.length}
      />

      {paletteOpen ? (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      ) : null}
    </div>
  );
}

const iconButton =
  "relative grid h-9 w-9 place-items-center rounded-lg text-adm-ink-2 transition-colors hover:bg-adm-sub hover:text-adm-ink aria-expanded:bg-adm-accent-soft aria-expanded:text-adm-ink";
const menuPanel =
  "adm-pop adm-shadow-md absolute right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border border-adm-line bg-adm-card";
const menuItem =
  "flex h-8 w-full focus-visible:outline-offset-[-2px] items-center gap-2 rounded-md px-2 text-left text-[13.5px] text-adm-ink transition-colors hover:bg-adm-sub focus-visible:bg-adm-sub [&>svg]:text-adm-ink-2";

function NotificationsMenu({ leads }: { leads: PendingLead[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${leads.length ? `, ${leads.length} pending` : ""}`}
        aria-expanded={open}
        className={iconButton}
      >
        <Bell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        {leads.length > 0 ? (
          <span className="absolute right-1.5 top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-adm-brand px-1 text-[9px] font-bold leading-none text-white ring-2 ring-adm-inset">
            {leads.length > 9 ? "9+" : leads.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className={`${menuPanel} w-[min(20rem,calc(100vw-2rem))]`}>
          <div className="flex items-center justify-between border-b border-adm-line px-4 py-3">
            <p className="text-[13.5px] font-semibold">Pending leads</p>
            <span className="text-[12px] text-adm-ink-2 tabular-nums">{leads.length} waiting</span>
          </div>
          <div className="max-h-72 overflow-auto p-1">
            {leads.slice(0, 6).map((lead) => (
              <Link
                key={lead.id}
                to="/admin/leads"
                onClick={close}
                className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-2.5 rounded-md px-3 py-2 hover:bg-adm-sub focus-visible:outline-offset-[-2px]"
              >
                <span className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-adm-green-soft text-[11px] font-bold text-adm-green">
                  {(lead.name || "?").slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-[13px] font-semibold">
                    {lead.name || "New inquiry"}
                  </b>
                  <small className="block truncate text-[12px] text-adm-ink-2">
                    {lead.product_title || "WhatsApp lead"}
                  </small>
                </span>
              </Link>
            ))}
            {leads.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-adm-ink-2">
                You're all caught up.
              </p>
            ) : null}
          </div>
          <Link
            to="/admin/leads"
            onClick={close}
            className="block border-t border-adm-line px-4 py-2.5 text-center focus-visible:outline-offset-[-2px] text-[13px] font-medium text-adm-ink hover:bg-adm-sub"
          >
            Open the lead inbox
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function UserMenu({
  email,
  displayName,
  roleLabel,
  theme,
  onToggleTheme,
  onSignOut,
}: {
  email: string;
  displayName: string;
  roleLabel: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatar = (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-adm-inverse text-[12px] font-bold text-adm-on-inverse">
      {initials}
    </span>
  );
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex h-10 max-w-[260px] items-center gap-2.5 rounded-lg py-0 pl-1 pr-1 text-left transition-colors hover:bg-adm-accent-soft aria-expanded:bg-adm-accent-soft md:pr-2.5"
      >
        {avatar}
        <span className="hidden min-w-0 leading-tight md:grid">
          <b className="truncate text-[13px] font-semibold">{displayName}</b>
          <small className="truncate text-[12px] text-adm-ink-2">{roleLabel}</small>
        </span>
        <ChevronDown
          className="hidden h-3.5 w-3.5 text-adm-ink-3 md:block"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div className={`${menuPanel} w-[min(264px,calc(100vw-2rem))] p-1`} role="menu">
          <div className="flex items-center gap-2.5 px-2 py-2">
            {avatar}
            <span className="grid min-w-0 leading-tight">
              <b className="truncate text-[13px] font-semibold">{displayName}</b>
              <small className="truncate text-[12px] text-adm-ink-2">
                {roleLabel} · {email || "Signed in"}
              </small>
            </span>
          </div>
          <hr className="my-1 border-adm-line" />
          <button type="button" role="menuitem" onClick={onToggleTheme} className={menuItem}>
            {theme === "dark" ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {theme === "dark" ? "Light theme" : "Dark theme"}
          </button>
          <a href="/" target="_blank" rel="noreferrer" role="menuitem" className={menuItem}>
            <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            View the site
          </a>
          <hr className="my-1 border-adm-line" />
          <button
            type="button"
            role="menuitem"
            onClick={onSignOut}
            className={`${menuItem} !text-adm-coral hover:!bg-adm-coral-soft [&>svg]:!text-adm-coral`}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

type PaletteItem = {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  run: () => void;
};

function CommandPalette({
  onClose,
  theme,
  onToggleTheme,
}: {
  onClose: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const items = useMemo<PaletteItem[]>(
    () => [
      ...adminNavGroups.flatMap((group) =>
        group.modules.map((module) => ({
          id: module.to,
          label: module.label,
          group: group.label || "Go to",
          icon: module.icon,
          run: () => navigate({ to: module.to }),
        })),
      ),
      {
        id: "theme",
        label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme",
        group: "Actions",
        icon: theme === "dark" ? Sun : Moon,
        run: onToggleTheme,
      },
      {
        id: "site",
        label: "Open the storefront",
        group: "Actions",
        icon: ExternalLink,
        run: () => window.open("/", "_blank", "noopener"),
      },
    ],
    [navigate, theme, onToggleTheme],
  );

  const needle = query.trim().toLowerCase();
  const results = needle
    ? items.filter((item) => `${item.group} ${item.label}`.toLowerCase().includes(needle))
    : items;

  useEffect(() => setActive(0), [needle]);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    item.run();
  }

  let lastGroup = "";
  return (
    <div
      className="adm-scrim fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search the dashboard"
        className="adm-pop adm-shadow-lg w-full max-w-lg overflow-hidden rounded-xl border border-adm-line bg-adm-card"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, results.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          }
          if (e.key === "Enter") {
            e.preventDefault();
            choose(results[active]);
          }
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-adm-line px-4">
          <Search className="h-4 w-4 text-adm-ink-3" strokeWidth={1.75} aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls="admin-palette-results"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            aria-label="Search pages and actions"
            placeholder="Jump to a page or run an action…"
            className="h-12 min-w-0 flex-1 bg-transparent text-[14px] text-adm-ink outline-none placeholder:text-adm-ink-3 focus-visible:outline-none"
          />
          <kbd className="rounded-md bg-adm-sub px-1.5 text-[11px] leading-[18px] text-adm-ink-2">
            Esc
          </kbd>
        </div>
        <ul
          ref={listRef}
          id="admin-palette-results"
          role="listbox"
          className="max-h-80 overflow-auto p-1"
        >
          {results.map((item, index) => {
            const heading = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {heading ? (
                  <p className="px-2 pb-1 pt-2 text-[12px] font-medium text-adm-ink-3">{heading}</p>
                ) : null}
                <button
                  type="button"
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={index === active}
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(item)}
                  className="flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13.5px] text-adm-ink aria-selected:bg-adm-sub"
                >
                  <item.icon
                    className="h-4 w-4 text-adm-ink-2"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  {index === active ? (
                    <CornerDownLeft className="h-3.5 w-3.5 text-adm-ink-3" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            );
          })}
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-[13px] text-adm-ink-2">
              Nothing matches “{query}”.
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="grid gap-2">
        <span className="adm-skel h-7 w-44" />
        <span className="adm-skel h-3.5 w-full max-w-[420px]" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="adm-skel h-[104px] rounded-xl" />
        ))}
      </div>
      <span className="adm-skel h-72 rounded-xl" />
    </div>
  );
}
