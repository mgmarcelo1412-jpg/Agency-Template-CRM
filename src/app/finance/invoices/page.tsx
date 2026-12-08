"use client";

import { useMemo, useState } from "react";
import { InvoiceForm } from "@/components/features/forms";
import { FinanceNav } from "@/components/features/navs";
import { ClientLink } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { INVOICE_DISPLAY_STATUSES, INVOICE_TONE } from "@/lib/constants";
import { formatDate, formatDue } from "@/lib/dates";
import { money } from "@/lib/format";
import { invoiceDisplayStatus } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Invoice, InvoiceDisplayStatus } from "@/lib/types";

function Invoices() {
  const { data, today, actions, clientById, canEditRecord } = useCRM();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [client, setClient] = useState("all");
  const [editing, setEditing] = useState<Invoice | "new" | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);

  const rows = useMemo(
    () => data.invoices.map((inv) => ({ inv, display: invoiceDisplayStatus(inv, today) })),
    [data.invoices, today],
  );
  const totals = useMemo(() => {
    const t: Record<InvoiceDisplayStatus, { count: number; amount: number }> = {
      Draft: { count: 0, amount: 0 },
      Sent: { count: 0, amount: 0 },
      Overdue: { count: 0, amount: 0 },
      Paid: { count: 0, amount: 0 },
    };
    for (const r of rows) {
      t[r.display].count += 1;
      t[r.display].amount += r.inv.amount;
    }
    return t;
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter(({ inv, display }) => {
        if (status !== "all" && display !== status) return false;
        if (client !== "all" && inv.clientId !== client) return false;
        return !term || `${inv.number} ${inv.description} ${clientById.get(inv.clientId)?.name ?? ""}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.inv.issueDate.localeCompare(a.inv.issueDate) || b.inv.number.localeCompare(a.inv.number));
  }, [rows, q, status, client, clientById]);

  const filtersActive = q !== "" || status !== "all" || client !== "all";
  const clearFilters = () => {
    setQ("");
    setStatus("all");
    setClient("all");
  };

  return (
    <>
      <PageHeader
        title="Finance"
        description="Track client invoices. Payment details are not collected by this workspace."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New invoice
          </Button>
        }
      />
      <FinanceNav />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          {INVOICE_DISPLAY_STATUSES.map((s) => (
            <Stat
              key={s}
              label={s}
              value={money(totals[s].amount)}
              valueClassName={s === "Overdue" && totals[s].amount > 0 ? "text-red-700" : undefined}
              sub={`${totals[s].count} ${totals[s].count === 1 ? "invoice" : "invoices"}`}
            />
          ))}
        </div>
      </Card>

      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <SearchInput label="Search invoices" placeholder="Search number, client or description" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {INVOICE_DISPLAY_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Client" value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="all">All clients</option>
          {data.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
      </div>

      {filtered.length === 0 ? (
        <Card>
          {data.invoices.length === 0 ? (
            <EmptyState icon="receipt" title="No invoices yet" description="Create an invoice to start tracking what clients owe." action={<Button variant="primary" onClick={() => setEditing("new")}>Create an invoice</Button>} />
          ) : (
            <EmptyState icon="search" title="No invoices match these filters" action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined} />
          )}
        </Card>
      ) : (
        <TableShell label="Invoices">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Invoice</th>
                <th scope="col" className={th}>Client</th>
                <th scope="col" className={th}>Description</th>
                <th scope="col" className={th}>Issued</th>
                <th scope="col" className={th}>Due</th>
                <th scope="col" className={thRight}>Amount</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map(({ inv, display }) => (
                <tr key={inv.id} className="hover:bg-ink-50/50">
                  <td className={`${td} whitespace-nowrap font-medium text-ink`}>{inv.number}</td>
                  <td className={td}><ClientLink id={inv.clientId} /></td>
                  <td className={`${td} max-w-xs`}>{inv.description}</td>
                  <td className={`${td} whitespace-nowrap text-ink-500`}>{formatDate(inv.issueDate)}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    {formatDate(inv.dueDate)}
                    {inv.status === "Sent" && (
                      <p className={display === "Overdue" ? "text-xs font-medium text-red-700" : "text-xs text-ink-500"}>{formatDue(inv.dueDate, today)}</p>
                    )}
                    {inv.status === "Paid" && <p className="text-xs text-ink-500">Paid {formatDate(inv.paidDate)}</p>}
                  </td>
                  <td className={`${tdRight} font-medium text-ink`}>{money(inv.amount)}</td>
                  <td className={td}><Badge tone={INVOICE_TONE[display]}>{display}</Badge></td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    <div className="flex justify-end gap-1.5">
                      {canEditRecord("invoices", inv.id) && inv.status === "Draft" && <Button size="sm" onClick={() => actions.markInvoiceSent(inv.id)}>Mark sent</Button>}
                      {canEditRecord("invoices", inv.id) && inv.status === "Sent" && <Button size="sm" onClick={() => actions.markInvoicePaid(inv.id)}>Mark paid</Button>}
                      {canEditRecord("invoices", inv.id) && <Button size="sm" variant="ghost" onClick={() => setEditing(inv)} aria-label={`Edit invoice ${inv.number}`}>Edit</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New invoice" : `Edit ${editing?.number ?? "invoice"}`} size="lg">
        {editing !== null && (
          editing !== "new" && !canEditRecord("invoices", editing.id) ? (
            <p className="text-sm text-ink-600">This invoice belongs to another workspace and is read-only.</p>
          ) : (
            <InvoiceForm
              initial={editing === "new" ? undefined : editing}
              onCancel={() => setEditing(null)}
              onSave={(inv) => {
                actions.saveInvoice(inv);
                setEditing(null);
              }}
              onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
            />
          )
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this invoice?"
        message={deleting ? `${deleting.number} will be removed from the records.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteInvoice(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function InvoicesPage() {
  return (
    <Hydrated>
      <Invoices />
    </Hydrated>
  );
}
