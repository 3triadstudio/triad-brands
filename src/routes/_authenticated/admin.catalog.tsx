import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Eye, Package, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { deleteProduct, listProducts, upsertProduct, uploadAsset } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_COLORS,
  formatOptionList,
  parseOptionList,
  sizeOptions,
} from "@/lib/product-options";
import { formatTierText, normalizeTiers, parseTierText, type PriceTier } from "@/lib/bulk-pricing";
import {
  AdminPage,
  AdminError,
  AdminLoading,
  EditorCard,
  EmptyState,
  Field,
  Modal,
  ModalFooter,
  Panel,
  PanelHeading,
  StatusPill,
  Toggle,
  buttonClass,
  inputClass,
} from "@/components/admin/ui";

export const Route = createFileRoute("/_authenticated/admin/catalog")({
  component: CatalogManager,
});

type Product = {
  id?: string;
  title: string;
  sku: string;
  subtitle: string;
  description: string;
  category: string;
  badges: string[];
  price_from: number;
  sale_price: number | null;
  stock_quantity: number;
  image_url: string | null;
  images: string[];
  whatsapp_payload: string;
  featured: boolean;
  active: boolean;
  sort_order: number;
  // Absent until the product_options migration is applied; null = defaults.
  size_options?: string[] | null | undefined;
  color_options?: string[] | null | undefined;
  // Absent until the product_bulk_terms migration is applied.
  min_order_qty?: number | null | undefined;
  lead_time?: string | null | undefined;
  price_tiers?: unknown;
};

const blank: Product = {
  title: "",
  sku: "",
  subtitle: "",
  description: "",
  category: "Apparel & Wearables",
  badges: [],
  price_from: 0,
  sale_price: null,
  stock_quantity: 0,
  image_url: null,
  images: [],
  whatsapp_payload: "",
  featured: false,
  active: true,
  sort_order: 0,
};

const baseCategories = [
  "Apparel & Wearables",
  "Drinkware & Office",
  "Event & Exhibition",
  "Promotional Merchandise",
];

/** Hard-coded list ∪ whatever the catalog already uses ∪ the draft's own value. */
function categoryOptions(products: { category: string }[], extra?: string) {
  const seen = new Set(baseCategories);
  for (const p of products) if (p.category?.trim()) seen.add(p.category.trim());
  if (extra?.trim()) seen.add(extra.trim());
  return [...seen].sort((a, b) => a.localeCompare(b));
}

const toInt = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0);

/** Problems that would make the save fail (or ship a broken listing). */
function validateProduct(product: Product): string | null {
  if (!product.title.trim()) return "Give the product a title.";
  if (!product.category.trim()) return "Choose a category.";
  const price = toInt(product.price_from);
  if (product.sale_price !== null && toInt(product.sale_price) >= price)
    return `Sale price must be lower than the regular price (KES ${price.toLocaleString("en-KE")}).`;
  return null;
}

/**
 * Comma-separated configurator options. Parsed on blur so typing a comma isn't
 * swallowed; blank means the storefront default and "none" hides the picker.
 */
function OptionListField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string[] | null | undefined;
  placeholder: string;
  onChange: (value: string[] | null | undefined) => void;
}) {
  return (
    <Field label={`${label} (comma separated)`}>
      <input
        defaultValue={formatOptionList(value)}
        placeholder={placeholder}
        onBlur={(event) => {
          const parsed = parseOptionList(event.target.value);
          // Leave the field out entirely when it was never set, so saving still
          // works before the product_options migration is applied.
          onChange(parsed === null && value === undefined ? undefined : parsed);
        }}
        className={inputClass}
      />
      <span className="mt-1.5 block text-[12px] text-adm-ink-3">
        Leave blank for the default, or type “none” to hide this picker.
      </span>
    </Field>
  );
}

/**
 * Quantity price breaks, one per line ("50: 750"). Parsed on blur so a
 * half-typed line isn't rejected mid-edit; unreadable lines are listed.
 */
