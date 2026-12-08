"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Client } from "@/lib/types";
import { ClientForm } from "@/components/features/forms";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Owner } from "@/components/ui/primitives";
import { TableShell, td, tdRight, th, thRight } from "@/components/ui/table";
import { CLIENT_STATUSES, CLIENT_STATUS_TONE } from "@/lib/constants";
import { money } from "@/lib/format";
import { clientRollup } from "@/lib/metrics";
import { useCRM } from "@/lib/store";

function Clients() {
  const { data, actions, profileRole, profileDepartment } = useCRM();
  const canSeeFinance = profileRole === "super_admin" || profileRole === "admin" || profileDepartment === "finance";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [owner, setOwner] = useState("all");
  const [creating, setCreating] = useState(false);
  const [sortField, setSortField] = useState<"name" | "status" | "value">("name");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [savedView, setSavedView] = useState("all");
  const [bulkStatus, setBulkStatus] = useState("Active");

  const rows = useMemo(() => data.clients.map((client) => ({ client, roll: clientRollup(data, client.id) })), [data]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter(({ client }) => {
        if (status !== "all" && client.status !== status) return false;
        if (owner !== "all" && client.ownerId !== owner) return false;
        return !term || `${client.name} ${client.industry} ${client.city}`.toLowerCase().includes(term);
      })
      .sort((a, b) => sortField === "name" ? a.client.name.localeCompare(b.client.name) : sortField === "status" ? a.client.status.localeCompare(b.client.status) : (b.client.retainer ?? 0) - (a.client.retainer ?? 0));
  }, [rows, q, status, owner, sortField]);

  const filtersActive = q !== "" || status !== "all" || owner !== "all";
  const clearFilters = () => {
    setQ("");
    setStatus("all");
    setOwner("all");
  };

  return (
    <>
      <PageHeader
        title="Clients"
        description="One profile per client, bringing together campaigns, leads, deals, invoices and everything the team has said about them."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" className="h-4 w-4" />
            New client
          </Button>
        }
      />

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect label="Saved view" value={savedView} onChange={(e) => { const view=e.target.value; setSavedView(view); setStatus(view === "active" ? "Active" : view === "prospects" ? "Prospect" : "all"); }}>
          <option value="all">All clients</option><option value="active">Active retainers</option><option value="prospects">Prospects</option>
        </FilterSelect>
        <SearchInput label="Search clients" placeholder="Search name, industry or city" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {CLIENT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Account owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="all">All owners</option>
          {data.team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </FilterSelect>
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-ink-500">{selectedIds.length} selected</span><div className="flex items-center gap-2"><label className="sr-only" htmlFor="bulk-status">Set selected client status</label><select id="bulk-status" value={bulkStatus} onChange={(e)=>setBulkStatus(e.target.value)} className="rounded-md border border-line px-2 py-1.5 text-xs"><option>Active</option><option>Prospect</option><option>Past</option></select><Button size="sm" disabled={!selectedIds.length} onClick={()=>{for(const id of selectedIds){const client=data.clients.find((item)=>item.id===id);if(client)actions.saveClient({...client,status:bulkStatus as Client["status"]});}setSelectedIds([]);}}>Apply status</Button></div></div>

      {filtered.length === 0 ? (
        <Card>
          {data.clients.length === 0 ? (
            <EmptyState icon="users" title="No clients yet" description="Add a client to start linking campaigns, deals and invoices to one profile." action={<Button variant="primary" onClick={() => setCreating(true)}>Add a client</Button>} />
          ) : (
            <EmptyState icon="search" title="No clients match these filters" action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined} />
          )}
        </Card>
      ) : (
        <TableShell label="Clients">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}><div className="flex items-center gap-2"><input aria-label="Select all visible clients" type="checkbox" checked={filtered.length>0 && filtered.every(({client})=>selectedIds.includes(client.id))} onChange={(e)=>setSelectedIds(e.target.checked ? Array.from(new Set([...selectedIds,...filtered.map(({client})=>client.id)])) : selectedIds.filter((id)=>!filtered.some((row)=>row.client.id===id)))} />Client <button type="button" onClick={()=>setSortField("name")} aria-label="Sort by client name">↕</button></div></th>
                <th scope="col" className={th}>Status <button type="button" onClick={()=>setSortField("status")} aria-label="Sort by status">↕</button></th>
                <th scope="col" className={th}>Account owner</th>
                {canSeeFinance && <><th scope="col" className={thRight}>Retainer <button type="button" onClick={()=>setSortField("value")} aria-label="Sort by retainer">↕</button></th><th scope="col" className={thRight}>Paid revenue</th><th scope="col" className={thRight}>Outstanding</th></>}
                <th scope="col" className={thRight}>Open pipeline</th>
                <th scope="col" className={thRight}>Open tasks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map(({ client, roll }) => (
                <tr key={client.id} onClick={() => setSelectedClient(client)} className="cursor-pointer hover:bg-ink-50/50">
                  <td className={td}>
                    <div className="flex items-center gap-2"><input aria-label={`Select ${client.name}`} type="checkbox" checked={selectedIds.includes(client.id)} onClick={(event)=>event.stopPropagation()} onChange={(event)=>setSelectedIds((ids)=>event.target.checked?[...ids,client.id]:ids.filter((id)=>id!==client.id))}/><Link href={`/clients/${client.id}`} onClick={(event)=>event.stopPropagation()} className="font-medium text-ink hover:text-ochre-700 hover:underline">
                      {client.name}
                    </Link></div>
                    <p className="text-xs text-ink-500">{[client.industry, client.city].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className={td}><Badge tone={CLIENT_STATUS_TONE[client.status]}>{client.status}</Badge></td>
                  <td className={td}><Owner id={client.ownerId} /></td>
                  {canSeeFinance && <><td className={tdRight}>{client.retainer ? `${money(client.retainer)}/mo` : "Project-based"}</td><td className={tdRight}>{money(roll.paidRevenue)}</td><td className={tdRight}>{roll.outstanding ? money(roll.outstanding) : "—"}</td></>}
                  <td className={tdRight}>{roll.openPipeline ? money(roll.openPipeline) : "—"}</td>
                  <td className={tdRight}>{roll.openTasks || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      {selectedClient && <div className="fixed inset-0 z-40"><button type="button" aria-label="Close client details" className="absolute inset-0 bg-ink/30" onClick={()=>setSelectedClient(null)} /><aside role="dialog" aria-modal="true" aria-label={`${selectedClient.name} client details`} className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-line bg-white p-5 shadow-2xl dark:bg-ink-900"><div className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-wide text-ink-400">Client profile</p><h2 className="mt-1 text-xl font-semibold text-ink">{selectedClient.name}</h2><p className="mt-1 text-sm text-ink-500">{selectedClient.industry}{selectedClient.city ? ` · ${selectedClient.city}` : ""}</p></div><Button size="sm" onClick={()=>setSelectedClient(null)}>Close</Button></div><div className="mt-5 space-y-3 rounded-lg border border-line p-4 text-sm"><p><span className="text-ink-400">Status</span><br/><Badge tone={CLIENT_STATUS_TONE[selectedClient.status]}>{selectedClient.status}</Badge></p><p><span className="text-ink-400">Contact</span><br/>{data.contacts.find((contact)=>contact.clientId===selectedClient.id && contact.isPrimary)?.name ?? "No primary contact"}</p><p><span className="text-ink-400">Account owner</span><br/><Owner id={selectedClient.ownerId}/></p>{canSeeFinance && <p><span className="text-ink-400">Monthly retainer</span><br/>{selectedClient.retainer ? `${money(selectedClient.retainer)}/mo` : "Project-based"}</p>}</div><Link href={`/clients/${selectedClient.id}`} className="mt-4 inline-flex rounded-md bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700">Open client page</Link></aside></div>}

      <Modal open={creating} onClose={() => setCreating(false)} title="New client" size="lg">
        {creating && (
          <ClientForm
            onCancel={() => setCreating(false)}
            onSave={(client) => {
              actions.saveClient(client);
              setCreating(false);
            }}
          />
        )}
      </Modal>
    </>
  );
}

export default function ClientsPage() {
  return (
    <Hydrated>
      <Clients />
    </Hydrated>
  );
}



\n