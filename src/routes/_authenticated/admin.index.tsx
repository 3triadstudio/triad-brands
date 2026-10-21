import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutTemplate,
  Mail,
  MessageCircle,
  MousePointer2,
  Package,
  Palette,
  Plus,
} from "lucide-react";
import {
  getDashboardMetrics,
  listLeads,
  listProducts,
  listWhatsappLeads,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  AdminError,
  AdminLoading,
  EmptyState,
  MetricCard,
  Panel,
  StatusPill,
  buttonClass,
} from "@/components/admin/ui";

export const Route = createFileRoute("/_authenticated/admin/")({ component: OverviewDashboard });

const ranges = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
];

type VelocityPoint = { day: string; clicks: number; leads: number };
type Activity = {
  id: string;
  name: string;
  detail: string;
  status: string;
  created_at: string;
  kind: "form" | "whatsapp";
};
type FormLead = {
  id: string;
  name: string | null;
  company: string | null;
  service: string | null;
  email: string;
  status: string;
  created_at: string;
};
type WhatsappLead = {
  id: string;
  name: string;
  product_title: string;
  status: string;
  created_at: string;
};
type DashboardProduct = {
  id: string;
  title: string;
  category: string;
  price_from: number;
  image_url: string | null;
  images: string[];
  featured: boolean;
  active: boolean;
};
type Delta = { direction: "up" | "down" | "flat"; label: string } | undefined;

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "10-21" (MM-DD from the metrics query) → "21 Oct". */
function dayLabel(day: string) {
  const [month, date] = day.split("-").map(Number);
  return new Date(2000, (month ?? 1) - 1, date ?? 1).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
  });
}

function relativeTime(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
}

function useDisplayName() {
  const [name, setName] = useState("");
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user.email ?? "";
      setName(email.split("@")[0] ?? "");
    });
  }, []);
  return name;
}

