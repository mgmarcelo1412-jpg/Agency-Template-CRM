"use client";

import { useMemo, useState } from "react";
import { LeadForm, OpportunityForm } from "@/components/features/forms";
import { SalesNav } from "@/components/features/navs";
import { CampaignLink, ClientLink, NotesPanel } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Owner, Stat } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_TONE } from "@/lib/constants";
import { formatShortDate } from "@/lib/dates";
import { money, num, pct, safeDiv } from "@/lib/format";
import { latestNoteBy } from "@/lib/metrics";
import { leadScore, leadTemperature } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Client, Lead, Opportunity } from "@/lib/types";

function Leads() {
  const { data, actions, canEditRecord, today, leadScoreThresholds } = useCRM();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [owner, setOwner] = useState("all");
  const [scope, setScope] = useState("all");
  const [editing, setEditing] = useState<Lead | "new" | null>(null);
  const [dealFor, setDealFor] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState<Lead | null>(null);

  const notes = useMemo(() => latestNoteBy(data.notes, "lead"), [data.notes]);
  const clientsWithLeads = useMemo(() => {
    const ids = new Set(data.leads.map((l) => l.clientId).filter((id): id is string => Boolean(id)));
    return data.clients.filter((c) => ids.has(c.id));
  }, [data]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.leads
      .filter((l) => {
        if (status !== "all" && l.status !== status) return false;
        if (source !== "all" && l.source !== source) return false;
        if (owner !== "all" && l.ownerId !== owner) return false;
        if (scope === "prospects" ? l.clientId !== null : scope !== "all" && l.clientId !== scope) return false;
        return !term || `${l.name} ${l.company} ${l.email}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.leads, q, status, source, owner, scope]);

  const converted = filtered.filter((l) => l.status === "Converted").length;
  const qualified = filtered.filter((l) => l.status === "Qualified").length;
  const filtersActive = q !== "" || status !== "all" || source !== "all" || owner !== "all" || scope !== "all";
  const clearFilters = () => {
    setQ("");
    setStatus("all");
    setSource("all");
    setOwner("all");
    setScope("all");
  };
  const topLeads = useMemo(() => data.leads
    .filter((lead) => !["Converted", "Unqualified"].includes(lead.status))
    .map((lead) => ({ lead, score: leadScore(lead, today) }))
    .sort((a, b) => b.score - a.score || b.lead.createdAt.localeCompare(a.lead.createdAt))
    .slice(0, 5), [data.leads, today]);

  const createDeal = (opp: Opportunity, newClient?: Client) => {
    if (newClient) actions.saveClient(newClient);
    actions.saveOpportunity(opp);
    if (dealFor) actions.saveLead({ ...dealFor, status: "Converted" });
    setDealFor(null);
    setEditing(null);
  };

  return (
    <>
      <PageHeader
        title="Sales"
        description="Everyone who has shown interest, where they came from and who owns the follow-up."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New lead
          </Button>
        }
      />
      <SalesNav />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <Stat label="Leads" value={num(filtered.length)} sub="Matching your filters" />
          <Stat label="Qualified" value={num(qualified)} />
          <Stat label="Converted" value={num(converted)} />
          <Stat label="Conversion rate" value={pct(safeDiv(converted, filtered.length))} />
        </div>
      </Card>

      <Card title="Top 5 leads today" description="Prioritized by engagement, estimated value, source, and recency." className="mb-4">
        {topLeads.length ? <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{topLeads.map(({ lead, score }) => {
          const temperature = leadTemperature(score, leadScoreThresholds.hot, leadScoreThresholds.warm);
          return <li key={lead.id} className="min-w-0 rounded-md border border-line p-3">
            <div className="flex items-center justify-between gap-2"><Badge tone={temperature === "Hot" ? "red" : temperature === "Warm" ? "amber" : "blue"}>{temperature} · {score}</Badge><span className="text-xs text-ink-400">{formatShortDate(lead.createdAt)}</span></div>
            <button type="button" onClick={() => setEditing(lead)} className="mt-2 block max-w-full truncate text-left text-sm font-semibold text-ink hover:text-sales-700">{lead.name}</button>
            <p className="mt-1 truncate text-xs text-ink-500">{lead.company || lead.source}</p>
          </li>;
        })}</ol> : <p className="text-sm text-ink-500">No active leads to prioritize yet.</p>}
      </Card>

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <SearchInput label="Search leads" placeholder="Search name, company or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Source" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="all">All sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s}>{s}</option>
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
        <FilterSelect label="Whose leads" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">All leads</option>
          <option value="prospects">Agency prospects</option>
          {clientsWithLeads.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
      </div>

      {filtered.length === 0 ? (
        <Card>
          {data.leads.length === 0 ? (
            <EmptyState icon="user" title="No leads yet" description="Add a lead to start tracking follow-ups." action={<Button variant="primary" onClick={() => setEditing("new")}>Add a lead</Button>} />
          ) : (
            <EmptyState icon="search" title="No leads match these filters" description="Try a different search, or clear the filters." action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined} />
          )}
        </Card>
      ) : (
        <TableShell label="Leads">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Lead</th>
                <th scope="col" className={th}>Source</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}>Score</th>
                <th scope="col" className={th}>Owner</th>
                <th scope="col" className={th}>Campaign</th>
                <th scope="col" className={th}>For client</th>
                <th scope="col" className={th}>Added</th>
                <th scope="col" className={thRight}>Est. value</th>
                <th scope="col" className={`${th} min-w-[14rem]`}>Latest note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((l) => (
                <tr key={l.id} className="hover:bg-ink-50/50">
                  <td className={td}>
                    <button type="button" onClick={() => setEditing(l)} className="rounded text-left font-medium text-ink hover:text-sales-700 hover:underline">
                      {l.name}
                    </button>
                    <p className="text-xs text-ink-500">{[l.role, l.company].filter(Boolean).join(" at ") || l.email}</p>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{l.source}</td>
                  <td className={td}><Badge tone={LEAD_STATUS_TONE[l.status]}>{l.status}</Badge></td>
                  {(() => { const temperature = leadTemperature(leadScore(l, today), leadScoreThresholds.hot, leadScoreThresholds.warm); return <td className={td}><Badge tone={temperature === "Hot" ? "red" : temperature === "Warm" ? "amber" : "blue"}>{temperature}</Badge></td>; })()}
                  <td className={td}><Owner id={l.ownerId} /></td>
                  <td className={td}>{l.campaignId ? <CampaignLink id={l.campaignId} /> : <span className="text-ink-400">None</span>}</td>
                  <td className={td}>{l.clientId ? <ClientLink id={l.clientId} /> : <span className="text-ink-500">Agency prospect</span>}</td>
                  <td className={`${td} whitespace-nowrap text-ink-500`}>{formatShortDate(l.createdAt)}</td>
                  <td className={tdRight}>{l.estimatedValue ? money(l.estimatedValue) : "—"}</td>
                  <td className={`${td} max-w-xs text-xs text-ink-600`}>
                    <span className="line-clamp-2">{notes.get(l.id)?.body ?? <span className="text-ink-400">No notes</span>}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New lead" : (editing?.name ?? "Lead")} size="lg">
        {editing !== null && (
          <>
            {editing !== "new" && !canEditRecord("leads", editing.id) ? (
              <div className="text-sm text-ink-600">This lead belongs to another workspace and is read-only.</div>
            ) : (
              <LeadForm
                initial={editing === "new" ? undefined : editing}
                onCancel={() => setEditing(null)}
                onSave={(lead, note) => {
                  actions.saveLead(lead, note);
                  setEditing(null);
                }}
                onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
              />
            )}
            {editing !== "new" && (
              <div className="mt-6 space-y-4 border-t border-line pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">Notes</h3>
                  {canEditRecord("leads", editing.id) && <Button size="sm" onClick={() => setDealFor(editing)}>
                    <Icon name="briefcase" className="h-3.5 w-3.5" />
                    Create deal from this lead
                  </Button>}
                </div>
                <NotesPanel parentType="lead" parentId={editing.id} bare />
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal open={dealFor !== null} onClose={() => setDealFor(null)} title="Create a deal from this lead" size="lg">
        {dealFor && (
          <OpportunityForm
            defaults={{
              name: `${dealFor.company || dealFor.name}: new engagement`,
              clientId: dealFor.clientId ?? undefined,
              newClientName: dealFor.clientId ? undefined : dealFor.company || dealFor.name,
              campaignId: dealFor.campaignId,
              leadId: dealFor.id,
              value: dealFor.estimatedValue || undefined,
            }}
            onCancel={() => setDealFor(null)}
            onSave={createDeal}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this lead?"
        message={deleting ? `${deleting.name} and their notes will be removed.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteLead(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function LeadsPage() {
  return (
    <Hydrated>
      <Leads />
    </Hydrated>
  );
}
