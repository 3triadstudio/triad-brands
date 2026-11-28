import type { CSSProperties, ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function AdminPage({
  eyebrow,
  title,
  description,
  action,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-6 text-adm-ink">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="adm-label text-adm-ink-3">{eyebrow}</p>
          <h1 className="mt-2 break-words text-[24px] leading-[1.15] tracking-[-0.03em] md:text-[26px]">
            {title}
          </h1>
          <p className="mt-1.5 max-w-[60ch] text-[14px] text-adm-ink-2">{description}</p>
        </div>
        {action ? (
          <div className="flex max-w-full flex-wrap items-center gap-2">{action}</div>
        ) : null}
      </header>
      {children}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`adm-shadow-sm min-w-0 rounded-xl border border-adm-line bg-adm-card ${className}`}
    >
      {children}
    </section>
  );
}

export function PanelHeading({
  icon: Icon,
  title,
  detail,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-adm-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-adm-sub text-adm-ink-2">
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="break-words text-[15px] leading-tight tracking-[-0.01em]">{title}</h2>
          {detail ? <p className="mt-1 break-words text-[13px] text-adm-ink-2">{detail}</p> : null}
        </div>
      </div>
      {action ? (
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 sm:justify-end">
          {action}
        </div>
      ) : null}
    </div>
  );
}

const metricTones = {
  ink: "text-adm-ink-2",
  red: "text-adm-brand",
  green: "text-adm-green",
  amber: "text-adm-amber",
  blue: "text-adm-info",
} as const;

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "ink",
  delta,
  index = 0,
  trend,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: keyof typeof metricTones;
  delta?: { direction: "up" | "down" | "flat"; label: string } | undefined;
  index?: number;
  /** Daily values, oldest first, drawn as a small trend line in the corner. */
  trend?: number[] | undefined;
}) {
  const DeltaIcon =
    delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : Minus;
  return (
    <article className="adm-shadow-sm relative grid min-w-0 content-start gap-1.5 rounded-xl border border-adm-line bg-adm-card px-[18px] py-4">
      {trend && trend.length > 1 ? (
        <Sparkline values={trend} className={`absolute right-4 top-4 ${metricTones[tone]}`} />
      ) : null}
      <span
        className={`flex items-center gap-2 text-[13px] font-medium text-adm-ink-2 ${trend && trend.length > 1 ? "pr-16" : ""}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${metricTones[tone]}`} strokeWidth={1.75} />
        <span className="truncate">{label}</span>
      </span>
      <b className="truncate text-[20px] font-semibold leading-tight tracking-[-0.02em] tabular-nums md:text-[24px]">
        {value}
      </b>
      <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-adm-ink-2">
        {delta ? (
          <span
            className={`inline-flex shrink-0 items-center gap-0.5 font-medium tabular-nums ${
              delta.direction === "up"
                ? "text-adm-green"
                : delta.direction === "down"
                  ? "text-adm-coral"
                  : "text-adm-ink-2"
            }`}
          >
            <DeltaIcon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {delta.label}
          </span>
        ) : null}
        <span className="truncate">{delta ? `· ${detail}` : detail}</span>
      </span>
    </article>
  );
}

