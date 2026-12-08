"use client";

import { useMemo, useState } from "react";
import { ContactForm } from "@/components/features/forms";
import { SalesNav } from "@/components/features/navs";
import { ClientLink, NotesPanel } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, Card, EmptyState, Owner } from "@/components/ui/primitives";
import { TableShell, td, th } from "@/components/ui/table";
import { latestNoteBy } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Contact } from "@/lib/types";

function Contacts() {
  const { data, actions, clientById, canEditRecord } = useCRM();
  const [q, setQ] = useState("");
  const [client, setClient] = useState("all");
  const [status, setStatus] = useState("all");
  const [owner, setOwner] = useState("all");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const notes = useMemo(() => latestNoteBy(data.notes, "contact"), [data.notes]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.contacts
      .filter((c) => {
        if (client !== "all" && c.clientId !== client) return false;
        if (status !== "all" && c.status !== status) return false;
        if (owner !== "all" && c.ownerId !== owner) return false;
        return !term || `${c.name} ${c.email} ${c.role} ${clientById.get(c.clientId)?.name ?? ""}`.toLowerCase().includes(term);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data.contacts, q, client, status, owner, clientById]);

  const filtersActive = q !== "" || client !== "all" || status !== "all" || owner !== "all";
  const clearFilters = () => {
    setQ("");
    setClient("all");
    setStatus("all");
    setOwner("all");
  };

  return (
    <>
      <PageHeader
        title="Sales"
        description="The people you work with at each client or prospect."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New contact
          </Button>
        }
      />
      <SalesNav />

      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput label="Search contacts" placeholder="Search name, email or client" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Client" value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="all">All clients</option>
          {data.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Any status</option>
          <option>Active</option>
          <option>Inactive</option>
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
          {data.contacts.length === 0 ? (
            <EmptyState icon="users" title="No contacts yet" description="Add the people you speak to at each client." action={<Button variant="primary" onClick={() => setEditing("new")}>Add a contact</Button>} />
          ) : (
            <EmptyState icon="search" title="No contacts match these filters" action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined} />
          )}
        </Card>
      ) : (
        <TableShell label="Contacts">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-ink-50/60">
              <tr>
                <th scope="col" className={th}>Contact</th>
                <th scope="col" className={th}>Client</th>
                <th scope="col" className={th}>Email</th>
                <th scope="col" className={th}>Phone</th>
                <th scope="col" className={th}>Source</th>
                <th scope="col" className={th}>Owner</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={`${th} min-w-[14rem]`}>Latest note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-ink-50/50">
                  <td className={td}>
                    <button type="button" onClick={() => setEditing(c)} className="rounded text-left font-medium text-ink hover:text-sales-700 hover:underline">
                      {c.name}
                    </button>
                    <p className="text-xs text-ink-500">
                      {c.role}
                      {c.isPrimary && <span className="ml-1.5 text-sales-700">· Primary</span>}
                    </p>
                  </td>
                  <td className={td}><ClientLink id={c.clientId} /></td>
                  <td className={td}>
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className="text-sales-700 hover:underline">
                        {c.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{c.phone || "—"}</td>
                  <td className={`${td} whitespace-nowrap`}>{c.source}</td>
                  <td className={td}><Owner id={c.ownerId} /></td>
                  <td className={td}><Badge tone={c.status === "Active" ? "green" : "neutral"}>{c.status}</Badge></td>
                  <td className={`${td} max-w-xs text-xs text-ink-600`}>
                    <span className="line-clamp-2">{notes.get(c.id)?.body ?? <span className="text-ink-400">No notes</span>}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New contact" : (editing?.name ?? "Contact")} size="lg">
        {editing !== null && (
          <>
            {editing !== "new" && !canEditRecord("contacts", editing.id) ? (
              <div className="text-sm text-ink-600">This contact belongs to another workspace and is read-only.</div>
            ) : (
              <ContactForm
                initial={editing === "new" ? undefined : editing}
                onCancel={() => setEditing(null)}
                onSave={(contact) => {
                  actions.saveContact(contact);
                  setEditing(null);
                }}
                onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
              />
            )}
            {editing !== "new" && (
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="mb-3 text-sm font-semibold text-ink">Notes</h3>
                <NotesPanel parentType="contact" parentId={editing.id} bare />
              </div>
            )}
          </>
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this contact?"
        message={deleting ? `${deleting.name} and their notes will be removed.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteContact(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function ContactsPage() {
  return (
    <Hydrated>
      <Contacts />
    </Hydrated>
  );
}
