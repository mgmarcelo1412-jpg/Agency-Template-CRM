"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart } from "@/components/charts/BarChart";
import { HBars } from "@/components/charts/HBars";
import { FilterSelect } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, Card, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { COLORS } from "@/lib/constants";
import { downloadCSV } from "@/lib/csv";
import { money, moneyCompact, num, pct, safeDiv } from "@/lib/format";
import {
  campaignStats,
  clientRollup,
  invoiceDisplayStatus,
  leadsByCampaign,
  leadsBySource,
  monthlyFinance,
  pipelineByStage,
  revenueByCampaign,
} from "@/lib/metrics";
import { useCRM } from "@/lib/store";

function Reports() {
  const { data, today, clientById, profileRole, profileDepartment } = useCRM();
  const canSeeFinance = profileRole === "super_admin" || profileRole === "admin" || profileDepartment === "finance";
  const [months, setMonths] = useState(6);

  const series = useMemo(() => canSeeFinance ? monthlyFinance(data, today, months) : [], [data, today, months, canSeeFinance]);
  const revenue = series.reduce((s, p) => s + p.revenue, 0);
  const expenses = series.reduce((s, p) => s + p.expenses, 0);
  const net = revenue - expenses;

  const leadMap = useMemo(() => leadsByCampaign(data.leads), [data.leads]);
  const revenueMap = useMemo(() => revenueByCampaign(data.opportunities), [data.opportunities]);
  const campaignRows = useMemo(
    () =>
      data.campaigns
        .map((c) => ({ campaign: c, stats: campaignStats(c, leadMap.get(c.id) ?? [], revenueMap.get(c.id) ?? 0) }))
        .sort((a, b) => b.campaign.spend - a.campaign.spend),
    [data.campaigns, leadMap, revenueMap],
  );
  const sources = useMemo(() => leadsBySource(data.leads), [data.leads]);
  const stages = useMemo(() => pipelineByStage(data.opportunities), [data.opportunities]);
  const clientRows = useMemo(
    () =>
      data.clients
        .map((client) => ({ client, roll: clientRollup(data, client.id) }))
        .filter((r) => r.roll.paidRevenue > 0 || r.roll.outstanding > 0)
        .sort((a, b) => b.roll.paidRevenue - a.roll.paidRevenue),
    [data],
  );

  const won = stages.find((s) => s.stage === "Won");
  const lost = stages.find((s) => s.stage === "Lost");
  const closed = (won?.count ?? 0) + (lost?.count ?? 0);

  const exportCampaigns = () =>
    downloadCSV(
      "campaigns.csv",
      campaignRows.map(({ campaign: c, stats }) => ({
        Campaign: c.name,
        Client: c.clientId ? clientById.get(c.clientId)?.name ?? "" : "Internal",
        Channel: c.channel,
        Status: c.status,
        Budget: c.budget,
        Spend: c.spend,
        Impressions: c.impressions,
        Clicks: c.clicks,
        Leads: stats.leads,
        Converted: stats.converted,
        "Cost per lead": stats.leads ? Math.round(stats.costPerLead) : "",
        "Revenue from won deals": stats.revenue,
      })),
    );
  const exportInvoices = () =>
    downloadCSV(
      "invoices.csv",
      data.invoices.map((i) => ({
        Number: i.number,
        Client: clientById.get(i.clientId)?.name ?? "",
        Description: i.description,
        Amount: i.amount,
        Issued: i.issueDate,
        Due: i.dueDate,
        Paid: i.paidDate ?? "",
        Status: invoiceDisplayStatus(i, today),
      })),
    );
  const exportLeads = () =>
    downloadCSV(
      "leads.csv",
      data.leads.map((l) => ({
        Name: l.name,
        Company: l.company,
        Email: l.email,
        Source: l.source,
        Status: l.status,
        Added: l.createdAt,
        "Estimated value": l.estimatedValue,
      })),
    );
  const exportExpenses = () =>
    downloadCSV(
      "expenses.csv",
      data.expenses.map((e) => ({ Date: e.date, Description: e.description, Vendor: e.vendor, Category: e.category, Amount: e.amount })),
    );

  return (
    <>
      <PageHeader
        title="Reports"
        description={canSeeFinance ? "How marketing, sales and finance are performing together. All numbers come from the records in this workspace." : "Marketing and sales performance for records in your reporting scope."}
        actions={<FilterSelect label="Time range" value={String(months)} onChange={(e) => setMonths(Number(e.target.value))} className="w-44">
          <option value="6">Last 6 months</option>
          <option value="12">Last 12 months</option>
        </FilterSelect>}
      />

      {canSeeFinance && <><Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          <Stat label="Revenue" value={money(revenue)} sub={`Paid, last ${months} months`} />
          <Stat label="Expenses" value={money(expenses)} />
          <Stat label="Net" value={`${net < 0 ? "−" : ""}${money(Math.abs(net))}`} valueClassName={net < 0 ? "text-red-700" : undefined} />
          <Stat label="Margin" value={revenue > 0 ? pct(net / revenue, 0) : "—"} sub="Net as a share of revenue" />
        </div>
      </Card>

      <Card title="Revenue and expenses" description="By month, on a cash basis" className="mb-4">
        <BarChart
          ariaLabel={`Revenue and expenses by month for the last ${months} months`}
          data={series.map((p) => ({ label: p.label, values: [p.revenue, p.expenses] }))}
          series={[
            { name: "Revenue", color: COLORS.finance },
            { name: "Expenses", color: COLORS.expense },
          ]}
        />
      </Card>
      </>}

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Deals by stage" description={closed > 0 ? `${pct(safeDiv(won?.count ?? 0, closed), 0)} of closed deals were won` : undefined}>
          <HBars
            items={stages.map((s) => ({
              label: s.stage,
              value: s.count,
              color: COLORS.stage[s.stage],
              display: `${num(s.count)} · ${moneyCompact(s.value)}`,
            }))}
          />
        </Card>
        <Card title="Lead sources" description="Which channels bring leads that convert">
          <HBars
            emptyText="No leads yet"
            items={sources.map((s) => ({
              label: s.source,
              value: s.leads,
              color: COLORS.sales,
              display: `${num(s.leads)} leads · ${pct(s.rate, 0)} converted`,
            }))}
          />
        </Card>
      </div>

      <Card
        title="Campaign performance"
        bodyClassName="p-0 sm:p-0"
        action={<Button size="sm" onClick={exportCampaigns}><Icon name="download" className="h-3.5 w-3.5" />Export CSV</Button>}
      >
        <TableShell label="Campaign performance" className="rounded-none border-0">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Campaign</th>
                <th scope="col" className={th}>Channel</th>
                <th scope="col" className={thRight}>Spend</th>
                <th scope="col" className={thRight}>Leads</th>
                <th scope="col" className={thRight}>Cost per lead</th>
                <th scope="col" className={thRight}>Converted</th>
                <th scope="col" className={thRight}>Won deal value</th>
                <th scope="col" className={thRight}>Return</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {campaignRows.map(({ campaign: c, stats }) => (
                <tr key={c.id}>
                  <td className={td}>
                    <Link href={`/marketing/${c.id}`} className="font-medium text-ink hover:text-mkt-700 hover:underline">{c.name}</Link>
                    <p className="text-xs text-ink-500">{c.clientId ? clientById.get(c.clientId)?.name : "Internal"}</p>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{c.channel}</td>
                  <td className={tdRight}>{money(c.spend)}</td>
                  <td className={tdRight}>{stats.leads}</td>
                  <td className={tdRight}>{stats.leads ? money(stats.costPerLead) : "—"}</td>
                  <td className={tdRight}>{stats.converted}</td>
                  <td className={tdRight}>{stats.revenue ? money(stats.revenue) : "—"}</td>
                  <td className={tdRight}>{stats.revenue && c.spend ? `${stats.roas.toFixed(1)}x` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      </Card>

      {canSeeFinance && <Card title="Revenue by client" description="Paid and outstanding invoices, all time" className="mt-4" bodyClassName="p-0 sm:p-0">
        <TableShell label="Revenue by client" className="rounded-none border-0">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Client</th>
                <th scope="col" className={thRight}>Paid</th>
                <th scope="col" className={thRight}>Outstanding</th>
                <th scope="col" className={thRight}>Share of paid revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clientRows.map(({ client, roll }) => {
                const totalPaid = clientRows.reduce((s, r) => s + r.roll.paidRevenue, 0);
                return (
                  <tr key={client.id}>
                    <td className={td}><Link href={`/clients/${client.id}`} className="font-medium text-ink hover:text-ochre-700 hover:underline">{client.name}</Link></td>
                    <td className={tdRight}>{money(roll.paidRevenue)}</td>
                    <td className={tdRight}>{roll.outstanding ? money(roll.outstanding) : "—"}</td>
                    <td className={tdRight}>{pct(safeDiv(roll.paidRevenue, totalPaid), 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
      </Card>}

      <Card title="Export data" description="Download plain CSV files of the records in this workspace. Nothing leaves your browser." className="mt-4">
        <div className="flex flex-wrap gap-2">
          <Button onClick={exportCampaigns}><Icon name="download" className="h-4 w-4" />Campaigns</Button>
          <Button onClick={exportLeads}><Icon name="download" className="h-4 w-4" />Leads</Button>
          {canSeeFinance && <><Button onClick={exportInvoices}><Icon name="download" className="h-4 w-4" />Invoices</Button><Button onClick={exportExpenses}><Icon name="download" className="h-4 w-4" />Expenses</Button></>}
        </div>
      </Card>
    </>
  );
}

export default function ReportsPage() {
  return (
    <Hydrated>
      <Reports />
    </Hydrated>
  );
}
