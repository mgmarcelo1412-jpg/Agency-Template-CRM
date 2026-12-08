"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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

  const rows = useMemo(() => data.clients.map((client) => ({ client, roll: clientRollup(data, client.id) })), [data]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter(({ client }) => {
        if (status !== "all" && client.status !== status) return false;
        if (owner !== "all" && client.ownerId !== owner) return false;
        return !term || `${client.name} ${client.industry} ${client.city}`.toLowerCase().includes(term);
      })
      .sort((a, b) => (canSeeFinance ? b.roll.paidRevenue - a.roll.paidRevenue : b.roll.openPipeline - a.roll.openPipeline) || a.client.name.localeCompare(b.client.name));
  }, [rows, q, status, owner, canSeeFinance]);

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

      <div className="mb-3 grid gap-2 sm:grid-cols-3">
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
                <th scope="col" className={th}>Client</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}>Account owner</th>
                {canSeeFinance && <><th scope="col" className={thRight}>Retainer</th><th scope="col" className={thRight}>Paid revenue</th><th scope="col" className={thRight}>Outstanding</th></>}
                <th scope="col" className={thRight}>Open pipeline</th>
                <th scope="col" className={thRight}>Open tasks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map(({ client, roll }) => (
                <tr key={client.id} className="hover:bg-ink-50/50">
                  <td className={td}>
                    <Link href={`/clients/${client.id}`} className="font-medium text-ink hover:text-ochre-700 hover:underline">
                      {client.name}
                    </Link>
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
