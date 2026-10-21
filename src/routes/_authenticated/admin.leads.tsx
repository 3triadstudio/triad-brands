import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  ExternalLink,
  Eye,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteLead,
  deleteWhatsappLead,
  listLeads,
  listWhatsappLeads,
  updateLead,
  updateWhatsappLead,
} from "@/lib/admin.functions";
import { normalizeWhatsappNumber } from "@/lib/storefront";
import { supabase } from "@/integrations/supabase/client";
import {
  AdminError,
  AdminLoading,
  AdminPage,
  EmptyState,
  Modal,
  Panel,
  PanelHeading,
  StatusPill,
  buttonClass,
  inputClass,
} from "@/components/admin/ui";

export const Route = createFileRoute("/_authenticated/admin/leads")({ component: LeadsInbox });

type FormLead = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  service: string | null;
  starting_point: string | null;
  budget: string | null;
  timeline: string | null;
  details: string | null;
  notes: string | null;
  status: "new" | "in_review" | "won" | "archived";
  created_at: string;
};
type WhatsappLead = {
  id: string;
  name: string;
  phone: string;
  message: string;
  product_title: string;
  source: string | null;
  status: "pending" | "quoted" | "art_proof_sent" | "fulfilled";
  created_at: string;
};
type Tab = "whatsapp" | "form";
type Selection = { kind: Tab; id: string };
type PendingDelete = { kind: Tab; id: string; name: string };

const formStatuses: FormLead["status"][] = ["new", "in_review", "won", "archived"];
const waStatuses: WhatsappLead["status"][] = ["pending", "quoted", "art_proof_sent", "fulfilled"];