/** A small trend line: one stroke plus a faint flat fill under it. */
export function Sparkline({ values, className = "" }: { values: number[]; className?: string }) {
  const width = 64;
  const height = 24;
  const max = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const points = values.map(
    (value, i) => [i * step, height - 2 - (value / max) * (height - 4)] as const,
  );
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
    >
      <polygon
        points={`0,${height} ${line} ${width},${height}`}
        fill="currentColor"
        opacity="0.08"
      />
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function statusTone(normalized: string) {
  if (
    normalized.includes("won") ||
    normalized.includes("fulfilled") ||
    normalized.includes("active") ||
    normalized.includes("published")
  )
    return "border-adm-line text-adm-ink-2 before:bg-adm-green";
  if (normalized.includes("new"))
    return "border-adm-brand/35 text-adm-brand-ink before:bg-adm-brand";
  if (normalized.includes("pending") || normalized.includes("review"))
    return "border-adm-line text-adm-ink-2 before:bg-adm-amber";
  if (normalized.includes("quoted") || normalized.includes("proof") || normalized.includes("track"))
    return "border-adm-line text-adm-ink-2 before:bg-adm-info";
  if (
    normalized.includes("archived") ||
    normalized.includes("inactive") ||
    normalized.includes("draft")
  )
    return "border-adm-line text-adm-ink-2 before:bg-adm-ink-3";
  return "border-adm-coral/35 text-adm-coral before:bg-adm-coral";
}

export function StatusPill({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  return (
    <span
      className={`inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border bg-transparent px-2 text-[12px] font-medium before:h-1.5 before:w-1.5 before:rounded-full before:content-[''] ${statusTone(status.toLowerCase())}`}
    >
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${checked ? "bg-adm-accent" : "bg-adm-line"}`}
    >
      <span
        className={`absolute left-0 top-0.5 h-4 w-4 rounded-full shadow-sm transition-[translate] ${checked ? "translate-x-[16px] bg-adm-on-accent" : "translate-x-0.5 bg-white"}`}
      />
    </button>
  );
}

export const inputClass =
  "adm-shadow-sm min-h-9 min-w-0 w-full rounded-lg border border-adm-line bg-transparent px-3 py-2 text-[13.5px] text-adm-ink outline-none transition-[border-color,box-shadow] placeholder:text-adm-ink-3 focus-visible:border-adm-ink-3 focus-visible:outline-none focus-visible:[box-shadow:0_0_0_3px_var(--adm-ring)] [&>option]:bg-adm-card";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-2">
      <span className="text-[13.5px] font-medium leading-none text-adm-ink">{label}</span>
      <div>{children}</div>
    </label>
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="grid place-items-center gap-1.5 px-5 py-10 text-center">
      <p className="text-[14px] font-medium text-adm-ink">{title}</p>
      <p className="max-w-sm text-[13px] text-adm-ink-2">{detail}</p>
    </div>
  );
}

export function AdminLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="grid" role="status" aria-live="polite">
      <span className="sr-only">{label}…</span>
      {[0.62, 0.48, 0.7, 0.4].map((width, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-adm-line px-5 py-3.5 last:border-b-0 md:px-6"
          aria-hidden="true"
        >
          <span className="adm-skel h-9 w-9 shrink-0 rounded-lg" />
          <span className="grid flex-1 gap-1.5">
            <span className="adm-skel h-3" style={{ width: `${width * 100}%` }} />
            <span className="adm-skel h-2.5" style={{ width: `${width * 60}%` }} />
          </span>
          <span className="adm-skel h-[22px] w-16" />
        </div>
      ))}
    </div>
  );
}

export function AdminError({
  title = "Something went wrong",
  detail,
  onRetry,
}: {
  title?: string;
  detail: string;
  onRetry?: () => void;
}) {
  return (
    <div className="grid place-items-center gap-1.5 px-6 py-10 text-center" role="alert">
      <p className="text-[14px] font-semibold text-adm-coral">{title}</p>
      <p className="max-w-md text-[13px] leading-5 text-adm-ink-2">{detail}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`${buttonClass.outline} mt-3`}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

const buttonBase =
  "adm-shadow-sm inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-[13.5px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50";

/** Shared button looks: ink-filled primary, outline default, quiet ghost, coral danger. */
export const buttonClass = {
  primary: `${buttonBase} border-adm-accent bg-adm-accent text-adm-on-accent hover:border-adm-accent-hover hover:bg-adm-accent-hover`,
  outline: `${buttonBase} border-adm-line bg-adm-inset text-adm-ink hover:bg-adm-sub`,
  ghost: `${buttonBase} border-transparent bg-transparent text-adm-ink-2 shadow-none hover:bg-adm-sub hover:text-adm-ink`,
  danger: `${buttonBase} border-adm-line bg-adm-inset text-adm-coral hover:border-adm-coral/30 hover:bg-adm-coral-soft`,
};

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  size = "default",
  actions,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onClose: () => void;
  /** "wide" fits a two-column editor: main fields left, settings cards right. */
  size?: "default" | "wide";
  /** Buttons shown in the header beside the close button (e.g. Discard / Save). */
  actions?: ReactNode;
}) {
  return (
    <div
      className="adm-scrim fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
        className={`adm-pop adm-shadow-lg flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-xl border border-adm-line sm:max-h-[90vh] sm:rounded-xl ${
          size === "wide" ? "bg-adm-inset sm:max-w-[1080px]" : "bg-adm-card sm:max-w-[600px]"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-adm-line bg-adm-card py-4 pl-6 pr-4">
          <div className="min-w-0">
            <h2 id="admin-modal-title" className="break-words text-[17px] leading-tight">
              {title}
            </h2>
            <p className="mt-1 break-words text-[13px] text-adm-ink-2">{subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions ? <div className="hidden items-center gap-2 sm:flex">{actions}</div> : null}
            <button
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-adm-ink-2 transition-colors hover:bg-adm-sub hover:text-adm-ink"
              aria-label="Close"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
}

/** A titled card inside a wide editor, like "Pricing" or "Organization". */
export function EditorCard({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section className="adm-shadow-sm min-w-0 rounded-xl border border-adm-line bg-adm-card p-5">
      <h3 className="text-[14.5px] font-semibold leading-tight tracking-[-0.01em]">{title}</h3>
      {detail ? <p className="mt-1 text-[12.5px] text-adm-ink-2">{detail}</p> : null}
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

export function ModalFooter({
  onCancel,
  onSave,
  onDelete,
  saving,
}: {
  onCancel: () => void;
  onSave: () => void;
  onDelete?: () => void;
  saving?: boolean;
}) {
  return (
    <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-adm-line bg-adm-card px-6 py-4">
      {onDelete ? (
        <button type="button" onClick={onDelete} className={buttonClass.danger}>
          Delete
        </button>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className={buttonClass.outline}>
          Cancel
        </button>
        <button type="button" onClick={onSave} disabled={saving} className={buttonClass.primary}>
          {saving ? (
            <span
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent"
              aria-hidden="true"
            />
          ) : null}
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
