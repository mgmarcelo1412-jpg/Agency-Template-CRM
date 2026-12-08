"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Donut } from "@/components/charts/Donut";
import { HBars } from "@/components/charts/HBars";
import { CampaignForm, LeadForm } from "@/components/features/forms";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Owner, ProgressBar, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { CAMPAIGN_STATUSES, CAMPAIGN_STATUS_TONE, CHANNELS, COLORS, LEAD_STATUSES } from "@/lib/constants";
import { formatShortDate } from "@/lib/dates";
import { money, moneyCompact, num, numCompact, pct, safeDiv } from "@/lib/format";
import { leadOutcomes, leadsByCampaign, spendByChannel } from "@/lib/metrics";
import { useCRM } from "@/lib/store";

function Marketing() {
  const { data, actions, clientById, today } = useCRM();
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState("all");
  const [status, setStatus] = useState("all");
  const [client, setClient] = useState("all");
  const [owner, setOwner] = useState("all");
  const [creating, setCreating] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);

  const leadMap = useMemo(() => leadsByCampaign(data.leads), [data.leads]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.campaigns
      .filter((c) => {
        if (channel !== "all" && c.channel !== channel) return false;
        if (status !== "all" && c.status !== status) return false;
        if (client === "internal" ? c.clientId !== null : client !== "all" && c.clientId !== client) return false;
        if (owner !== "all" && c.ownerId !== owner) return false;
        if (!term) return true;
        const clientName = c.clientId ? clientById.get(c.clientId)?.name ?? "" : "Northlight";
        return `${c.name} ${clientName} ${c.channel}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [data.campaigns, q, channel, status, client, owner, clientById]);

  const totals = useMemo(() => {
    const leads = filtered.flatMap((c) => leadMap.get(c.id) ?? []);
    const spend = filtered.reduce((s, c) => s + c.spend, 0);
    const impressions = filtered.reduce((s, c) => s + c.impressions, 0);
    const clicks = filtered.reduce((s, c) => s + c.clicks, 0);
    const converted = leads.filter((l) => l.status === "Converted").length;
    return {
      leads,
      spend,
      budget: filtered.reduce((s, c) => s + c.budget, 0),
      impressions,
      clicks,
      ctr: safeDiv(clicks, impressions),
      cpl: safeDiv(spend, leads.length),
      conversion: safeDiv(converted, leads.length),
    };
  }, [filtered, leadMap]);

  const outcomes = useMemo(() => leadOutcomes(totals.leads), [totals.leads]);
  const schedule = useMemo(() => filtered.filter((campaign) => campaign.endDate >= today && ["Planned", "Active"].includes(campaign.status)).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 6), [filtered, today]);
  const channels = useMemo(() => spendByChannel(filtered), [filtered]);
  const filtersActive = q !== "" || channel !== "all" || status !== "all" || client !== "all" || owner !== "all";
  const clearFilters = () => {
    setQ("");
    setChannel("all");
    setStatus("all");
    setClient("all");
    setOwner("all");
  };

  return (
    <>
      <PageHeader
        title="Marketing"
        description="Campaigns, spend and the leads they bring in. Totals below follow your filters."
        actions={<div className="flex flex-wrap gap-2"><Button onClick={() => setCreatingLead(true)}><Icon name="plus" className="h-4 w-4" />Capture lead</Button><Button variant="primary" onClick={() => setCreating(true)}><Icon name="plus" className="h-4 w-4" />New campaign</Button></div>}
      />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Budget" value={moneyCompact(totals.budget)} sub={`${filtered.length} campaigns`} />
          <Stat label="Spend" value={moneyCompact(totals.spend)} sub={`${pct(safeDiv(totals.spend, totals.budget), 0)} of budget`} />
          <Stat label="Impressions" value={numCompact(totals.impressions)} />
          <Stat label="Clicks" value={numCompact(totals.clicks)} sub={`${pct(totals.ctr, 2)} click rate`} />
          <Stat label="Leads" value={num(totals.leads.length)} sub={`${money(totals.cpl)} per lead`} />
          <Stat label="Conversion rate" value={pct(totals.conversion)} sub="Leads that converted" />
        </div>
      </Card>

      <Card title="Campaign calendar" description="Upcoming and active campaign dates." className="mb-4">
        {schedule.length ? <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{schedule.map((campaign) => <li key={campaign.id} className="flex items-start justify-between gap-3 rounded-md border border-line p-3"><div className="min-w-0"><Link href={`/marketing/${campaign.id}`} className="block truncate text-sm font-medium text-ink hover:text-mkt-700 hover:underline">{campaign.name}</Link><p className="mt-1 text-xs text-ink-500">{formatShortDate(campaign.startDate)} – {formatShortDate(campaign.endDate)}</p></div><Badge tone={CAMPAIGN_STATUS_TONE[campaign.status]}>{campaign.status}</Badge></li>)}</ul> : <p className="text-sm text-ink-500">No upcoming campaigns match these filters.</p>}
      </Card>

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <SearchInput label="Search campaigns" placeholder="Search campaigns" value={q} onChange={(e) => setQ(e.target.value)} className="lg:col-span-1" />
        <FilterSelect label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="all">All channels</option>
          {CHANNELS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {CAMPAIGN_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Client" value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="all">All clients</option>
          <option value="internal">Internal (Northlight)</option>
          {data.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="all">All owners</option>
          {data.team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </FilterSelect>
      </div>

      {filtered.length === 0 ? (
        <Card>
          {data.campaigns.length === 0 ? (
            <EmptyState
              icon="megaphone"
              title="No campaigns yet"
              description="Create a campaign to track budget, spend and the leads it generates."
              action={<Button variant="primary" onClick={() => setCreating(true)}>Create a campaign</Button>}
            />
          ) : (
            <EmptyState
              icon="search"
              title="No campaigns match these filters"
              description="Try a different search, or clear the filters."
              action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined}
            />
          )}
        </Card>
      ) : (
        <TableShell label="Campaigns">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Campaign</th>
                <th scope="col" className={th}>Channel</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}>Owner</th>
                <th scope="col" className={th}>Dates</th>
                <th scope="col" className={`${th} min-w-[11rem]`}>Spend of budget</th>
                <th scope="col" className={thRight}>Leads</th>
                <th scope="col" className={thRight}>Cost per lead</th>
                <th scope="col" className={thRight}>Conversion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => {
                const leads = leadMap.get(c.id) ?? [];
                const converted = leads.filter((l) => l.status === "Converted").length;
                const clientName = c.clientId ? clientById.get(c.clientId)?.name : "Northlight (internal)";
                return (
                  <tr key={c.id} className="hover:bg-ink-50/50">
                    <td className={td}>
                      <Link href={`/marketing/${c.id}`} className="font-medium text-ink hover:text-mkt-700 hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-ink-500">{clientName}</p>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{c.channel}</td>
                    <td className={td}>
                      <Badge tone={CAMPAIGN_STATUS_TONE[c.status]}>{c.status}</Badge>
                    </td>
                    <td className={td}><Owner id={c.ownerId} /></td>
                    <td className={`${td} whitespace-nowrap text-ink-500`}>
                      {formatShortDate(c.startDate)} to {formatShortDate(c.endDate)}
                    </td>
                    <td className={td}>
                      <div className="mb-1 flex justify-between gap-3 text-xs tabular-nums text-ink-600">
                        <span>{money(c.spend)}</span>
                        <span className="text-ink-400">{money(c.budget)}</span>
                      </div>
                      <ProgressBar value={c.spend} max={c.budget} color={COLORS.marketing} label={`${c.name} spend against budget`} />
                    </td>
                    <td className={tdRight}>{leads.length}</td>
                    <td className={tdRight}>{leads.length ? money(c.spend / leads.length) : "—"}</td>
                    <td className={tdRight}>{leads.length ? pct(converted / leads.length) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
      )}

      {filtered.length > 0 && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card title="Lead outcomes" description="Where leads from these campaigns stand today">
            <Donut
              centerLabel="leads"
              slices={LEAD_STATUSES.map((s) => ({ label: s, value: outcomes[s], color: COLORS.leadStatus[s] }))}
              emptyText="These campaigns haven't produced leads yet"
            />
          </Card>
          <Card title="Spend by channel">
            <HBars
              emptyText="No spend recorded yet"
              items={channels.map((c, i) => ({
                label: c.channel,
                value: c.spend,
                color: COLORS.palette[i % COLORS.palette.length],
                display: money(c.spend),
              }))}
            />
          </Card>
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New campaign" size="lg">
        {creating && (
          <CampaignForm
            onCancel={() => setCreating(false)}
            onSave={(campaign) => {
              actions.saveCampaign(campaign);
              setCreating(false);
            }}
          />
        )}
      </Modal>
      <Modal open={creatingLead} onClose={() => setCreatingLead(false)} title="Capture a lead" size="lg">
        {creatingLead && <LeadForm onCancel={() => setCreatingLead(false)} onSave={(lead, note) => { actions.saveLead(lead, note); setCreatingLead(false); }} />}
      </Modal>
    </>
  );
}

export default function MarketingPage() {
  return (
    <Hydrated>
      <Marketing />
    </Hydrated>
  );
}