const statusLabel = (s: string) => {
  const label = s.replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

function formatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Storefront enquiries often have no phone: the shopper messages from their own
 * WhatsApp, so the number lives in that chat. normalizeWhatsappNumber falls back
 * to the business number for empty input, so guard before building links.
 */
const hasPhone = (phone: string | null | undefined) => /\d/.test(phone ?? "");
const NO_PHONE = "Phone shared in WhatsApp";
const waChatLink = (phone: string) => `https://wa.me/${normalizeWhatsappNumber(phone)}`;
const telLink = (phone: string) => `tel:+${normalizeWhatsappNumber(phone)}`;

/* ---------------------------------------------------------------------- */
/* CSV export                                                             */
/* ---------------------------------------------------------------------- */

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from evaluating customer-supplied text as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const body = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  // BOM so Excel reads UTF-8 (names, currency symbols) correctly.
  const blob = new Blob(["﻿", body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/* ---------------------------------------------------------------------- */
/* Page                                                                   */
/* ---------------------------------------------------------------------- */

function LeadsInbox() {
  const [tab, setTab] = useState<Tab>("whatsapp");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Selection | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const qc = useQueryClient();

  const listFormFn = useServerFn(listLeads);
  const updateFormFn = useServerFn(updateLead);
  const deleteFormFn = useServerFn(deleteLead);
  const listWaFn = useServerFn(listWhatsappLeads);
  const updateWaFn = useServerFn(updateWhatsappLead);
  const deleteWaFn = useServerFn(deleteWhatsappLead);

  const formLeads = useQuery({ queryKey: ["admin-form-leads"], queryFn: () => listFormFn({}) });
  const waLeads = useQuery({ queryKey: ["admin-whatsapp-leads"], queryFn: () => listWaFn({}) });

  useEffect(() => {
    const channel = supabase
      .channel("admin-leads-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-form-leads"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_leads" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-whatsapp-leads"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  const formStatusMutation = useMutation({
    mutationFn: (input: { id: string; status: FormLead["status"] }) =>
      updateFormFn({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-form-leads"] });
      toast.success("Status updated");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not update status"),
  });
  const formNotesMutation = useMutation({
    mutationFn: (input: { id: string; notes: string | null }) => updateFormFn({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-form-leads"] });
      toast.success("Notes saved");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not save notes"),
  });
  const formDeleteMutation = useMutation({
    mutationFn: (id: string) => deleteFormFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-form-leads"] });
      toast.success("Lead removed");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not remove lead"),
  });
  const waStatusMutation = useMutation({
    mutationFn: (input: { id: string; status: WhatsappLead["status"] }) =>
      updateWaFn({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-whatsapp-leads"] });
      toast.success("Status updated");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not update status"),
  });
  const waDeleteMutation = useMutation({
    mutationFn: (id: string) => deleteWaFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-whatsapp-leads"] });
      toast.success("Lead removed");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not remove lead"),
  });

  const formRows = (formLeads.data ?? []) as FormLead[];
  const waRows = (waLeads.data ?? []) as WhatsappLead[];
  const pendingWa = waRows.filter((r) => r.status === "pending").length;

  const needle = query.trim().toLowerCase();
  const filteredForm = formRows.filter((r) =>
    `${r.name} ${r.email} ${r.company ?? ""} ${r.service ?? ""}`.toLowerCase().includes(needle),
  );
  const filteredWa = waRows.filter((r) =>
    `${r.name} ${r.phone} ${r.product_title} ${r.message}`.toLowerCase().includes(needle),
  );

  // Look the open lead up in live data so realtime updates show in the modal.
  const selectedForm =
    selected?.kind === "form" ? formRows.find((r) => r.id === selected.id) : undefined;
  const selectedWa =
    selected?.kind === "whatsapp" ? waRows.find((r) => r.id === selected.id) : undefined;

  function askDelete(kind: Tab, id: string, name: string) {
    setSelected(null);
    setPendingDelete({ kind, id, name: name || "this lead" });
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "form") formDeleteMutation.mutate(pendingDelete.id);
    else waDeleteMutation.mutate(pendingDelete.id);
    setPendingDelete(null);
  }

  function exportCsv() {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "form") {
      downloadCsv(
        `form-leads-${stamp}.csv`,
        [
          "Received",
          "Name",
          "Email",
          "Company",
          "Service",
          "Starting point",
          "Budget",
          "Timeline",
          "Status",
          "Details",
          "Notes",
        ],
        filteredForm.map((r) => [
          r.created_at,
          r.name,
          r.email,
          r.company,
          r.service,
          r.starting_point,
          r.budget,
          r.timeline,
          r.status,
          r.details,
          r.notes,
        ]),
      );
    } else {
      downloadCsv(
        `whatsapp-leads-${stamp}.csv`,
        ["Received", "Name", "Phone", "Product", "Status", "Source", "Message"],
        filteredWa.map((r) => [
          r.created_at,
          r.name,
          r.phone,
          r.product_title,
          r.status,
          r.source,
          r.message,
        ]),
      );
    }
  }

  const visibleCount = tab === "form" ? filteredForm.length : filteredWa.length;
  const tabButton = (value: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(value)}
      aria-pressed={tab === value}
      className={`h-7 rounded-md px-3 text-[13px] font-medium transition-colors ${tab === value ? "adm-shadow-sm bg-adm-card text-adm-ink" : "text-adm-ink-2 hover:text-adm-ink"}`}
    >
      {label}
    </button>
  );

  return (
    <AdminPage
      eyebrow="Leads"
      title="Turn conversations into orders."
      description="Every WhatsApp inquiry and website form submission in one operational feed."
      action={<StatusPill status={`${pendingWa} pending`} />}
    >
      <Panel>
        <PanelHeading
          icon={MessageCircle}
          title="Lead inbox"
          detail={`${formRows.length + waRows.length} total enquiries`}
          action={
            <>
              <div className="inline-flex rounded-lg border border-adm-line bg-adm-sub p-0.5">
                {tabButton("whatsapp", `WhatsApp (${waRows.length})`)}
                {tabButton("form", `Forms (${formRows.length})`)}
              </div>
              <button
                type="button"
                onClick={exportCsv}
                disabled={visibleCount === 0}
                className={`${buttonClass.outline} h-8 px-3 text-[13px]`}
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Export CSV
              </button>
            </>
          }
        />
        <div className="border-b border-adm-line px-5 py-3 md:px-6">
          <label className="flex min-h-9 items-center gap-2 rounded-lg border border-adm-line bg-transparent px-3 text-adm-ink-2">
            <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search leads"
              placeholder={
                tab === "whatsapp"
                  ? "Search name, phone, product, or message…"
                  : "Search name, email, company, or service…"
              }
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-adm-ink outline-none placeholder:text-adm-ink-3"
            />
          </label>
        </div>

        {tab === "whatsapp" ? (
          waLeads.isPending ? (
            <AdminLoading label="Loading WhatsApp inquiries" />
          ) : waLeads.isError ? (
            <AdminError
              detail="The inquiry feed could not be loaded."
              onRetry={() => void waLeads.refetch()}
            />
          ) : filteredWa.length === 0 ? (
            <EmptyState
              title={waRows.length ? "No matching inquiries" : "No WhatsApp inquiries"}
              detail={
                waRows.length
                  ? "Try a different search term."
                  : "When a customer starts an order conversation, it will appear here."
              }
            />
          ) : (
            <ul className="divide-y divide-adm-line">
              {filteredWa.map((lead) => (
                <LeadRow
                  key={lead.id}
                  name={lead.name || "Unknown customer"}
                  contactIcon={<Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />}
                  contact={hasPhone(lead.phone) ? lead.phone : NO_PHONE}
                  title={lead.product_title || "General quote"}
                  detail={lead.message || "No message captured"}
                  createdAt={lead.created_at}
                  status={lead.status}
                  statuses={waStatuses}
                  onStatus={(status) =>
                    waStatusMutation.mutate({
                      id: lead.id,
                      status: status as WhatsappLead["status"],
                    })
                  }
                  onOpen={() => setSelected({ kind: "whatsapp", id: lead.id })}
                  onDelete={() => askDelete("whatsapp", lead.id, lead.name)}
                  extraAction={
                    hasPhone(lead.phone) ? (
                      <a
                        href={waChatLink(lead.phone)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open WhatsApp chat with ${lead.name || lead.phone}`}
                        className={iconButton}
                      >
                        <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                      </a>
                    ) : null
                  }
                />
              ))}
            </ul>
          )
        ) : formLeads.isPending ? (
          <AdminLoading label="Loading form leads" />
        ) : formLeads.isError ? (
          <AdminError
            detail="Form leads could not be loaded."
            onRetry={() => void formLeads.refetch()}
          />
        ) : filteredForm.length === 0 ? (
          <EmptyState
            title={formRows.length ? "No matching submissions" : "No form submissions"}
            detail={
              formRows.length
                ? "Try a different search term."
                : "Contact form submissions will appear here."
            }
          />
        ) : (
          <ul className="divide-y divide-adm-line">
            {filteredForm.map((lead) => (
              <LeadRow
                key={lead.id}
                name={lead.name || "Unknown"}
                contactIcon={<Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />}
                contact={lead.email}
                title={
                  [lead.company, lead.service].filter(Boolean).join(" · ") || "General enquiry"
                }
                detail={lead.details || "No details provided"}
                createdAt={lead.created_at}
                status={lead.status}
                statuses={formStatuses}
                onStatus={(status) =>
                  formStatusMutation.mutate({ id: lead.id, status: status as FormLead["status"] })
                }
                onOpen={() => setSelected({ kind: "form", id: lead.id })}
                onDelete={() => askDelete("form", lead.id, lead.name)}
              />
            ))}
          </ul>
        )}
      </Panel>

      {selectedForm ? (
        <FormLeadDetail
          key={selectedForm.id}
          lead={selectedForm}
          onClose={() => setSelected(null)}
          onStatus={(status) => formStatusMutation.mutate({ id: selectedForm.id, status })}
          onSaveNotes={(notes) => formNotesMutation.mutate({ id: selectedForm.id, notes })}
          savingNotes={formNotesMutation.isPending}
          onDelete={() => askDelete("form", selectedForm.id, selectedForm.name)}
        />
      ) : null}

      {selectedWa ? (
        <WhatsappLeadDetail
          lead={selectedWa}
          onClose={() => setSelected(null)}
          onStatus={(status) => waStatusMutation.mutate({ id: selectedWa.id, status })}
          onDelete={() => askDelete("whatsapp", selectedWa.id, selectedWa.name)}
        />
      ) : null}

      {pendingDelete ? (
        <Modal
          title="Delete lead?"
          subtitle={`This permanently removes ${pendingDelete.name} from the inbox.`}
          onClose={() => setPendingDelete(null)}
        >
          <div className="px-6 py-5">
            <p className="rounded-lg bg-adm-coral-soft px-4 py-3 text-[13.5px] text-adm-coral">
              This action cannot be undone. Export the list first if you need a record.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-adm-line px-6 py-4">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              className={buttonClass.outline}
            >
              Cancel
            </button>
            <button type="button" onClick={confirmDelete} className={buttonClass.danger}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Delete
            </button>
          </div>
        </Modal>
      ) : null}
    </AdminPage>
  );
}

/* ---------------------------------------------------------------------- */
/* List row                                                               */
/* ---------------------------------------------------------------------- */

const iconButton =
  "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-adm-ink-2 transition-colors hover:bg-adm-sub hover:text-adm-ink";

function LeadRow({
  name,
  contactIcon,
  contact,
  title,
  detail,
  createdAt,
  status,
  statuses,
  onStatus,
  onOpen,
  onDelete,
  extraAction,
}: {
  name: string;
  contactIcon: ReactNode;
  contact: string;
  title: string;
  detail: string;
  createdAt: string;
  status: string;
  statuses: string[];
  onStatus: (status: string) => void;
  onOpen: () => void;
  onDelete: () => void;
  extraAction?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] gap-3 px-5 py-3.5 transition-colors hover:bg-adm-sub/55 md:px-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] xl:items-center xl:gap-5">
      <button type="button" onClick={onOpen} className="min-w-0 rounded-md text-left">
        <span className="block truncate text-[13.5px] font-semibold text-adm-ink">{name}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-adm-ink-2">
          <span className="shrink-0" aria-hidden="true">
            {contactIcon}
          </span>
          <span className="truncate">{contact}</span>
        </span>
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 rounded-md text-left">
        <span className="block truncate text-[13.5px] text-adm-ink">{title}</span>
        <span className="mt-0.5 block truncate text-[12.5px] text-adm-ink-3">
          {detail} · {formatDate(createdAt)}
        </span>
      </button>
      <div className="flex min-w-0 flex-wrap items-center gap-2 justify-self-stretch xl:flex-nowrap xl:justify-end">
        <StatusPill status={status} />
        <select
          aria-label={`Status for ${name}`}
          value={status}
          onChange={(e) => onStatus(e.target.value)}
          className={`${inputClass} h-8 min-h-8 w-auto max-w-[170px] py-1`}
        >
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-0.5 xl:ml-0">
          <button type="button" onClick={onOpen} aria-label={`View ${name}`} className={iconButton}>
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {extraAction}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${name}`}
            className={`${iconButton} hover:bg-adm-coral-soft hover:text-adm-coral`}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------------- */
/* Detail views                                                           */
/* ---------------------------------------------------------------------- */

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[13px] text-adm-ink-3">{label}</dt>
      <dd className="min-w-0 break-words text-[13.5px] text-adm-ink">{children}</dd>
    </div>
  );
}

const muted = <span className="text-adm-ink-3">—</span>;
const linkClass =
  "inline-flex max-w-full items-center gap-1.5 break-all text-adm-ink underline decoration-adm-line underline-offset-2 hover:decoration-adm-ink";

function StatusSelect({
  value,
  statuses,
  onChange,
}: {
  value: string;
  statuses: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill status={value} />
      <select
        aria-label="Lead status"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} h-8 min-h-8 w-auto py-1`}
      >
        {statuses.map((s) => (
          <option key={s} value={s}>
            {statusLabel(s)}
          </option>
        ))}
      </select>
    </div>
  );
}

function LongText({ text, empty }: { text: string | null; empty: string }) {
  return text?.trim() ? (
    <p className="whitespace-pre-wrap break-words rounded-lg border border-adm-line bg-adm-sub px-4 py-3 text-[13.5px] leading-relaxed text-adm-ink [overflow-wrap:anywhere]">
      {text}
    </p>
  ) : (
    <p className="text-[13.5px] text-adm-ink-3">{empty}</p>
  );
}

function DetailFooter({ onClose, onDelete }: { onClose: () => void; onDelete: () => void }) {
  return (
    <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-adm-line bg-adm-card px-6 py-4">
      <button type="button" onClick={onDelete} className={buttonClass.danger}>
        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Delete
      </button>
      <button type="button" onClick={onClose} className={buttonClass.outline}>
        Close
      </button>
    </div>
  );
}

function FormLeadDetail({
  lead,
  onClose,
  onStatus,
  onSaveNotes,
  savingNotes,
  onDelete,
}: {
  lead: FormLead;
  onClose: () => void;
  onStatus: (status: FormLead["status"]) => void;
  onSaveNotes: (notes: string | null) => void;
  savingNotes: boolean;
  onDelete: () => void;
}) {
  const [notes, setNotes] = useState(lead.notes ?? "");
  const dirty = notes !== (lead.notes ?? "");

  return (
    <Modal
      title={lead.name || "Form lead"}
      subtitle={`Website form · ${formatDate(lead.created_at)}`}
      onClose={onClose}
    >
      <div className="grid gap-6 px-6 py-5">
        <dl className="grid gap-3">
          <DetailRow label="Email">
            <a href={`mailto:${lead.email}`} className={linkClass}>
              <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {lead.email}
            </a>
          </DetailRow>
          <DetailRow label="Company">{lead.company || muted}</DetailRow>
          <DetailRow label="Service">{lead.service || muted}</DetailRow>
          <DetailRow label="Starting point">{lead.starting_point || muted}</DetailRow>
          <DetailRow label="Budget">{lead.budget || muted}</DetailRow>
          <DetailRow label="Timeline">{lead.timeline || muted}</DetailRow>
          <DetailRow label="Received">{formatDate(lead.created_at)}</DetailRow>
          <DetailRow label="Status">
            <StatusSelect
              value={lead.status}
              statuses={formStatuses}
              onChange={(s) => onStatus(s as FormLead["status"])}
            />
          </DetailRow>
        </dl>

        <section className="grid gap-2">
          <h3 className="text-[13.5px] font-medium text-adm-ink">Details</h3>
          <LongText text={lead.details} empty="No details provided." />
        </section>

        <section className="grid gap-2">
          <label htmlFor={`lead-notes-${lead.id}`} className="text-[13.5px] font-medium">
            Internal notes
          </label>
          <textarea
            id={`lead-notes-${lead.id}`}
            value={notes}
            maxLength={4000}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Only visible to the team — follow-ups, quotes sent, next steps…"
            className={`${inputClass} min-h-24 resize-y`}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-adm-ink-3">
              {dirty ? "Unsaved changes" : notes ? "Saved" : ""}
            </span>
            <button
              type="button"
              onClick={() => onSaveNotes(notes.trim() ? notes : null)}
              disabled={!dirty || savingNotes}
              className={`${buttonClass.primary} h-8 px-3 text-[13px]`}
            >
              {savingNotes ? "Saving…" : "Save notes"}
            </button>
          </div>
        </section>
      </div>
      <DetailFooter onClose={onClose} onDelete={onDelete} />
    </Modal>
  );
}

function WhatsappLeadDetail({
  lead,
  onClose,
  onStatus,
  onDelete,
}: {
  lead: WhatsappLead;
  onClose: () => void;
  onStatus: (status: WhatsappLead["status"]) => void;
  onDelete: () => void;
}) {
  return (
    <Modal
      title={lead.name || "WhatsApp inquiry"}
      subtitle={`WhatsApp · ${formatDate(lead.created_at)}`}
      onClose={onClose}
    >
      <div className="grid gap-6 px-6 py-5">
        <dl className="grid gap-3">
          <DetailRow label="Phone">
            {hasPhone(lead.phone) ? (
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <a href={telLink(lead.phone)} className={linkClass}>
                  <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {lead.phone}
                </a>
                <a
                  href={waChatLink(lead.phone)}
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  <MessageCircle
                    className="h-3.5 w-3.5 shrink-0 text-adm-green"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Open in WhatsApp
                </a>
              </span>
            ) : (
              <span className="text-adm-ink-2">{NO_PHONE}</span>
            )}
          </DetailRow>
          <DetailRow label="Product">{lead.product_title || "General quote"}</DetailRow>
          {lead.source ? <DetailRow label="Source">{lead.source}</DetailRow> : null}
          <DetailRow label="Received">{formatDate(lead.created_at)}</DetailRow>
          <DetailRow label="Status">
            <StatusSelect
              value={lead.status}
              statuses={waStatuses}
              onChange={(s) => onStatus(s as WhatsappLead["status"])}
            />
          </DetailRow>
        </dl>

        <section className="grid gap-2">
          <h3 className="text-[13.5px] font-medium text-adm-ink">Message</h3>
          <LongText text={lead.message} empty="No message captured." />
        </section>
      </div>
      <DetailFooter onClose={onClose} onDelete={onDelete} />
    </Modal>
  );
}
