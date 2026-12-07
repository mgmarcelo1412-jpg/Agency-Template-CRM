"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { BarChart } from "@/components/charts/BarChart";
import { AreaChart } from "@/components/charts/AreaChart";
import { Donut } from "@/components/charts/Donut";
import { HBars } from "@/components/charts/HBars";
import { ActivityList, TaskList } from "@/components/features/shared";
import { Hydrated } from "@/components/ui/Hydrated";
import { PageHeader } from "@/components/ui/PageHeader";
import { Icon } from "@/components/ui/icons";
import { Card, Stat } from "@/components/ui/primitives";
import { COLORS, LEAD_STATUSES } from "@/lib/constants";
import { formatLongDate } from "@/lib/dates";
import { cn, firstName, money, moneyCompact, num, pct } from "@/lib/format";
import { dashboardMetrics, groupTasks, leadOutcomes, monthlyFinance, pipelineByStage } from "@/lib/metrics";
import { useCRM } from "@/lib/store";

const STRIP = {
  mkt: { bar: "bg-mkt-500", text: "text-mkt-700" },
  sales: { bar: "bg-sales-500", text: "text-sales-700" },
  fin: { bar: "bg-fin-500", text: "text-fin-700" },
} as const;

function Strip({
  title,
  href,
  tone,
  columns,
  children,
}: {
  title: string;
  href: string;
  tone: keyof typeof STRIP;
  columns: "three" | "four";
  children: ReactNode;
}) {
  return (
    <section className="relative min-w-0 overflow-hidden rounded-md border border-line bg-white" aria-label={title}>
      <span className={cn("absolute inset-y-0 left-0 w-1", STRIP[tone].bar)} aria-hidden="true" />
      <div className="flex items-center justify-between px-4 pt-3 sm:px-5">
        <h2 className={cn("text-sm font-semibold", STRIP[tone].text)}>{title}</h2>
        <Link href={href} className="inline-flex items-center gap-1 rounded text-xs font-medium text-ink-500 hover:text-ink">
          Open {title.toLowerCase()}
          <Icon name="chevronRight" className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div
        className={cn(
          "grid gap-x-5 gap-y-3 px-4 pb-4 pt-3 sm:px-5",
          columns === "three" ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        {children}
      </div>
    </section>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const { data, today, currentUser } = useCRM();
  const m = useMemo(() => dashboardMetrics(data, today, 90), [data, today]);
  const months = useMemo(() => monthlyFinance(data, today, 6), [data, today]);
  const stages = useMemo(() => pipelineByStage(data.opportunities), [data.opportunities]);
  const outcomes = useMemo(() => leadOutcomes(data.leads.filter((l) => l.createdAt >= m.from && l.createdAt <= today)), [data.leads, m.from, today]);
  const upcoming = useMemo(() => {
    const g = groupTasks(data.tasks, today);
    return [...g.overdue, ...g.today, ...g.upcoming].slice(0, 6);
  }, [data.tasks, today]);

  return (
    <>
      <PageHeader
        title="Agency Overview"
        description={`${greeting()}, ${firstName(currentUser?.name ?? "there")}. It's ${formatLongDate(today)}.`}
      />

      <div className="space-y-3">
        <Strip title="Marketing" href="/marketing" tone="mkt" columns="three">
          <Stat label="Campaign spend" value={money(m.campaignSpend)} sub={`Last 90 days · ${m.activeCampaigns} active campaigns`} />
          <Stat label="Leads" value={num(m.leads)} sub={`Last 90 days · ${m.convertedLeads} converted`} />
          <Stat label="Conversion rate" value={pct(m.conversionRate)} sub={`${m.convertedLeads} of ${m.leads} leads`} />
        </Strip>

        <Strip title="Sales" href="/sales" tone="sales" columns="three">
          <Stat label="Pipeline value" value={money(m.pipelineValue)} sub={`${m.openDeals} open deals · ${money(m.weightedPipeline)} weighted`} />
          <Stat label="Won deals" value={num(m.wonCount)} sub={`${money(m.wonValue)} won in the last 90 days`} />
          <Stat label="Win rate" value={pct(m.winRate, 0)} sub="Won vs lost, last 90 days" />
        </Strip>

        <Strip title="Finance" href="/finance" tone="fin" columns="four">
          <Stat label="Revenue" value={money(m.revenue)} sub="Paid invoices, last 90 days" />
          <Stat
            label="Outstanding invoices"
            value={money(m.outstanding)}
            sub={`${m.outstandingCount} unpaid · ${m.overdueCount} overdue (${money(m.overdue)})`}
          />
          <Stat label="Expenses" value={money(m.expenses)} sub="Last 90 days" />
          <Stat
            label="Cash flow"
            value={`${m.netCash < 0 ? "−" : ""}${money(Math.abs(m.netCash))}`}
            valueClassName={m.netCash < 0 ? "text-red-700" : undefined}
            sub="Revenue minus expenses, last 90 days"
          />
        </Strip>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        <Card title="Revenue and expenses" description="Paid invoices and logged expenses, by month" className="lg:col-span-2">
          <BarChart
            ariaLabel="Revenue and expenses by month for the last six months"
            data={months.map((p) => ({ label: p.label, values: [p.revenue, p.expenses] }))}
            series={[
              { name: "Revenue", color: COLORS.finance },
              { name: "Expenses", color: COLORS.expense },
            ]}
          />
        </Card>
        <Card title="Sales pipeline" description="Deal value by stage">
          <HBars
            items={stages.map((s) => ({
              label: s.stage,
              value: s.value,
              color: COLORS.stage[s.stage],
              display: moneyCompact(s.value),
              hint: `${s.count} ${s.count === 1 ? "deal" : "deals"}`,
            }))}
          />
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Cash flow" description="Running total of revenue minus expenses over six months" className="lg:col-span-2">
          <AreaChart ariaLabel="Cumulative net cash flow over the last six months" data={months.map((p) => ({ label: p.label, value: p.cumulative }))} />
        </Card>
        <Card title="Lead outcomes" description="Leads created in the last 90 days">
          <Donut
            centerLabel="leads"
            slices={LEAD_STATUSES.map((s) => ({ label: s, value: outcomes[s], color: COLORS.leadStatus[s] }))}
          />
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card
          title="Upcoming tasks"
          action={
            <Link href="/tasks" className="text-xs font-medium text-ink-500 hover:text-ink">
              All tasks
            </Link>
          }
          bodyClassName="py-1 sm:py-1"
        >
          <TaskList tasks={upcoming} emptyTitle="You're all caught up" emptyText="New tasks will show up here." />
        </Card>
        <Card title="Recent activity">
          <ActivityList activities={data.activities} limit={8} />
        </Card>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Hydrated>
      <Dashboard />
    </Hydrated>
  );
}
