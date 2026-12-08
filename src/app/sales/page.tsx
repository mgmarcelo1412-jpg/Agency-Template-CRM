"use client";

import { useEffect, useMemo, useState, type DragEvent } from "react";
import { OpportunityForm } from "@/components/features/forms";
import { SalesNav } from "@/components/features/navs";
import { CampaignLink, ClientLink, NotesPanel } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Owner, Stat } from "@/components/ui/primitives";
import { COLORS, STAGE_TONE } from "@/lib/constants";
import { diffDays, formatShortDate } from "@/lib/dates";
import { cn, money, moneyCompact, pct } from "@/lib/format";
import { dashboardMetrics, openPipeline } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Client, Opportunity, Stage } from "@/lib/types";

function OppCard({ opp, onOpen }: { opp: Opportunity; onOpen: (o: Opportunity) => void }) {
  const { actions, today, contactById, canEditRecord, pipelineStages } = useCRM();
  const editable = canEditRecord("opportunities", opp.id);
  const open = opp.stage !== "Won" && opp.stage !== "Lost";
  const days = diffDays(opp.expectedClose, today);
  const overdue = open && days < 0;
  const contact = opp.contactId ? contactById.get(opp.contactId) : undefined;

  const onDragStart = (event: DragEvent<HTMLLIElement>) => {
    event.dataTransfer.setData("text/plain", opp.id);
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <li draggable={editable} onDragStart={editable ? onDragStart : undefined} className={cn("rounded-md border border-line bg-white p-3 shadow-[0_1px_0_rgba(22,32,46,0.04)]", editable && "cursor-grab active:cursor-grabbing")}>
      <button type="button" onClick={() => onOpen(opp)} className="block w-full rounded text-left text-sm font-medium text-ink hover:text-sales-700">
        {opp.name}
      </button>
      <p className="mt-0.5 text-xs text-ink-500">
        <ClientLink id={opp.clientId} className="font-normal text-ink-500" />
        {contact && <> · {contact.name}</>}
      </p>
      <p className="mt-2 text-base font-semibold tabular-nums text-ink">{money(opp.value)}</p>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={cn("inline-flex items-center gap-1", overdue ? "font-medium text-red-700" : "text-ink-500")}>
          <Icon name="calendar" className="h-3.5 w-3.5" />
          {opp.stage === "Won" || opp.stage === "Lost" ? `Closed ${formatShortDate(opp.closedAt)}` : `${overdue ? "Was due" : "Close"} ${formatShortDate(opp.expectedClose)}`}
        </span>
        <span className="text-ink-600"><Owner id={opp.ownerId} /></span>
      </div>
      {opp.campaignId && (
        <p className="mt-2 truncate text-xs text-ink-500">
          From <CampaignLink id={opp.campaignId} className="font-normal text-mkt-700" />
        </p>
      )}
      <div className="mt-2.5">
        <label className="sr-only" htmlFor={`stage-${opp.id}`}>Move {opp.name} to stage</label>
        <select
          id={`stage-${opp.id}`}
          value={opp.stage}
          disabled={!editable}
          onChange={(e) => actions.moveOpportunity(opp.id, e.target.value as Stage)}
          className="w-full rounded border border-line bg-ink-50/60 px-2 py-1 text-xs text-ink-700"
        >
          {pipelineStages.map((s) => (
            <option key={s} value={s}>
              Stage: {s}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}

function Pipeline() {
  const { data, today, actions, canEditRecord, pipelineStages } = useCRM();
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState("all");
  const [editing, setEditing] = useState<Opportunity | "new" | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);

  useEffect(() => {
    const openCreate = () => setEditing("new");
    window.addEventListener("northlight:create-deal", openCreate);
    return () => window.removeEventListener("northlight:create-deal", openCreate);
  }, []);

  const { clientById } = useCRM();
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.opportunities.filter((o) => {
      if (owner !== "all" && o.ownerId !== owner) return false;
      if (!term) return true;
      return `${o.name} ${clientById.get(o.clientId)?.name ?? ""}`.toLowerCase().includes(term);
    });
  }, [data.opportunities, q, owner, clientById]);

  const columns = useMemo(
    () =>
      pipelineStages.map((stage) => {
        const items = filtered.filter((o) => o.stage === stage);
        items.sort((a, b) =>
          stage === "Won" || stage === "Lost"
            ? (b.closedAt ?? "").localeCompare(a.closedAt ?? "")
            : a.expectedClose.localeCompare(b.expectedClose),
        );
        return { stage, items, total: items.reduce((s, o) => s + o.value, 0) };
      }),
    [filtered, pipelineStages],
  );

  const pipeline = useMemo(() => openPipeline(filtered), [filtered]);
  const metrics = useMemo(() => dashboardMetrics({ ...data, opportunities: filtered }, today, 90), [data, filtered, today]);
  const noActivityDeals = useMemo(() => filtered
    .filter((deal) => !["Won", "Lost"].includes(deal.stage) && !data.activities.some((activity) => activity.opportunityId === deal.id))
    .slice(0, 5), [filtered, data.activities]);
  const filtersActive = q !== "" || owner !== "all";

  const handleSave = (opp: Opportunity, newClient?: Client) => {
    if (newClient) actions.saveClient(newClient);
    actions.saveOpportunity(opp);
    setEditing(null);
  };

  const onDrop = (stage: Stage) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (id && canEditRecord("opportunities", id)) actions.moveOpportunity(id, stage);
    setOverStage(null);
  };

  return (
    <>
      <PageHeader
        title="Sales"
        description="Every deal from first conversation to signed work. Drag a card, or use the stage menu on it."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New deal
          </Button>
        }
      />
      <SalesNav />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          <Stat label="Open pipeline" value={money(pipeline.value)} sub={`${pipeline.count} open deals`} />
          <Stat label="Weighted value" value={money(pipeline.weighted)} sub="Value times stage probability" />
          <Stat label="Won, last 90 days" value={money(metrics.wonValue)} sub={`${metrics.wonCount} deals`} />
          <Stat label="Win rate" value={pct(metrics.winRate, 0)} sub="Won vs lost, last 90 days" />
        </div>
      </Card>

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <SearchInput label="Search deals" placeholder="Search deals or clients" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="all">All owners</option>
          {data.team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </FilterSelect>
        {filtersActive && (
          <div>
            <Button
              onClick={() => {
                setQ("");
                setOwner("all");
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {noActivityDeals.length > 0 && <Card title="Deals needing a follow-up" description="Open deals with no recorded call, email, meeting, or note yet." className="mb-4">
        <ul className="divide-y divide-line">{noActivityDeals.map((deal) => <li key={deal.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0"><button type="button" onClick={() => setEditing(deal)} className="block max-w-full truncate text-left text-sm font-medium text-ink hover:text-sales-700">{deal.name}</button><p className="mt-0.5 text-xs text-ink-500">{deal.stage} · <Owner id={deal.ownerId} /></p></div>
          <span className="text-sm font-semibold tabular-nums text-ink">{money(deal.value)}</span>
        </li>)}</ul>
      </Card>}

      {data.opportunities.length === 0 ? (
        <Card>
          <EmptyState
            icon="funnel"
            title="No deals yet"
            description="Add a deal to start building your pipeline."
            action={<Button variant="primary" onClick={() => setEditing("new")}>Create a deal</Button>}
          />
        </Card>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" role="region" aria-label="Pipeline board" tabIndex={0}>
          <div className="flex min-w-max gap-3">
            {columns.map((col) => (
              <section
                key={col.stage}
                aria-label={`${col.stage} stage`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overStage !== col.stage) setOverStage(col.stage);
                }}
                onDragLeave={() => setOverStage((s) => (s === col.stage ? null : s))}
                onDrop={onDrop(col.stage)}
                className={cn(
                  "w-72 shrink-0 rounded-lg border bg-ink-50/70 p-2.5 transition-colors",
                  overStage === col.stage ? "border-sales-500 bg-sales-50" : "border-line",
                )}
              >
                <header className="mb-2.5 px-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.stage[col.stage] }} aria-hidden="true" />
                      {col.stage}
                    </h2>
                    <Badge tone={STAGE_TONE[col.stage]}>{col.items.length}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-ink-500">{moneyCompact(col.total)}</p>
                </header>
                {col.items.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-xs text-ink-400">
                    {filtersActive ? "No matching deals" : "No deals in this stage"}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {col.items.map((o) => (
                      <OppCard key={o.id} opp={o} onOpen={setEditing} />
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New deal" : "Deal details"} size="lg">
        {editing !== null && (
          <>
            {editing === "new" || canEditRecord("opportunities", editing.id) ? (
              <OpportunityForm
                initial={editing === "new" ? undefined : editing}
                onCancel={() => setEditing(null)}
                onSave={handleSave}
                onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
              />
            ) : (
              <div className="space-y-2 text-sm text-ink-600">
                <p><strong className="text-ink">{editing.name}</strong> · {editing.stage}</p>
                <p>Value: {money(editing.value)} · Owner: <Owner id={editing.ownerId} /></p>
                <p>This deal belongs to a direct report’s workspace and is read-only here.</p>
              </div>
            )}
            {editing !== "new" && (
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="mb-3 text-sm font-semibold text-ink">Notes</h3>
                <NotesPanel parentType="opportunity" parentId={editing.id} bare />
              </div>
            )}
          </>
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this deal?"
        message={deleting ? `"${deleting.name}" and its notes will be removed. Invoices and tasks linked to it are kept.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteOpportunity(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function SalesPage() {
  return (
    <Hydrated>
      <Pipeline />
    </Hydrated>
  );
}



\n