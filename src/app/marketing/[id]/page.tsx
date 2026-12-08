"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Donut } from "@/components/charts/Donut";
import { HBars } from "@/components/charts/HBars";
import { CampaignForm } from "@/components/features/forms";
import { ActivityList, ClientLink, NotesPanel, TaskList } from "@/components/features/shared";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, ButtonLink, Card, EmptyState, Owner, ProgressBar, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { CAMPAIGN_STATUS_TONE, COLORS, LEAD_STATUSES, LEAD_STATUS_TONE, STAGE_TONE } from "@/lib/constants";
import { formatDate, formatShortDate } from "@/lib/dates";
import { money, num, pct } from "@/lib/format";
import { campaignStats, revenueByCampaign } from "@/lib/metrics";
import { useCRM } from "@/lib/store";

function CampaignDetail() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, campaignById, actions, canEditRecord } = useCRM();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const campaign = campaignById.get(params.id);
  const editable = campaign ? canEditRecord("campaigns", campaign.id) : false;

  const leads = useMemo(() => data.leads.filter((l) => l.campaignId === params.id), [data.leads, params.id]);
  const revenue = useMemo(() => revenueByCampaign(data.opportunities).get(params.id) ?? 0, [data.opportunities, params.id]);
  const expenses = useMemo(() => data.expenses.filter((e) => e.campaignId === params.id).sort((a, b) => b.date.localeCompare(a.date)), [data.expenses, params.id]);
  const opps = useMemo(() => data.opportunities.filter((o) => o.campaignId === params.id), [data.opportunities, params.id]);
  const tasks = useMemo(() => data.tasks.filter((t) => t.campaignId === params.id), [data.tasks, params.id]);
  const activity = useMemo(() => data.activities.filter((a) => a.campaignId === params.id), [data.activities, params.id]);

  if (!campaign) {
    return (
      <Card>
        <EmptyState
          icon="megaphone"
          title="Campaign not found"
          description="It may have been deleted. Head back to the campaign list."
          action={<ButtonLink href="/marketing" variant="primary">All campaigns</ButtonLink>}
        />
      </Card>
    );
  }

  const stats = campaignStats(campaign, leads, revenue);
  const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <>
      <PageHeader
        back={{ href: "/marketing", label: "All campaigns" }}
        title={campaign.name}
        description={campaign.objective || undefined}
        actions={editable && (
          <>
            <Button onClick={() => setEditing(true)}>
              <Icon name="edit" className="h-4 w-4" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => setDeleting(true)}>
              <Icon name="trash" className="h-4 w-4" />
              Delete
            </Button>
          </>
        )}
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
        <Badge tone={CAMPAIGN_STATUS_TONE[campaign.status]}>{campaign.status}</Badge>
        <span>{campaign.channel}</span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="briefcase" className="h-4 w-4 text-ink-400" />
          {campaign.clientId ? <ClientLink id={campaign.clientId} /> : "Northlight (internal)"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="calendar" className="h-4 w-4 text-ink-400" />
          {formatDate(campaign.startDate)} to {formatDate(campaign.endDate)}
        </span>
        <Owner id={campaign.ownerId} full />
      </div>

      <Card className="mb-4">
        <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium text-ink">Budget</span>
          <span className="tabular-nums text-ink-600">
            {money(campaign.spend)} spent of {money(campaign.budget)} ({pct(stats.spendShare, 0)})
          </span>
        </div>
        <ProgressBar value={campaign.spend} max={campaign.budget} color={COLORS.marketing} label="Spend against budget" />
        {campaign.spend > campaign.budget && (
          <p className="mt-2 text-xs font-medium text-red-700">Over budget by {money(campaign.spend - campaign.budget)}.</p>
        )}
      </Card>

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <Stat label="Impressions" value={num(campaign.impressions)} />
          <Stat label="Clicks" value={num(campaign.clicks)} sub={`${pct(stats.ctr, 2)} click rate`} />
          <Stat label="Leads" value={num(stats.leads)} sub={`${stats.qualified} qualified or better`} />
          <Stat label="Cost per lead" value={stats.leads ? money(stats.costPerLead) : "—"} />
          <Stat label="Conversion rate" value={stats.leads ? pct(stats.conversionRate) : "—"} sub={`${stats.converted} converted`} />
          <Stat label="Revenue from won deals" value={money(stats.revenue)} />
          <Stat label="Return on spend" value={campaign.spend > 0 ? `${stats.roas.toFixed(1)}x` : "—"} sub="Won deal value per AED 1 spent" />
          <Stat label="Expenses logged" value={money(expenseTotal)} sub={`${expenses.length} entries`} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lead funnel">
          <HBars
            emptyText="No leads yet"
            items={[
              { label: "Leads", value: stats.leads, color: COLORS.sales, display: num(stats.leads) },
              { label: "Qualified or better", value: stats.qualified, color: COLORS.marketing, display: num(stats.qualified) },
              { label: "Converted", value: stats.converted, color: COLORS.finance, display: num(stats.converted) },
            ]}
          />
        </Card>
        <Card title="Lead outcomes">
          <Donut
            centerLabel="leads"
            slices={LEAD_STATUSES.map((s) => ({ label: s, value: stats.outcomes[s], color: COLORS.leadStatus[s] }))}
            emptyText="This campaign hasn't produced leads yet"
          />
        </Card>
      </div>

      <Card title={`Leads (${leads.length})`} className="mt-4" bodyClassName="p-0 sm:p-0">
        {leads.length === 0 ? (
          <EmptyState compact icon="user" title="No leads linked to this campaign" description="Add a lead in Sales and choose this campaign." action={<ButtonLink href="/sales/leads" size="sm">Go to leads</ButtonLink>} />
        ) : (
          <TableShell label="Leads from this campaign" className="rounded-none border-0">
            <table className="min-w-full divide-y divide-line">
              <thead className="bg-ink-50/60">
                <tr>
                  <th scope="col" className={th}>Lead</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Owner</th>
                  <th scope="col" className={th}>Added</th>
                  <th scope="col" className={thRight}>Est. value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((l) => (
                  <tr key={l.id}>
                    <td className={td}>
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-ink-500">{l.company || l.email}</p>
                    </td>
                    <td className={td}><Badge tone={LEAD_STATUS_TONE[l.status]}>{l.status}</Badge></td>
                    <td className={td}><Owner id={l.ownerId} /></td>
                    <td className={`${td} whitespace-nowrap text-ink-500`}>{formatShortDate(l.createdAt)}</td>
                    <td className={tdRight}>{money(l.estimatedValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Linked expenses" description="Spend booked against this campaign in Finance" bodyClassName="p-0 sm:p-0">
          {expenses.length === 0 ? (
            <EmptyState compact icon="receipt" title="No expenses linked" description="Link an expense to this campaign from the Finance section." action={<ButtonLink href="/finance/expenses" size="sm">Go to expenses</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {expenses.map((e) => (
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
        <Card title="Deals from this campaign" bodyClassName="p-0 sm:p-0">
          {opps.length === 0 ? (
            <EmptyState compact icon="briefcase" title="No deals linked yet" description="Choose this campaign when you create a deal to credit it." action={<ButtonLink href="/sales" size="sm">Open pipeline</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {opps.map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                  <div className="min-w-0">
                    <Link href="/sales" className="break-words font-medium text-ink hover:underline">{o.name}</Link>
                    <p className="mt-0.5"><Badge tone={STAGE_TONE[o.stage]}>{o.stage}</Badge></p>
                  </div>
                  <span className="shrink-0 tabular-nums text-ink">{money(o.value)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <NotesPanel parentType="campaign" parentId={campaign.id} />
        <div className="space-y-4">
          <Card title="Tasks" bodyClassName="py-1 sm:py-1">
            <TaskList tasks={tasks} emptyTitle="No tasks for this campaign" />
          </Card>
          <Card title="Activity">
            <ActivityList activities={activity} showClient={false} emptyText="No activity on this campaign yet." />
          </Card>
        </div>
      </div>

      <Modal open={editing && editable} onClose={() => setEditing(false)} title="Edit campaign" size="lg">
        {editing && (
          <CampaignForm
            initial={campaign}
            onCancel={() => setEditing(false)}
            onSave={(updated) => {
              actions.saveCampaign(updated);
              setEditing(false);
            }}
            onDelete={() => {
              setEditing(false);
              setDeleting(true);
            }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={deleting && editable}
        title="Delete this campaign?"
        message="The campaign and its notes are removed. Leads, deals, expenses and tasks that pointed to it are kept but unlinked."
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          actions.deleteCampaign(campaign.id);
          router.push("/marketing");
        }}
      />
    </>
  );
}

export default function CampaignDetailPage() {
  return (
    <Hydrated>
      <CampaignDetail />
    </Hydrated>
  );
}
