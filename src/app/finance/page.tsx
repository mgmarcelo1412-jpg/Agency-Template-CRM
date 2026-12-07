"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AreaChart } from "@/components/charts/AreaChart";
import { BarChart } from "@/components/charts/BarChart";
import { Donut } from "@/components/charts/Donut";
import { ExpenseForm, InvoiceForm } from "@/components/features/forms";
import { FinanceNav } from "@/components/features/navs";
import { ClientLink } from "@/components/features/shared";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Stat } from "@/components/ui/primitives";
import { COLORS, INVOICE_TONE } from "@/lib/constants";
import { formatDue, formatShortDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { dashboardMetrics, expensesByCategory, invoiceDisplayStatus, monthlyFinance } from "@/lib/metrics";
import { useCRM } from "@/lib/store";

function FinanceOverview() {
  const { data, today, actions } = useCRM();
  const [dialog, setDialog] = useState<"invoice" | "expense" | null>(null);
  const m = useMemo(() => dashboardMetrics(data, today, 90), [data, today]);
  const months = useMemo(() => monthlyFinance(data, today, 6), [data, today]);
  const categories = useMemo(() => expensesByCategory(data.expenses.filter((e) => e.date >= m.from)), [data.expenses, m.from]);
  const attention = useMemo(
    () =>
      data.invoices
        .filter((i) => i.status === "Sent")
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 6),
    [data.invoices],
  );
  const biggest = useMemo(() => [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6), [data.expenses]);

  return (
    <>
      <PageHeader
        title="Finance"
        description="Invoices, expenses and cash flow. These are demo records: no payments are processed and nothing is filed."
        actions={
          <>
            <Button onClick={() => setDialog("expense")}>
              <Icon name="plus" className="h-4 w-4" />
              New expense
            </Button>
            <Button variant="primary" onClick={() => setDialog("invoice")}>
              <Icon name="plus" className="h-4 w-4" />
              New invoice
            </Button>
          </>
        }
      />
      <FinanceNav />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
          <Stat label="Revenue" value={money(m.revenue)} sub="Paid, last 90 days" />
          <Stat label="Expenses" value={money(m.expenses)} sub="Last 90 days" />
          <Stat
            label="Net cash flow"
            value={`${m.netCash < 0 ? "−" : ""}${money(Math.abs(m.netCash))}`}
            valueClassName={m.netCash < 0 ? "text-red-700" : undefined}
            sub="Revenue minus expenses"
          />
          <Stat label="Outstanding" value={money(m.outstanding)} sub={`${m.outstandingCount} unpaid invoices`} />
          <Stat label="Overdue" value={money(m.overdue)} valueClassName={m.overdue > 0 ? "text-red-700" : undefined} sub={`${m.overdueCount} invoices past due`} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Revenue and expenses" description="By month, on a cash basis" className="lg:col-span-2">
          <BarChart
            ariaLabel="Revenue and expenses by month for the last six months"
            data={months.map((p) => ({ label: p.label, values: [p.revenue, p.expenses] }))}
            series={[
              { name: "Revenue", color: COLORS.finance },
              { name: "Expenses", color: COLORS.expense },
            ]}
          />
        </Card>
        <Card title="Expenses by category" description="Last 90 days">
          <Donut
            slices={categories.map((c, i) => ({ label: c.category, value: c.amount, color: COLORS.palette[i % COLORS.palette.length] }))}
            format={money}
            centerLabel="spent"
            emptyText="No expenses in the last 90 days"
          />
        </Card>
      </div>

      <Card title="Cash flow" description="Running total of revenue minus expenses" className="mt-4">
        <AreaChart ariaLabel="Cumulative net cash flow over the last six months" data={months.map((p) => ({ label: p.label, value: p.cumulative }))} />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card
          title="Waiting for payment"
          bodyClassName="p-0 sm:p-0"
          action={<Link href="/finance/invoices" className="text-xs font-medium text-ink-500 hover:text-ink">All invoices</Link>}
        >
          {attention.length === 0 ? (
            <EmptyState compact icon="receipt" title="Nothing is waiting for payment" />
          ) : (
            <ul className="divide-y divide-line">
              {attention.map((inv) => {
                const display = invoiceDisplayStatus(inv, today);
                return (
                  <li key={inv.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{inv.number} <span className="font-normal text-ink-500">· <ClientLink id={inv.clientId} className="font-normal text-ink-500" /></span></p>
                      <p className={display === "Overdue" ? "text-xs font-medium text-red-700" : "text-xs text-ink-500"}>{formatDue(inv.dueDate, today)} · {formatShortDate(inv.dueDate)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-ink">{money(inv.amount)}</p>
                      <Badge tone={INVOICE_TONE[display]}>{display}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card
          title="Latest expenses"
          bodyClassName="p-0 sm:p-0"
          action={<Link href="/finance/expenses" className="text-xs font-medium text-ink-500 hover:text-ink">All expenses</Link>}
        >
          {biggest.length === 0 ? (
            <EmptyState compact icon="receipt" title="No expenses yet" />
          ) : (
            <ul className="divide-y divide-line">
              {biggest.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                  <div className="min-w-0">
                    <p className="break-words text-ink">{e.description}</p>
                    <p className="text-xs text-ink-500">{formatShortDate(e.date)} · {e.category}</p>
                  </div>
                  <span className="shrink-0 tabular-nums text-ink">{money(e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={dialog === "invoice"} onClose={() => setDialog(null)} title="New invoice" size="lg">
        {dialog === "invoice" && (
          <InvoiceForm
            onCancel={() => setDialog(null)}
            onSave={(inv) => {
              actions.saveInvoice(inv);
              setDialog(null);
            }}
          />
        )}
      </Modal>
      <Modal open={dialog === "expense"} onClose={() => setDialog(null)} title="New expense" size="lg">
        {dialog === "expense" && (
          <ExpenseForm
            onCancel={() => setDialog(null)}
            onSave={(exp) => {
              actions.saveExpense(exp);
              setDialog(null);
            }}
          />
        )}
      </Modal>
    </>
  );
}

export default function FinancePage() {
  return (
    <Hydrated>
      <FinanceOverview />
    </Hydrated>
  );
}