function OverviewDashboard() {
  const metricsFn = useServerFn(getDashboardMetrics);
  const whatsappFn = useServerFn(listWhatsappLeads);
  const formLeadsFn = useServerFn(listLeads);
  const productsFn = useServerFn(listProducts);
  const [rangeDays, setRangeDays] = useState(30);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const name = useDisplayName();

  const metrics = useQuery({
    queryKey: ["dashboard-metrics", rangeDays],
    queryFn: () => metricsFn({ data: { days: rangeDays } }),
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  });
  const whatsappLeads = useQuery({
    queryKey: ["overview-whatsapp"],
    queryFn: () => whatsappFn({}),
  });
  const formLeads = useQuery({ queryKey: ["overview-form-leads"], queryFn: () => formLeadsFn({}) });
  const products = useQuery({ queryKey: ["overview-products"], queryFn: () => productsFn({}) });

  const header = (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-[1.15] tracking-[-0.035em] md:text-[30px]">
          {greetingForHour(new Date().getHours())}
          {name ? (
            <>
              , <span className="adm-accent-name">{name}</span>
            </>
          ) : null}
        </h1>
        <p className="mt-1.5 text-[14px] text-adm-ink-2">
          How the storefront and your enquiries are doing.
        </p>
      </div>
      <div
        role="tablist"
        aria-label="Date range"
        className="adm-shadow-sm inline-flex gap-0.5 rounded-lg border border-adm-line bg-adm-card p-[3px]"
      >
        {ranges.map((range) => (
          <button
            key={range.days}
            type="button"
            role="tab"
            aria-selected={rangeDays === range.days}
            onClick={() => setRangeDays(range.days)}
            className="h-[30px] rounded-md px-3 text-[13px] font-medium text-adm-ink-2 transition-colors hover:text-adm-ink aria-selected:bg-adm-accent-soft aria-selected:text-adm-ink"
          >
            <span className="sm:hidden">{range.days}d</span>
            <span className="hidden sm:inline">{range.label}</span>
          </button>
        ))}
      </div>
    </header>
  );

  if (metrics.isPending || metrics.isError) {
    return (
      <div className="mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)] gap-6">
        {header}
        <Panel>
          {metrics.isError ? (
            <AdminError
              title="Signals are unavailable"
              detail={metrics.error instanceof Error ? metrics.error.message : "Please try again."}
              onRetry={() => void metrics.refetch()}
            />
          ) : (
            <AdminLoading label="Loading storefront signals" />
          )}
        </Panel>
      </div>
    );
  }

  const metric = metrics.data;
  const velocity = metric.velocity as VelocityPoint[];
  const half = Math.floor(velocity.length / 2);
  const velocityDelta = (key: "clicks" | "leads"): Delta => {
    if (velocity.length < 6) return undefined;
    const recent = velocity.slice(half).reduce((s, d) => s + d[key], 0);
    const prior = velocity.slice(0, half).reduce((s, d) => s + d[key], 0);
    if (recent === 0 && prior === 0) return undefined;
    if (prior === 0) return { direction: "up", label: "new" };
    const change = Math.round(((recent - prior) / prior) * 100);
    if (change === 0) return { direction: "flat", label: "steady" };
    return { direction: change > 0 ? "up" : "down", label: `${Math.abs(change)}%` };
  };

  const activities: Activity[] = [
    ...((formLeads.data ?? []) as FormLead[]).map((lead) => ({
      id: `form-${lead.id}`,
      name: lead.name || lead.company || "Website enquiry",
      detail: lead.service || lead.email,
      status: lead.status,
      created_at: lead.created_at,
      kind: "form" as const,
    })),
    ...((whatsappLeads.data ?? []) as WhatsappLead[]).map((lead) => ({
      id: `wa-${lead.id}`,
      name: lead.name || "WhatsApp enquiry",
      detail: lead.product_title || "General quote",
      status: lead.status,
      created_at: lead.created_at,
      kind: "whatsapp" as const,
    })),
  ]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 6);

  const activeProducts = ((products.data ?? []) as DashboardProduct[]).filter((p) => p.active);
  const featured = activeProducts.filter((p) => p.featured);
  const shortlist = featured.length ? featured : activeProducts;
  const spotlight = shortlist.length ? shortlist[spotlightIndex % shortlist.length] : undefined;
  const spotlightImage = spotlight?.image_url || spotlight?.images?.[0] || null;
  const comparison = `vs the ${Math.ceil(rangeDays / 2)} days before`;

  return (
    <div className="mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)] gap-6 text-adm-ink">
      {header}

      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
        <MetricCard
          index={0}
          label="Tracked clicks"
          value={metric.totalClicks.toLocaleString()}
          detail={comparison}
          icon={MousePointer2}
          delta={velocityDelta("clicks")}
        />
        <MetricCard
          index={1}
          label="Enquiries"
          value={metric.totalLeads.toLocaleString()}
          detail={velocityDelta("leads") ? comparison : "Forms and WhatsApp"}
          icon={MessageCircle}
          tone="green"
          delta={velocityDelta("leads")}
        />
        <MetricCard
          index={2}
          label="Won rate"
          value={`${metric.conversionRate}%`}
          detail="Of recorded enquiries"
          icon={Check}
          tone="blue"
        />
        <Link
          to="/admin/leads"
          className="block min-w-0 rounded-xl transition-colors [&>article]:hover:border-adm-line-2"
        >
          <MetricCard
            index={3}
            label="Waiting on you"
            value={metric.pendingLeads}
            detail={metric.pendingLeads ? "WhatsApp leads to reply to" : "All caught up"}
            icon={MessageCircle}
            tone={metric.pendingLeads ? "red" : "ink"}
          />
        </Link>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-4">
        <ChartCard
          index={4}
          title="Clicks"
          detail="Product and category taps on the storefront"
          total={metric.totalClicks}
          delta={velocityDelta("clicks")}
          data={velocity}
          dataKey="clicks"
        />
        <ChartCard
          index={5}
          title="Enquiries"
          detail="Contact forms and WhatsApp quotes"
          total={metric.totalLeads}
          delta={velocityDelta("leads")}
          data={velocity}
          dataKey="leads"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          index={6}
          title="Latest enquiries"
          detail="Newest first, across both channels"
          action={
            <Link to="/admin/leads" className={`${buttonClass.outline} h-8 px-3 text-[13px]`}>
              Inbox <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {formLeads.isPending || whatsappLeads.isPending ? (
            <AdminLoading label="Loading recent enquiries" />
          ) : activities.length === 0 ? (
            <EmptyState
              title="No enquiries yet."
              detail="New contact forms and WhatsApp quotes will show up here."
            />
          ) : (
            <ul className="divide-y divide-adm-line">
              {activities.map((activity) => (
                <li
                  key={activity.id}
                  className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 transition-colors hover:bg-adm-sub/55 md:px-6"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-adm-sub text-adm-ink-2">
                    {activity.kind === "whatsapp" ? (
                      <MessageCircle
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <Mail className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate text-[13.5px] font-semibold">{activity.name}</b>
                    <small className="block truncate text-[12.5px] text-adm-ink-2">
                      {activity.detail} · {activity.kind === "whatsapp" ? "WhatsApp" : "Form"} ·{" "}
                      {relativeTime(activity.created_at)}
                    </small>
                  </span>
                  <StatusPill status={activity.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          index={7}
          title="Featured product"
          detail={
            shortlist.length > 1
              ? `${(spotlightIndex % shortlist.length) + 1} of ${shortlist.length}`
              : "What shoppers see first"
          }
          action={
            shortlist.length > 1 ? (
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setSpotlightIndex((i) => (i - 1 + shortlist.length) % shortlist.length)
                  }
                  aria-label="Previous product"
                  className="grid h-8 w-8 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSpotlightIndex((i) => (i + 1) % shortlist.length)}
                  aria-label="Next product"
                  className="grid h-8 w-8 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null
          }
        >
          {products.isPending ? (
            <AdminLoading label="Loading catalog" />
          ) : !spotlight ? (
            <EmptyState
              title="No active products."
              detail="Add one in Catalog to feature it here."
            />
          ) : (
            <div className="grid gap-4 p-5 md:px-6">
              <div className="aspect-[16/10] overflow-hidden rounded-lg bg-adm-sub">
                {spotlightImage ? (
                  <img src={spotlightImage} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-adm-ink-3">
                    <Package className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{spotlight.title}</p>
                  <p className="mt-0.5 truncate text-[12.5px] text-adm-ink-2">
                    {spotlight.category}
                  </p>
                </div>
                <p className="shrink-0 text-[14px] font-semibold tabular-nums">
                  KES {spotlight.price_from.toLocaleString("en-KE")}
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          index={8}
          title="Most-clicked products"
          detail={`Storefront taps in the last ${rangeDays} days`}
          action={
            <Link to="/admin/catalog" className={`${buttonClass.outline} h-8 px-3 text-[13px]`}>
              Catalog <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {metric.topProducts.length === 0 ? (
            <EmptyState
              title="No product clicks yet."
              detail="Taps on product pages and WhatsApp orders will rank here."
            />
          ) : (
            <ol className="grid gap-3 px-5 py-4 md:px-6">
              {metric.topProducts.map((product) => {
                const top = metric.topProducts[0]?.clicks || 1;
                return (
                  <li
                    key={product.id}
                    className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)_auto] items-center gap-3"
                  >
                    <a
                      href={`/product/${product.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-[13.5px] font-medium hover:underline"
                    >
                      {product.title}
                    </a>
                    <span className="h-4 overflow-hidden rounded-r bg-adm-sub" aria-hidden="true">
                      <span
                        className="block h-full rounded-r bg-adm-brand"
                        style={{ width: `${Math.max(4, (product.clicks / top) * 100)}%` }}
                      />
                    </span>
                    <span className="text-[13px] tabular-nums text-adm-ink-2">
                      {product.clicks.toLocaleString()}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
        <div className="grid content-start gap-4">
          <Card index={9} title="Catalog at a glance" divided={false}>
            <dl className="grid grid-cols-2 divide-x divide-adm-line">
              <Fact label="Active products" value={metric.activeProducts.toLocaleString()} />
              <Fact
                label="Top category"
                value={metric.topCategory.name}
                detail={
                  metric.topCategory.count
                    ? `${metric.topCategory.count.toLocaleString()} clicks`
                    : undefined
                }
                icon={Palette}
              />
            </dl>
          </Card>
          <Card index={10} title="Shortcuts" divided={false}>
            <div className="flex flex-wrap gap-2 px-5 pb-5 md:px-6 md:pb-6">
              <Link to="/admin/catalog" className={buttonClass.outline}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Add a product
              </Link>
              <Link to="/admin/builder" search={{ page: "home" }} className={buttonClass.outline}>
                <LayoutTemplate className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Edit
                pages
              </Link>
              <Link to="/admin/leads" className={buttonClass.outline}>
                <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Reply to
                leads
              </Link>
              <a href="/" target="_blank" rel="noreferrer" className={buttonClass.outline}>
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> View the
                site
              </a>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({
  title,
  detail,
  action,
  index,
  divided = true,
  children,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  index: number;
  divided?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className="adm-rise adm-shadow-sm min-w-0 overflow-clip rounded-xl border border-adm-line bg-adm-card"
      style={{ "--i": index } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 md:px-6">
        <div className="min-w-0">
          <h2 className="text-[15px] leading-tight tracking-[-0.01em]">{title}</h2>
          {detail ? <p className="mt-1 break-words text-[13px] text-adm-ink-2">{detail}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {divided ? <div className="border-t border-adm-line">{children}</div> : children}
    </section>
  );
}

function Fact({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail?: string | undefined;
  icon?: typeof Palette;
}) {
  return (
    <div className="grid min-w-0 gap-1 px-5 pb-5 md:px-6">
      <dt className="flex items-center gap-1.5 text-[12.5px] text-adm-ink-2">
        {Icon ? <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" /> : null}
        {label}
      </dt>
      <dd className="truncate text-[20px] font-semibold tracking-[-0.02em]">{value}</dd>
      {detail ? <dd className="text-[12.5px] text-adm-ink-2">{detail}</dd> : null}
    </div>
  );
}

function ChartTooltip({
  active,
  label,
  payload,
  noun,
}: {
  active?: boolean;
  label?: string;
  payload?: { value?: number }[];
  noun: [singular: string, plural: string];
}) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value ?? 0;
  return (
    <div className="adm-shadow-md grid gap-px rounded-lg border border-adm-line bg-adm-card px-2.5 py-1.5">
      <span className="text-[12px] text-adm-ink-2">{label ? dayLabel(label) : ""}</span>
      <b className="text-[13px] font-semibold tabular-nums">
        {value.toLocaleString()} {value === 1 ? noun[0] : noun[1]}
      </b>
    </div>
  );
}

function ChartCard({
  title,
  detail,
  total,
  delta,
  data,
  dataKey,
  index,
}: {
  title: string;
  detail: string;
  total: number;
  delta: Delta;
  data: VelocityPoint[];
  dataKey: "clicks" | "leads";
  index: number;
}) {
  const hasData = data.some((point) => point[dataKey] > 0);
  const DeltaIcon = delta?.direction === "down" ? ArrowDownRight : ArrowUpRight;
  const ticks = data.length
    ? [data[0]!.day, data[Math.floor(data.length / 2)]!.day, data[data.length - 1]!.day]
    : [];
  return (
    <section
      className="adm-rise adm-shadow-sm min-w-0 rounded-xl border border-adm-line bg-adm-card"
      style={{ "--i": index } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-5 md:px-6">
        <div className="min-w-0">
          <h2 className="text-[15px] leading-tight tracking-[-0.01em]">{title}</h2>
          <p className="mt-1 text-[13px] text-adm-ink-2">{detail}</p>
        </div>
        <div className="shrink-0 text-right">
          <b className="block text-[20px] font-semibold leading-tight tracking-[-0.02em] tabular-nums">
            {total.toLocaleString()}
          </b>
          {delta && delta.direction !== "flat" ? (
            <span
              className={`inline-flex items-center gap-0.5 text-[12px] font-medium ${delta.direction === "up" ? "text-adm-green" : "text-adm-coral"}`}
            >
              <DeltaIcon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              {delta.label}
            </span>
          ) : null}
        </div>
      </div>
      <div
        className="adm-chart h-[200px] px-3 pb-3 pt-4 md:px-4"
        data-series={dataKey === "clicks" ? "ink" : "brand"}
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={28}
                tickCount={4}
                tick={{ fontSize: 11 }}
              />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                ticks={ticks}
                interval={0}
                tickFormatter={dayLabel}
                tick={{ fontSize: 11 }}
              />
              <RechartsTooltip
                content={
                  <ChartTooltip
                    noun={dataKey === "clicks" ? ["click", "clicks"] : ["enquiry", "enquiries"]}
                  />
                }
                cursor={{ className: "adm-chart-cursor" }}
              />
              <Bar dataKey={dataKey} radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full place-items-center rounded-lg border border-dashed border-adm-line text-[13px] text-adm-ink-2">
            Nothing in this range yet.
          </div>
        )}
      </div>
    </section>
  );
}
