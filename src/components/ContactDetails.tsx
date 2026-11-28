import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultContacts, defaultSeo, logClick, useSiteSettings, waLink } from "@/lib/storefront";

/** "0700390157" -> "+254700390157"; leaves numbers that already carry a country code alone. */
function telHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return `tel:${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `tel:+254${digits.slice(1)}`;
  return `tel:${digits}`;
}

/** "0700390157" -> "0700 390 157" for Kenyan mobile numbers; otherwise unchanged. */
function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

/**
 * Phone, WhatsApp, email and location from Admin → Settings. Rendered outside the
 * CMS-built contact page and footer so a page-builder edit can never remove the
 * only ways a buyer has to reach the studio.
 */
export function ContactDetails({
  variant,
  className,
}: {
  variant: "page" | "footer";
  className?: string;
}) {
  const { data: settings } = useSiteSettings();
  const contacts = settings?.contacts ?? defaultContacts;
  const studio = settings?.seo.studio || defaultSeo.studio;

  const items = [
    contacts.phone && {
      key: "phone",
      icon: Phone,
      label: "Call",
      value: formatPhone(contacts.phone),
      href: telHref(contacts.phone),
    },
    contacts.whatsapp && {
      key: "whatsapp",
      icon: MessageCircle,
      label: "WhatsApp",
      value: "Chat with the studio",
      href: waLink(contacts.whatsapp, "Hi Triad Brands, I'd like to ask about an order"),
      external: true,
    },
    contacts.email && {
      key: "email",
      icon: Mail,
      label: "Email",
      value: contacts.email,
      href: `mailto:${contacts.email}`,
    },
    studio && { key: "studio", icon: MapPin, label: "Workshop", value: studio },
  ].filter(Boolean) as Array<{
    key: string;
    icon: typeof Phone;
    label: string;
    value: string;
    href?: string;
    external?: boolean;
  }>;

  if (!items.length) return null;

  const isPage = variant === "page";

  return (
    <section
      aria-label="Contact details"
      className={cn(
        isPage ? "mx-auto max-w-[1400px] px-3 pb-20 sm:px-6 md:px-12 md:pb-28" : "",
        className,
      )}
    >
      {isPage && (
        <>
          <div className="text-center">
            <p className="text-sm font-medium text-accent">Reach us directly</p>
            <h2 className="display mt-3 text-[clamp(1.75rem,3.4vw,2.5rem)]">
              Prefer to talk it through?
            </h2>
          </div>
        </>
      )}
      <ul
        className={cn(
          "grid gap-3 sm:grid-cols-2 lg:grid-cols-4",
          isPage ? "mt-8" : "gap-x-8 gap-y-4",
        )}
      >
        {items.map(({ key, icon: Icon, label, value, href, external }) => {
          const body = (
            <>
              {isPage ? (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              ) : (
                <Icon className="mt-0.5 h-5 w-5 shrink-0 opacity-70" aria-hidden="true" />
              )}
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-xs font-medium uppercase tracking-wide",
                    isPage ? "text-muted-foreground" : "opacity-60",
                  )}
                >
                  {label}
                </span>
                <span className="mt-1 block break-words text-base">{value}</span>
              </span>
            </>
          );
          const boxClass = cn(
            "flex min-h-11 gap-3",
            isPage &&
              "items-center rounded-[calc(var(--radius)+0.25rem)] border border-border bg-card p-4",
          );
          return (
            <li key={key}>
              {href ? (
                <a
                  href={href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  onClick={() => {
                    const kind = key === "phone" ? "tel" : key === "email" ? "email" : "whatsapp";
                    void logClick({ kind, label: `Contact details (${variant})` });
                  }}
                  className={cn(
                    boxClass,
                    "transition-colors",
                    isPage ? "hover:border-foreground/30" : "opacity-90 hover:opacity-100",
                  )}
                >
                  {body}
                </a>
              ) : (
                <div className={boxClass}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
