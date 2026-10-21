import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowUpRight, Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { services } from "@/lib/site-data";
import { submitLead } from "@/lib/leads.functions";
import { buildCartQuoteMessage, cartEstimate, clearCart, type CartItem } from "@/lib/cart";
import { formatKES } from "@/lib/catalog-data";
import {
  logClick,
  logWhatsappLead,
  settleBeforeLeaving,
  useSiteSettings,
  waLink,
} from "@/lib/storefront";

type FormState = {
  service: string;
  scope: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  brief: string;
};

const empty: FormState = {
  service: "",
  scope: "",
  name: "",
  company: "",
  email: "",
  phone: "",
  brief: "",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// leads.details holds up to 8000 characters; leave room for the brief.
const DETAILS_LIMIT = 7900;

const steps = ["Project details", "Contact info"] as const;

export function StartProjectDialog({
  children,
  className,
  quoteItems = [],
  ...buttonProps
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  quoteItems?: CartItem[];
}) {
  // A cart quote already says what's wanted, so it skips the project step.
  const quoteMode = quoteItems.length > 0;
  const firstStep = quoteMode ? 1 : 0;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(firstStep);
  const [emailTouched, setEmailTouched] = useState(false);
  const [form, setForm] = useState<FormState>(empty);
  const [sending, setSending] = useState(false);
  const submitLeadFn = useServerFn(submitLead);
  const { data: settings } = useSiteSettings();

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const emailValid = EMAIL.test(form.email.trim());
  const canContinue =
    step === 0
      ? Boolean(form.service && form.scope)
      : Boolean(form.name.trim() && emailValid && form.name.length <= 120);

  const reset = () => {
    setStep(firstStep);
    setForm(empty);
    setEmailTouched(false);
  };

  const submit = async () => {
    setSending(true);
    const quoteMessage = quoteMode ? buildCartQuoteMessage(quoteItems, { greeting: false }) : "";
    const message = [
      quoteMode
        ? "Hello Triad Brands, I'd like a quote for these items."
        : "Hello Triad Brands, I'd like to request a quote.",
      quoteMode ? null : `Service: ${form.service}`,
      quoteMode ? null : `Starting point: ${form.scope}`,
      `Name: ${form.name}`,
      `Company: ${form.company || "Not provided"}`,
      `Email: ${form.email}`,
      form.phone ? `Phone: ${form.phone}` : null,
      `Brief: ${form.brief || "Not provided"}`,
      quoteMessage,
    ]
      .filter(Boolean)
      .join("\n");

    let saved = false;
    try {
      const details = [form.phone ? `Phone: ${form.phone}` : "", form.brief, quoteMessage]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, DETAILS_LIMIT);
      const result = await submitLeadFn({
        data: {
          name: form.name.trim(),
          email: form.email.trim(),
          company: form.company,
          service: quoteMode ? "Product quote" : form.service || "General enquiry",
          starting_point: quoteMode ? "Production only — artwork is ready" : form.scope,
          details,
        },
      });
      saved = result.ok;
    } catch {
      saved = false;
    }
    if (!saved) {
      toast.error("Your request couldn't be saved here", {
        description: "WhatsApp will still open with everything you entered.",
      });
    }

    // Cart quotes also land in the WhatsApp inbox, next to product orders.
    await settleBeforeLeaving([
      logClick({ kind: "whatsapp", label: quoteMode ? "Cart quote" : "Project brief" }),
      ...(quoteMode
        ? [
            logWhatsappLead({
              phone: form.phone.trim(),
              name: form.name.trim(),
              message,
              product_title: quoteItems
                .map((item) => item.title)
                .join(", ")
                .slice(0, 300),
            }),
          ]
        : []),
    ]);
    if (quoteMode && saved) clearCart();
    setSending(false);
    setOpen(false);
    setTimeout(reset, 300);
    window.location.assign(waLink(settings?.contacts.whatsapp, message));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setStep(firstStep);
        else setTimeout(reset, 300);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className={className} {...buttonProps}>
          {children}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border border-border/50 bg-background p-0 shadow-2xl sm:max-w-2xl">
        {/* Modern Header */}
        <div className="border-b border-border/50 bg-gradient-to-br from-muted/50 to-background px-8 py-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                <Sparkles className="h-3 w-3" />
                {quoteMode ? "Your quote" : step === 0 ? "Step 1 of 2" : "Step 2 of 2"}
              </div>
              <DialogTitle className="text-3xl font-bold tracking-tight">
                {quoteMode
                  ? "Request your quote"
                  : step === 0
                    ? "Tell us about your project"
                    : "Get in touch"}
              </DialogTitle>
              <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {quoteMode
                  ? "Add your details and we'll send your shortlist straight to WhatsApp."
                  : step === 0
                    ? "Help us understand what you're looking for. We'll respond within 2 hours."
                    : "Just a couple more details and we'll send your request directly to WhatsApp."}
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className={`border-b border-border/50 px-8 py-4 ${quoteMode ? "hidden" : ""}`}>
          <div className="flex items-center gap-3">
            {steps.map((s, i) => (
              <div key={s} className="flex flex-1 items-center gap-3">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full font-semibold transition-all ${
                    i <= step
                      ? "bg-accent text-accent-foreground shadow-sm"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i < step ? <Check className="h-4 w-4" /> : i + 1}
                </div>
                <div className="hidden flex-col sm:flex">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {s}
                  </p>
                </div>
                {i < steps.length - 1 && <div className="h-px flex-1 bg-border/30" />}
              </div>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <div className="space-y-6 px-8 py-8">
          {step === 0 && (
            <>
              <Field label="Service" required>
                <Selector
                  value={form.service}
                  onChange={(v) => set("service", v)}
                  placeholder="Select a service"
                  options={services.map((s) => s.name)}
                />
              </Field>
              <Field label="Starting point" required>
                <Selector
                  value={form.scope}
                  onChange={(v) => set("scope", v)}
                  placeholder="Where are you in the process?"
                  options={[
                    "Brand new — nothing exists yet",
                    "Refreshing an existing brand",
                    "Production only — artwork is ready",
                    "Not sure yet",
                  ]}
                />
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              {quoteMode ? (
                <div className="rounded-xl border border-border bg-muted/30 p-4">
                  <ul className="max-h-48 space-y-2 overflow-y-auto">
                    {quoteItems.map((item) => (
                      <li
                        key={item.lineId ?? item.id}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {item.quantity ?? 1} × {item.title}
                          </span>
                          {item.size || item.color ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {[item.size, item.color].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {formatKES(item.from * (item.quantity ?? 1))}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm font-semibold">
                    <span>Starting estimate</span>
                    <span className="tabular-nums">{formatKES(cartEstimate(quoteItems))}</span>
                  </div>
                </div>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" required>
                  <Input
                    name="name"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="Your name"
                    className="rounded-lg"
                  />
                </Field>
                <Field label="Company">
                  <Input
                    name="company"
                    autoComplete="organization"
                    value={form.company}
                    onChange={(e) => set("company", e.target.value)}
                    placeholder="Your company (optional)"
                    className="rounded-lg"
                  />
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Email address" required>
                  <Input
                    name="email"
                    autoComplete="email"
                    type="email"
                    inputMode="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    onBlur={() => setEmailTouched(true)}
                    aria-invalid={emailTouched && !emailValid}
                    aria-describedby={emailTouched && !emailValid ? "lead-email-error" : undefined}
                    placeholder="your@email.com"
                    className="rounded-lg"
                  />
                  {emailTouched && !emailValid ? (
                    <p id="lead-email-error" className="text-xs font-medium text-destructive">
                      Enter an email like name@company.co.ke
                    </p>
                  ) : null}
                </Field>
                <Field label="Phone / WhatsApp">
                  <Input
                    name="phone"
                    autoComplete="tel"
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value.slice(0, 30))}
                    placeholder="0712 345 678 (optional)"
                    className="rounded-lg"
                  />
                </Field>
              </div>
              <Field label="Additional details">
                <Textarea
                  rows={4}
                  value={form.brief}
                  onChange={(e) => set("brief", e.target.value)}
                  placeholder="Timeline, budget, specific requirements, or anything else we should know..."
                  className="rounded-lg"
                />
              </Field>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="border-t border-border/50 bg-muted/20 px-8 py-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(firstStep, s - 1))}
              disabled={step === firstStep}
              className="label-mono inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              disabled={!canContinue || sending}
              onClick={() => (step === 1 ? void submit() : setStep((s) => s + 1))}
              className="group inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-all hover:-translate-y-1 hover:shadow-lg active:translate-y-0 disabled:pointer-events-none disabled:opacity-50"
            >
              {step === 1 ? (
                sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening WhatsApp
                  </>
                ) : (
                  <>
                    Send to WhatsApp
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </>
                )
              ) : (
                <>
                  Continue
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
  required = false,
}: {
  label: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="space-y-2.5">
      <Label className="text-sm font-semibold text-foreground">
        {label}
        {required && <span className="ml-1 text-accent">*</span>}
      </Label>
      {children}
    </div>
  );
}

function Selector({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full rounded-lg border-border/50">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
