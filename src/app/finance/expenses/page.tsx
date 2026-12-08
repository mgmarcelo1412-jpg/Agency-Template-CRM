"use client";

import { useMemo, useState } from "react";
import { Donut } from "@/components/charts/Donut";
import { ExpenseForm } from "@/components/features/forms";
import { FinanceNav } from "@/components/features/navs";
import { CampaignLink } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { COLORS, EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { expensesByCategory } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Expense } from "@/lib/types";

function Expenses() {
  const { data, actions, projectById, canEditRecord } = useCRM();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [link, setLink] = useState("all");
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.expenses
      .filter((e) => {
        if (category !== "all" && e.category !== category) return false;
        if (link === "campaign" && !e.campaignId) return false;
        if (link === "project" && !e.projectId) return false;
        if (link === "none" && (e.campaignId || e.projectId)) return false;
        return !term || `${e.description} ${e.vendor}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.expenses, q, category, link]);

  const total = filtered.reduce((s, e) => s + e.amount, 0);
  const campaignTotal = filtered.filter((e) => e.campaignId).reduce((s, e) => s + e.amount, 0);
  const projectTotal = filtered.filter((e) => e.projectId).reduce((s, e) => s + e.amount, 0);
  const byCategory = useMemo(() => expensesByCategory(filtered), [filtered]);
  const filtersActive = q !== "" || category !== "all" || link !== "all";
  const clearFilters = () => {
    setQ("");
    setCategory("all");
    setLink("all");
  };

  return (
    <>
      <PageHeader
        title="Finance"
        description="Everything the agency has spent, linked to the campaign or project it belongs to."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New expense
          </Button>
        }
      />
      <FinanceNav />

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <div className="grid grid-cols-1 gap-5">
            <Stat label="Total expenses" value={money(total)} sub={`${filtered.length} entries matching your filters`} />
            <Stat label="Linked to campaigns" value={money(campaignTotal)} />
            <Stat label="Linked to projects" value={money(projectTotal)} />
          </div>
        </Card>
        <Card title="By category" className="lg:col-span-2">
          <Donut
            slices={byCategory.map((c, i) => ({ label: c.category, value: c.amount, color: COLORS.palette[i % COLORS.palette.length] }))}
            format={money}
            centerLabel="total"
            emptyText="No expenses match these filters"
          />
        </Card>
      </div>

      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <SearchInput label="Search expenses" placeholder="Search description or vendor" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Linked to" value={link} onChange={(e) => setLink(e.target.value)}>
          <option value="all">Any link</option>
          <option value="campaign">A campaign</option>
          <option value="project">A project</option>
          <option value="none">Not linked</option>
        </FilterSelect>
      </div>

      {filtered.length === 0 ? (
        <Card>
          {data.expenses.length === 0 ? (
            <EmptyState icon="receipt" title="No expenses yet" description="Log an expense to see where the money goes." action={<Button variant="primary" onClick={() => setEditing("new")}>Add an expense</Button>} />
          ) : (
            <EmptyState icon="search" title="No expenses match these filters" action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined} />
          )}
        </Card>
      ) : (
        <TableShell label="Expenses">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Date</th>
                <th scope="col" className={th}>Description</th>
                <th scope="col" className={th}>Vendor</th>
                <th scope="col" className={th}>Category</th>
                <th scope="col" className={th}>Linked to</th>
                <th scope="col" className={thRight}>Amount</th>
                <th scope="col" className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((e) => (
                <tr key={e.id} className="hover:bg-ink-50/50">
                  <td className={`${td} whitespace-nowrap text-ink-500`}>{formatDate(e.date)}</td>
                  <td className={`${td} max-w-xs`}>{e.description}</td>
                  <td className={td}>{e.vendor || "—"}</td>
                  <td className={td}><Badge tone="slate">{e.category}</Badge></td>
                  <td className={td}>
                    {e.campaignId ? (
                      <CampaignLink id={e.campaignId} />
                    ) : e.projectId ? (
                      <span>{projectById.get(e.projectId)?.name ?? "Project"}</span>
                    ) : (
                      <span className="text-ink-400">Not linked</span>
                    )}
                  </td>
                  <td className={`${tdRight} font-medium text-ink`}>{money(e.amount)}</td>
                  <td className={`${td} text-right`}>
                    {canEditRecord("expenses", e.id) && <Button size="sm" variant="ghost" onClick={() => setEditing(e)} aria-label={`Edit expense: ${e.description}`}>Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New expense" : "Edit expense"} size="lg">
        {editing !== null && (
          editing !== "new" && !canEditRecord("expenses", editing.id) ? (
            <p className="text-sm text-ink-600">This expense belongs to another workspace and is read-only.</p>
          ) : (
            <ExpenseForm
              initial={editing === "new" ? undefined : editing}
              onCancel={() => setEditing(null)}
              onSave={(exp) => {
                actions.saveExpense(exp);
                setEditing(null);
              }}
              onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
            />
          )
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this expense?"
        message={deleting ? `"${deleting.description}" will be removed.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteExpense(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function ExpensesPage() {
  return (
    <Hydrated>
      <Expenses />
    </Hydrated>
  );
}
