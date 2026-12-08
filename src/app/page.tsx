"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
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

function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || value === 0) {
      setCurrent(value);
      return;
    }
    let frame = 0;
    const started = performance.now();
    const duration = 720;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(current)}</>;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function matchesDashboardFilter(item: Record<string, unknown>, label: string): boolean {
  const month = MONTHS.indexOf(label);
  const dates = [item.at, item.createdAt, item.dueDate].filter((value): value is string => typeof value === "string");
  if (month >= 0 && dates.some((date) => new Date(date).getMonth() === month)) return true;
  return JSON.stringify(item).toLowerCase().includes(label.toLowerCase());
}

function filterDashboardItems<T extends Record<string, unknown>>(items: T[], label: string | null): T[] {
  return label ? items.filter((item) => matchesDashboardFilter(item, label)) : items;
}

function Dashboard() {
  const { data, today, currentUser, profileDisplayName } = useCRM();
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const m = useMemo(() => dashboardMetrics(data, today, 90), [data, today]);
  const months = useMemo(() => monthlyFinance(data, today, 6), [data, today]);
  const stages = useMemo(() => pipelineByStage(data.opportunities), [data.opportunities]);
  const outcomes = useMemo(() => leadOutcomes(data.leads.filter((l) => l.createdAt >= m.from && l.createdAt <= today)), [data.leads, m.from, today]);
  const upcoming = useMemo(() => {
    const g = groupTasks(data.tasks, today);
    return [...g.overdue, ...g.today, ...g.upcoming].slice(0, 6);
  }, [data.tasks, today]);
  const filteredUpcoming = useMemo(() => filterDashboardItems(upcoming, activeFilter), [upcoming, activeFilter]);
  const filteredActivities = useMemo(() => filterDashboardItems(data.activities, activeFilter), [data.activities, activeFilter]);
  const selectFilter = (label: string) => setActiveFilter((current) => (current === label ? null : label));

  return (
    <>
      <PageHeader
        title="Agency Overview"
        description={`${greeting()}, ${firstName(profileDisplayName ?? currentUser?.name ?? "there")}. It's ${formatLongDate(today)}.`}
      />

      <div className="space-y-3">
        <Strip title="Marketing" href="/marketing" tone="mkt" columns="three">
          <Stat label="Campaign spend" value={<CountUp value={m.campaignSpend} format={money} />} sub={`Last 90 days · ${m.activeCampaigns} active campaigns`} />
          <Stat label="Leads" value={<CountUp value={m.leads} format={(value) => num(Math.round(value))} />} sub={`Last 90 days · ${m.convertedLeads} converted`} />
          <Stat label="Conversion rate" value={<CountUp value={m.conversionRate} format={pct} />} sub={`${m.convertedLeads} of ${m.leads} leads`} />
        </Strip>

        <Strip title="Sales" href="/sales" tone="sales" columns="three">
          <Stat label="Pipeline value" value={<CountUp value={m.pipelineValue} format={money} />} sub={`${m.openDeals} open deals · ${money(m.weightedPipeline)} weighted`} />
          <Stat label="Won deals" value={<CountUp value={m.wonCount} format={(value) => num(Math.round(value))} />} sub={`${money(m.wonValue)} won in the last 90 days`} />
          <Stat label="Win rate" value={<CountUp value={m.winRate} format={(value) => pct(value, 0)} />} sub="Won vs lost, last 90 days" />
        </Strip>

        <Strip title="Finance" href="/finance" tone="fin" columns="four">
          <Stat label="Revenue" value={<CountUp value={m.revenue} format={money} />} sub="Paid invoices, last 90 days" />
          <Stat
            label="Outstanding invoices"
            value={<CountUp value={m.outstanding} format={money} />}
            sub={`${m.outstandingCount} unpaid · ${m.overdueCount} overdue (${money(m.overdue)})`}
          />
          <Stat label="Expenses" value={<CountUp value={m.expenses} format={money} />} sub="Last 90 days" />
          <Stat
            label="Cash flow"
            value={<><span>{m.netCash < 0 ? "−" : ""}</span><CountUp value={Math.abs(m.netCash)} format={money} /></>}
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
            onSelect={selectFilter}
            selectedLabel={activeFilter}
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
            onSelect={selectFilter}
            selectedLabel={activeFilter}
          />
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card title="Cash flow" description="Running total of revenue minus expenses over six months" className="lg:col-span-2">
          <AreaChart ariaLabel="Cumulative net cash flow over the last six months" data={months.map((p) => ({ label: p.label, value: p.cumulative }))} onSelect={selectFilter} selectedLabel={activeFilter} />
        </Card>
        <Card title="Lead outcomes" description="Leads created in the last 90 days">
          <Donut
            centerLabel="leads"
            slices={LEAD_STATUSES.map((s) => ({ label: s, value: outcomes[s], color: COLORS.leadStatus[s] }))}
            onSelect={selectFilter}
            selectedLabel={activeFilter}
          />
        </Card>
      </div>

      {activeFilter && (
        <Card
          title={`Filtered results · ${activeFilter}`}
          description="Click the same chart segment again or clear the filter to restore all records."
          action={
            <button type="button" className="text-xs font-medium text-ink-500 hover:text-ink" onClick={() => setActiveFilter(null)}>
              Clear filter
            </button>
          }
          className="mt-3"
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Upcoming tasks</h3>
              <TaskList tasks={filteredUpcoming} emptyTitle="No matching tasks" emptyText="Try another chart segment." />
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Recent activity</h3>
              <ActivityList activities={filteredActivities} limit={8} emptyText="No matching activity" />
            </div>
          </div>
        </Card>
      )}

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
          <TaskList tasks={filteredUpcoming} emptyTitle="You're all caught up" emptyText="No tasks match this chart filter." />
        </Card>
        <Card title="Recent activity">
          <ActivityList activities={filteredActivities} limit={8} emptyText="No activity matches this chart filter" />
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