function PriceTiersField({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (tiers: PriceTier[] | null) => void;
}) {
  const [invalid, setInvalid] = useState<string[]>([]);
  return (
    <Field label="Price breaks (quantity: unit price in KES)">
      <textarea
        rows={3}
        defaultValue={formatTierText(normalizeTiers(value))}
        placeholder={"50: 750\n200: 650"}
        onBlur={(event) => {
          const parsed = parseTierText(event.target.value);
          setInvalid(parsed.invalid);
          onChange(parsed.tiers.length ? parsed.tiers : null);
        }}
        className={inputClass}
      />
      {invalid.length ? (
        <span className="mt-1.5 block text-[12px] text-adm-coral" role="alert">
          Couldn’t read: {invalid.join(", ")}. Use one “quantity: price” per line.
        </span>
      ) : (
        <span className="mt-1.5 block text-[12px] text-adm-ink-3">
          One break per line. The regular price applies below the first break.
        </span>
      )}
    </Field>
  );
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

function CatalogManager() {
  const list = useServerFn(listProducts);
  const save = useServerFn(upsertProduct);
  const remove = useServerFn(deleteProduct);
  const upload = useServerFn(uploadAsset);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Product | null>(null);
  const [viewing, setViewing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [uploading, setUploading] = useState(false);

  const products = useQuery({ queryKey: ["admin-products"], queryFn: () => list({}) });
  // The bulk-terms fields only appear once the product_bulk_terms migration has
  // added the columns; before that, saving them would fail.
  const bulkColumns = (products.data ?? []).some(
    (row) => typeof row === "object" && row !== null && "min_order_qty" in row,
  );

  useEffect(() => {
    const channel = supabase
      .channel("admin-products-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-products"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  const mutation = useMutation({
    mutationFn: (product: Product) => {
      // The gallery is the source of truth: the cover is always its first image,
      // so removing an image (or all of them) really removes it.
      const images = product.images.filter(Boolean);
      return save({
        data: {
          ...product,
          images,
          image_url: images[0] ?? null,
          price_from: toInt(product.price_from),
          sale_price: product.sale_price === null ? null : toInt(product.sale_price),
          stock_quantity: toInt(product.stock_quantity),
          // Only sent once the product_bulk_terms columns exist (see bulkColumns).
          ...("min_order_qty" in product
            ? {
                min_order_qty:
                  product.min_order_qty && toInt(product.min_order_qty) > 1
                    ? toInt(product.min_order_qty)
                    : null,
              }
            : {}),
          ...("lead_time" in product ? { lead_time: product.lead_time?.trim() || null } : {}),
          ...("price_tiers" in product
            ? {
                price_tiers: normalizeTiers(product.price_tiers).length
                  ? normalizeTiers(product.price_tiers)
                  : null,
              }
            : {}),
        } as never,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      setDraft(null);
      toast.success("Product saved");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not save product"),
  });
  const destroy = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Product removed");
    },
    onError: () => toast.error("Could not remove product"),
  });

  // Legacy rows may only have image_url; fold it into the gallery so editing
  // starts from what the storefront shows.
  const rows = ((products.data ?? []) as Product[]).map((row) => ({
    ...row,
    images: row.images?.length ? row.images : row.image_url ? [row.image_url] : [],
  }));
  const allCategories = categoryOptions(rows);
  const draftCategories = draft ? categoryOptions(rows, draft.category) : allCategories;
  const draftError = draft ? validateProduct(draft) : null;
  const saleError =
    draft && draft.sale_price !== null && toInt(draft.sale_price) >= toInt(draft.price_from)
      ? "Must be lower than the regular price."
      : null;
  const filtered = rows.filter((row) => {
    const matchesQuery = `${row.title} ${row.subtitle}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === "All categories" || row.category === category;
    return matchesQuery && matchesCategory;
  });

  async function uploadImage(file: File) {
    setUploading(true);
    const toastId = toast.loading(`Uploading ${file.name}…`);
    try {
      const base64 = await fileToBase64(file);
      const { publicUrl } = await upload({
        data: { folder: "products", filename: file.name, contentType: file.type, base64 },
      });
      setDraft((current) =>
        current
          ? {
              ...current,
              images: [...current.images, publicUrl],
              image_url: current.images[0] ?? publicUrl,
            }
          : current,
      );
      toast.success("Image uploaded", { id: toastId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload image", {
        id: toastId,
      });
    } finally {
      setUploading(false);
    }
  }

  return (
    <AdminPage
      eyebrow="Catalog"
      title="Everything your customers can order."
      description="Products, pricing, badges, and storefront visibility, synced live."
      action={
        <button
          type="button"
          onClick={() => setDraft({ ...blank })}
          className={buttonClass.primary}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add product
        </button>
      }
    >
      <Panel>
        <PanelHeading
          icon={Package}
          title="Product manager"
          detail={`${rows.length} products · ${rows.filter((r) => r.active).length} visible`}
          action={<StatusPill status="Realtime connected" />}
        />
        <div className="grid gap-3 border-b border-adm-line p-4 md:grid-cols-[minmax(0,1fr)_200px]">
          <label className="flex min-h-9 items-center gap-2 rounded-lg border border-adm-line bg-transparent px-3 text-adm-ink-2">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search catalog…"
              aria-label="Search catalog"
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-adm-ink outline-none placeholder:text-adm-ink-3"
            />
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className={inputClass}
          >
            <option>All categories</option>
            {allCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {products.isPending ? (
          <AdminLoading label="Loading catalog" />
        ) : products.isError ? (
          <AdminError
            detail="The catalog could not be loaded."
            onRetry={() => void products.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No products yet"
            detail="Add the first product to populate the storefront."
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="No products match" detail="Try a different search term or category." />
        ) : (
          <div role="table" aria-label="Products" className="min-w-0">
            <div
              role="row"
              className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_110px_132px] items-center gap-4 border-b border-adm-line bg-adm-sub/60 px-5 py-2.5 text-[12px] font-medium text-adm-ink-2 md:grid md:px-6"
            >
              <span role="columnheader">Product</span>
              <span role="columnheader">Category</span>
              <span role="columnheader" className="text-right">
                Price
              </span>
              <span role="columnheader">Status</span>
              <span role="columnheader" className="sr-only">
                Actions
              </span>
            </div>
            {filtered.map((row) => {
              const onSale = row.sale_price !== null && row.sale_price < row.price_from;
              return (
                <div
                  key={row.id}
                  role="row"
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-adm-line px-5 py-3 last:border-b-0 transition-colors hover:bg-adm-sub/50 md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_110px_132px] md:px-6"
                >
                  <div role="cell" className="flex min-w-0 items-center gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-adm-line bg-adm-sub">
                      {row.images[0] ? (
                        <img src={row.images[0]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full place-items-center text-adm-ink-3">
                          <Package className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setDraft({ ...row })}
                        className="block max-w-full truncate text-left text-[13.5px] font-semibold text-adm-ink hover:underline"
                      >
                        {row.title}
                      </button>
                      <p className="mt-0.5 truncate text-[12.5px] text-adm-ink-2">
                        {row.sku ? `${row.sku} · ` : ""}
                        {row.subtitle || "No subtitle yet"}
                      </p>
                    </div>
                  </div>
                  <span
                    role="cell"
                    className="hidden min-w-0 truncate text-[13px] text-adm-ink-2 md:block"
                  >
                    {row.category}
                  </span>
                  <span
                    role="cell"
                    className="order-last col-span-2 text-[13.5px] font-semibold tabular-nums text-adm-ink md:order-none md:col-span-1 md:text-right"
                  >
                    {onSale ? (
                      <s className="mr-1.5 font-normal text-adm-ink-3">
                        {row.price_from.toLocaleString("en-KE")}
                      </s>
                    ) : null}
                    KES {(onSale ? row.sale_price! : row.price_from).toLocaleString("en-KE")}
                    <span className="ml-2 font-normal text-adm-ink-3 md:hidden">
                      · {row.category}
                    </span>
                  </span>
                  <span role="cell" className="hidden md:block">
                    <StatusPill status={row.active ? "Active" : "Draft"} />
                  </span>
                  <div role="cell" className="flex items-center justify-end gap-0.5">
                    <span className="mr-1 md:hidden">
                      <StatusPill status={row.active ? "Active" : "Draft"} />
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewing(row)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink"
                      aria-label={`Preview ${row.title}`}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...row })}
                      className="grid h-8 w-8 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink"
                      aria-label={`Edit ${row.title}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {row.id ? (
                      <a
                        href={`/product/${row.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hidden h-8 w-8 place-items-center rounded-lg text-adm-ink-2 hover:bg-adm-sub hover:text-adm-ink sm:grid"
                        aria-label={`View ${row.title} on site (opens in a new tab)`}
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeleting(row)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-adm-ink-3 hover:bg-adm-coral-soft hover:text-adm-coral"
                      aria-label={`Delete ${row.title}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {draft ? (
        <Modal
          size="wide"
          title={draft.id ? draft.title || "Edit product" : "Add product"}
          subtitle={
            draft.id
              ? "Changes go live on the storefront when you save."
              : "Fill in the details, then save to publish it."
          }
          onClose={() => setDraft(null)}
          actions={
            <>
              <button type="button" onClick={() => setDraft(null)} className={buttonClass.outline}>
                Discard
              </button>
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => {
                  if (draftError) {
                    toast.error(draftError);
                    return;
                  }
                  mutation.mutate(draft);
                }}
                className={buttonClass.primary}
              >
                {mutation.isPending ? "Saving…" : draft.id ? "Save" : "Add product"}
              </button>
            </>
          }
        >
          <div className="grid gap-4 p-4 md:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* Main column: what the product is, how it looks, what it costs. */}
            <div className="grid min-w-0 content-start gap-4">
              <EditorCard title="Product">
                <Field label="Title">
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Subtitle">
                  <input
                    value={draft.subtitle}
                    onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Description">
                  <textarea
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    className={`${inputClass} min-h-24 resize-y`}
                  />
                </Field>
              </EditorCard>

              <EditorCard
                title="Media"
                detail={
                  draft.images.length
                    ? `${draft.images.length} uploaded · the first image is the cover`
                    : "Square photos on a plain background look best."
                }
              >
                <div>
                  {draft.images.length > 0 ? (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {draft.images.map((img, idx) => (
                        <div
                          key={`${img}-${idx}`}
                          className="group relative overflow-hidden rounded-lg border border-adm-line"
                        >
                          <img src={img} alt="" className="aspect-square w-full object-cover" />
                          {idx === 0 ? (
                            <span className="absolute bottom-1 left-1 rounded-md border border-adm-line bg-adm-card px-1.5 text-[11px] font-medium text-adm-ink-2">
                              Cover
                            </span>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((c) => {
                                if (!c) return c;
                                const images = c.images.filter((_, i) => i !== idx);
                                return { ...c, images, image_url: images[0] ?? null };
                              })
                            }
                            className="absolute right-1 top-1 flex rounded-md border border-adm-line bg-adm-card p-1 text-adm-coral hover:bg-adm-coral-soft focus-visible:flex sm:hidden sm:group-hover:flex sm:group-focus-within:flex"
                            aria-label={`Remove image ${idx + 1}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <label className="mt-3 block cursor-pointer rounded-lg border border-dashed border-adm-line bg-adm-sub p-4 text-center hover:border-adm-ink-3 focus-within:border-adm-ink-3">
                    <Upload className="mx-auto h-5 w-5 text-adm-ink-3" aria-hidden="true" />
                    <p className="mt-1.5 text-[13px] font-medium text-adm-ink">
                      {uploading ? "Uploading…" : "Add images"}
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const files = Array.from(e.currentTarget.files ?? []);
                        // Clear so picking the same file again still fires onChange.
                        e.currentTarget.value = "";
                        files.forEach((f) => void uploadImage(f));
                      }}
                    />
                  </label>
                </div>
              </EditorCard>

              <EditorCard title="Pricing">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Price from (KES)">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={draft.price_from}
                      onChange={(e) => setDraft({ ...draft, price_from: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Sale price (KES)">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      aria-invalid={saleError ? true : undefined}
                      value={draft.sale_price ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          sale_price: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className={`${inputClass} ${saleError ? "border-adm-coral" : ""}`}
                      placeholder="Optional"
                    />
                    {saleError ? (
                      <span className="mt-1.5 block text-[12px] text-adm-coral" role="alert">
                        {saleError}
                      </span>
                    ) : null}
                  </Field>
                </div>
                {bulkColumns ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Minimum order (units)">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={draft.min_order_qty ?? ""}
                        placeholder="No minimum"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            min_order_qty: e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Lead time">
                      <input
                        maxLength={80}
                        value={draft.lead_time ?? ""}
                        placeholder="e.g. 5–7 working days"
                        onChange={(e) => setDraft({ ...draft, lead_time: e.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <PriceTiersField
                        key={`tiers-${draft.id ?? "new"}`}
                        value={draft.price_tiers}
                        onChange={(price_tiers) => setDraft({ ...draft, price_tiers })}
                      />
                    </div>
                  </div>
                ) : null}
              </EditorCard>

              <EditorCard title="Variations" detail="Leave a list empty to use the defaults shown.">
                <OptionListField
                  key={`sizes-${draft.id ?? "new"}`}
                  label="Sizes"
                  value={draft.size_options}
                  placeholder={
                    draft.size_options === undefined || draft.size_options === null
                      ? `Default: ${sizeOptions(draft).join(", ") || "no size picker"}`
                      : ""
                  }
                  onChange={(size_options) => setDraft({ ...draft, size_options })}
                />
                <OptionListField
                  key={`colors-${draft.id ?? "new"}`}
                  label="Colours"
                  value={draft.color_options}
                  placeholder={`Default: ${DEFAULT_COLORS.join(", ")}`}
                  onChange={(color_options) => setDraft({ ...draft, color_options })}
                />
              </EditorCard>
            </div>

            {/* Side column: status, organisation, stock and the WhatsApp text. */}
            <div className="grid min-w-0 content-start gap-4">
              <EditorCard title="Status">
                <label className="flex items-center justify-between gap-3 text-[13.5px] font-medium text-adm-ink">
                  <span>
                    Visible on the storefront
                    <span className="mt-0.5 block text-[12px] font-normal text-adm-ink-2">
                      Hidden products stay here as drafts.
                    </span>
                  </span>
                  <Toggle
                    checked={draft.active}
                    onChange={(v) => setDraft({ ...draft, active: v })}
                    label="Product visible"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-[13.5px] font-medium text-adm-ink">
                  <span>
                    Featured
                    <span className="mt-0.5 block text-[12px] font-normal text-adm-ink-2">
                      Shown first on the home page.
                    </span>
                  </span>
                  <Toggle
                    checked={draft.featured}
                    onChange={(v) => setDraft({ ...draft, featured: v })}
                    label="Product featured"
                  />
                </label>
              </EditorCard>

              <EditorCard title="Organization">
                <Field label="Category">
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    className={inputClass}
                  >
                    {draftCategories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="SKU">
                  <input
                    value={draft.sku}
                    onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Badges (comma separated)">
                  <input
                    value={draft.badges.join(", ")}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        badges: e.target.value
                          .split(",")
                          .map((b) => b.trim())
                          .filter(Boolean),
                      })
                    }
                    className={inputClass}
                    placeholder="Screen print, Embroidery"
                  />
                </Field>
              </EditorCard>

              <EditorCard title="Inventory">
                <Field label="Stock quantity">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={draft.stock_quantity}
                    onChange={(e) => setDraft({ ...draft, stock_quantity: Number(e.target.value) })}
                    className={inputClass}
                  />
                </Field>
              </EditorCard>

              <EditorCard
                title="WhatsApp message"
                detail="Pre-filled when a customer orders this product."
              >
                <Field label="WhatsApp payload">
                  <textarea
                    value={draft.whatsapp_payload}
                    onChange={(e) => setDraft({ ...draft, whatsapp_payload: e.target.value })}
                    className={`${inputClass} min-h-20 resize-y`}
                    placeholder="Hi Triad, I would like a quote for…"
                  />
                </Field>
              </EditorCard>
            </div>
          </div>
          <div className="sm:hidden">
            <ModalFooter
              onCancel={() => setDraft(null)}
              onSave={() => {
                if (draftError) {
                  toast.error(draftError);
                  return;
                }
                mutation.mutate(draft);
              }}
              saving={mutation.isPending}
            />
          </div>
        </Modal>
      ) : null}

      {viewing ? (
        <Modal
          title="Catalog preview"
          subtitle="Live item details"
          onClose={() => setViewing(null)}
        >
          <div className="grid gap-5 p-5 md:grid-cols-[repeat(2,minmax(0,1fr))] md:p-6">
            <div className="aspect-square overflow-hidden rounded-lg bg-adm-sub">
              {viewing.images[0] ? (
                <img
                  src={viewing.images[0]}
                  alt={viewing.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-adm-ink-3">
                  <Package className="h-10 w-10" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <StatusPill status={viewing.active ? "Active" : "Draft"} />
              <h3 className="mt-4 break-words text-[20px] font-semibold leading-tight tracking-[-0.02em] text-adm-ink">
                {viewing.title}
              </h3>
              <p className="mt-2 break-words text-[13.5px] text-adm-ink-2">{viewing.subtitle}</p>
              <p className="mt-6 text-[22px] font-semibold tabular-nums text-adm-ink">
                KES{" "}
                {(viewing.sale_price !== null && viewing.sale_price < viewing.price_from
                  ? viewing.sale_price
                  : viewing.price_from
                ).toLocaleString("en-KE")}
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {viewing.badges.map((b) => (
                  <span
                    key={b}
                    className="rounded-md border border-adm-line px-2 py-0.5 text-[12px] text-adm-ink-2"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {viewing.id ? (
                  <a
                    href={`/product/${viewing.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`${buttonClass.outline} h-8 px-3 text-[13px]`}
                  >
                    View on site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
                {viewing.images[0] ? (
                  <a
                    href={viewing.images[0]}
                    target="_blank"
                    rel="noreferrer"
                    className={`${buttonClass.ghost} h-8 px-3 text-[13px]`}
                  >
                    Open full image <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </Modal>
      ) : null}

      {deleting ? (
        <Modal
          title="Delete product?"
          subtitle={`This will remove ${deleting.title} from the catalog.`}
          onClose={() => setDeleting(null)}
        >
          <div className="p-5 md:p-6">
            <p className="rounded-lg bg-adm-coral-soft px-4 py-3 text-[13.5px] text-adm-coral">
              This action cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t border-adm-line p-5 md:p-6">
            <button type="button" onClick={() => setDeleting(null)} className={buttonClass.outline}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (deleting.id) destroy.mutate(deleting.id);
                setDeleting(null);
              }}
              className={buttonClass.danger}
            >
              Delete
            </button>
          </div>
        </Modal>
      ) : null}
    </AdminPage>
  );
}
