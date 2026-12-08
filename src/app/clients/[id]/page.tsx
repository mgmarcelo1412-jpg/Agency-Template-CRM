"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ClientForm, ContactForm, LogActivityForm, ProjectForm, TaskForm } from "@/components/features/forms";
import { ActivityList, NotesPanel, TaskList } from "@/components/features/shared";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge, Button, ButtonLink, Card, EmptyState, IconButton, Owner, Stat } from "@/components/ui/primitives";
import {
  CAMPAIGN_STATUS_TONE,
  CLIENT_STATUS_TONE,
  INVOICE_TONE,
  LEAD_STATUS_TONE,
  STAGE_TONE,
} from "@/lib/constants";
import { formatDate, formatShortDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { clientRollup, groupTasks, invoiceDisplayStatus } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Contact, Project, Task } from "@/lib/types";

function ClientProfile() {
  const params = useParams<{ id: string }>();
  const { data, today, actions, clientById, canEditRecord, profileRole, profileDepartment } = useCRM();
  const canSeeFinance = profileRole === "super_admin" || profileRole === "admin" || profileDepartment === "finance";
  const client = clientById.get(params.id);
  const canEditClient = client ? canEditRecord("clients", client.id) : false;

  const [dialog, setDialog] = useState<"edit" | "activity" | "task" | null>(null);
  const [contact, setContact] = useState<Contact | "new" | null>(null);
  const [project, setProject] = useState<Project | "new" | null>(null);
  const [task, setTask] = useState<Task | null>(null);

  const id = params.id;
  const contacts = useMemo(() => data.contacts.filter((c) => c.clientId === id).sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)), [data.contacts, id]);
  const campaigns = useMemo(() => data.campaigns.filter((c) => c.clientId === id), [data.campaigns, id]);
  const leads = useMemo(() => data.leads.filter((l) => l.clientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.leads, id]);
  const opps = useMemo(() => data.opportunities.filter((o) => o.clientId === id).sort((a, b) => b.expectedClose.localeCompare(a.expectedClose)), [data.opportunities, id]);
  const invoices = useMemo(() => data.invoices.filter((i) => i.clientId === id).sort((a, b) => b.issueDate.localeCompare(a.issueDate)), [data.invoices, id]);
  const projects = useMemo(() => data.projects.filter((p) => p.clientId === id), [data.projects, id]);
  const tasks = useMemo(() => data.tasks.filter((t) => t.clientId === id), [data.tasks, id]);
  const activity = useMemo(() => data.activities.filter((a) => a.clientId === id), [data.activities, id]);
  const roll = useMemo(() => clientRollup(data, id), [data, id]);
  const taskGroups = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const orderedTasks = [...taskGroups.overdue, ...taskGroups.today, ...taskGroups.upcoming, ...taskGroups.done.slice(0, 3)];

  if (!client) {
    return (
      <Card>
        <EmptyState icon="users" title="Client not found" description="The profile may have been removed." action={<ButtonLink href="/clients" variant="primary">All clients</ButtonLink>} />
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        back={{ href: "/clients", label: "All clients" }}
        title={client.name}
        description={client.description || undefined}
        actions={
          <>
            {canEditClient && <Button onClick={() => setDialog("activity")}>
              <Icon name="phone" className="h-4 w-4" />
              Log activity
            </Button>}
            {canEditClient && <Button onClick={() => setDialog("task")}>
              <Icon name="tasks" className="h-4 w-4" />
              New task
            </Button>}
            {canEditClient && <Button onClick={() => setDialog("edit")}>
              <Icon name="edit" className="h-4 w-4" />
              Edit
            </Button>}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
        <Badge tone={CLIENT_STATUS_TONE[client.status]}>{client.status}</Badge>
        {client.industry && <span>{client.industry}</span>}
        {client.city && <span>{client.city}</span>}
        {client.website && <span>{client.website}</span>}
        <span className="inline-flex items-center gap-1.5">Account owner <Owner id={client.ownerId} full /></span>
        <span className="text-ink-500">Client since {formatDate(client.since)}</span>
      </div>

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          {canSeeFinance && <><Stat label="Paid revenue" value={money(roll.paidRevenue)} sub={`${money(roll.invoiced)} invoiced`} /><Stat label="Outstanding" value={money(roll.outstanding)} /></>}
          <Stat label="Open pipeline" value={money(roll.openPipeline)} sub={`${money(roll.wonValue)} won`} />
          {canSeeFinance && <Stat label="Monthly retainer" value={client.retainer ? money(client.retainer) : "None"} sub={client.retainer ? undefined : "Project-based"} />}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title={`Campaigns (${campaigns.length})`} bodyClassName="p-0 sm:p-0" action={<Link href="/marketing" className="text-xs font-medium text-ink-500 hover:text-ink">Marketing</Link>}>
            {campaigns.length === 0 ? (
              <EmptyState compact icon="megaphone" title="No campaigns for this client" />
            ) : (
              <ul className="divide-y divide-line">
                {campaigns.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                    <div className="min-w-0">
                      <Link href={`/marketing/${c.id}`} className="break-words font-medium text-ink hover:text-mkt-700 hover:underline">{c.name}</Link>
                      <p className="text-xs text-ink-500">{c.channel} · {formatShortDate(c.startDate)} to {formatShortDate(c.endDate)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge tone={CAMPAIGN_STATUS_TONE[c.status]}>{c.status}</Badge>
                      <p className="mt-1 text-xs tabular-nums text-ink-500">{money(c.spend)} of {money(c.budget)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={`Deals (${opps.length})`} bodyClassName="p-0 sm:p-0" action={<Link href="/sales" className="text-xs font-medium text-ink-500 hover:text-ink">Pipeline</Link>}>
            {opps.length === 0 ? (
              <EmptyState compact icon="briefcase" title="No deals yet" description="Create a deal from the Sales pipeline." />
            ) : (
              <ul className="divide-y divide-line">
                {opps.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-ink">{o.name}</p>
                      <p className="text-xs text-ink-500">{o.stage === "Won" || o.stage === "Lost" ? `Closed ${formatShortDate(o.closedAt)}` : `Expected ${formatShortDate(o.expectedClose)}`}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge tone={STAGE_TONE[o.stage]}>{o.stage}</Badge>
                      <p className="mt-1 text-xs tabular-nums text-ink-600">{money(o.value)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={`Leads from this client's campaigns (${leads.length})`} bodyClassName="p-0 sm:p-0" action={<Link href="/sales/leads" className="text-xs font-medium text-ink-500 hover:text-ink">All leads</Link>}>
            {leads.length === 0 ? (
              <EmptyState compact icon="user" title="No campaign leads yet" />
            ) : (
              <ul className="divide-y divide-line">
                {leads.slice(0, 8).map((l) => (
                  <li key={l.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-ink-500">{l.source} · {formatShortDate(l.createdAt)}</p>
                    </div>
                    <Badge tone={LEAD_STATUS_TONE[l.status]}>{l.status}</Badge>
                  </li>
                ))}
                {leads.length > 8 && <li className="px-4 py-2.5 text-xs text-ink-500 sm:px-5">Showing 8 of {leads.length} leads.</li>}
              </ul>
            )}
          </Card>

          {canSeeFinance && <Card title={`Invoices (${invoices.length})`} bodyClassName="p-0 sm:p-0" action={<Link href="/finance/invoices" className="text-xs font-medium text-ink-500 hover:text-ink">Finance</Link>}>
            {invoices.length === 0 ? (
              <EmptyState compact icon="receipt" title="No invoices yet" />
            ) : (
              <ul className="divide-y divide-line">
                {invoices.map((inv) => {
                  const display = invoiceDisplayStatus(inv, today);
                  return (
                    <li key={inv.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{inv.number} <span className="font-normal text-ink-500">· {inv.description}</span></p>
                        <p className="text-xs text-ink-500">Issued {formatShortDate(inv.issueDate)} · due {formatShortDate(inv.dueDate)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tabular-nums text-ink">{money(inv.amount)}</p>
                        <Badge tone={INVOICE_TONE[display]}>{display}</Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>}

          <Card
            title={`Projects (${projects.length})`}
            bodyClassName="p-0 sm:p-0"
            action={canEditClient ? <Button size="sm" onClick={() => setProject("new")}><Icon name="plus" className="h-3.5 w-3.5" />Add project</Button> : undefined}
          >
            {projects.length === 0 ? (
              <EmptyState compact icon="briefcase" title="No projects yet" description="Projects let you link freelancer and production expenses to a client." />
            ) : (
              <ul className="divide-y divide-line">
                {projects.map((p) => {
                  const spent = data.expenses.filter((e) => e.projectId === p.id).reduce((s, e) => s + e.amount, 0);
                  return (
                    <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                      <div className="min-w-0">
                        <p className="break-words font-medium text-ink">{p.name}</p>
                        <p className="text-xs text-ink-500">{formatShortDate(p.startDate)} to {formatShortDate(p.endDate)}{canSeeFinance ? ` · ${money(spent)} spent of ${money(p.budget)}` : ""}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Badge tone={p.status === "Active" ? "green" : p.status === "Planned" ? "slate" : "neutral"}>{p.status}</Badge>
                        {canEditRecord("projects", p.id) && <IconButton label={`Edit project ${p.name}`} icon="edit" onClick={() => setProject(p)} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card
            title={`Contacts (${contacts.length})`}
            action={canEditClient ? <Button size="sm" onClick={() => setContact("new")}><Icon name="plus" className="h-3.5 w-3.5" />Add</Button> : undefined}
          >
            {contacts.length === 0 ? (
              <p className="text-sm text-ink-500">No contacts yet. Add the people you work with at {client.name}.</p>
            ) : (
              <ul className="space-y-4">
                {contacts.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{c.name}{c.isPrimary && <span className="ml-1.5 text-xs font-normal text-sales-700">Primary</span>}</p>
                      <p className="text-xs text-ink-500">{c.role}</p>
                      {c.email && <a href={`mailto:${c.email}`} className="block break-all text-xs text-sales-700 hover:underline">{c.email}</a>}
                      {c.phone && <p className="text-xs text-ink-500">{c.phone}</p>}
                    </div>
                    {canEditRecord("contacts", c.id) && <IconButton label={`Edit ${c.name}`} icon="edit" onClick={() => setContact(c)} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={`Tasks (${tasks.filter((t) => !t.done).length} open)`} bodyClassName="py-1 sm:py-1">
            <TaskList tasks={orderedTasks} showClient={false} onEdit={setTask} emptyTitle="No tasks for this client" />
          </Card>

          <NotesPanel parentType="client" parentId={client.id} />

          <Card title="Activity">
            <ActivityList activities={activity} limit={12} showClient={false} emptyText="No activity yet for this client." />
          </Card>
        </div>
      </div>

      <Modal open={dialog === "edit"} onClose={() => setDialog(null)} title="Edit client" size="lg">
        {dialog === "edit" && (
          <ClientForm
            initial={client}
            onCancel={() => setDialog(null)}
            onSave={(updated) => {
              actions.saveClient(updated);
              setDialog(null);
            }}
          />
        )}
      </Modal>
      <Modal open={dialog === "activity"} onClose={() => setDialog(null)} title="Log activity" description={`A call, email or meeting with ${client.name}.`}>
        {dialog === "activity" && (
          <LogActivityForm
            onCancel={() => setDialog(null)}
            onSave={(kind, summary) => {
              actions.logActivity({ kind, summary, clientId: client.id });
              setDialog(null);
            }}
          />
        )}
      </Modal>
      <Modal open={dialog === "task"} onClose={() => setDialog(null)} title="New task">
        {dialog === "task" && (
          <TaskForm
            defaults={{ clientId: client.id }}
            onCancel={() => setDialog(null)}
            onSave={(t) => {
              actions.saveTask(t);
              setDialog(null);
            }}
          />
        )}
      </Modal>
      <Modal open={task !== null} onClose={() => setTask(null)} title="Edit task">
        {task && (
          <TaskForm
            initial={task}
            onCancel={() => setTask(null)}
            onSave={(t) => {
              actions.saveTask(t);
              setTask(null);
            }}
            onDelete={() => {
              actions.deleteTask(task.id);
              setTask(null);
            }}
          />
        )}
      </Modal>
      <Modal open={contact !== null} onClose={() => setContact(null)} title={contact === "new" ? "New contact" : "Edit contact"} size="lg">
        {contact !== null && (
          <>
            <ContactForm
              initial={contact === "new" ? undefined : contact}
              fixedClientId={client.id}
              onCancel={() => setContact(null)}
              onSave={(c) => {
                actions.saveContact(c);
                setContact(null);
              }}
              onDelete={contact === "new" ? undefined : () => {
                actions.deleteContact(contact.id);
                setContact(null);
              }}
            />
            {contact !== "new" && (
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="mb-3 text-sm font-semibold text-ink">Notes</h3>
                <NotesPanel parentType="contact" parentId={contact.id} bare />
              </div>
            )}
          </>
        )}
      </Modal>
      <Modal open={project !== null} onClose={() => setProject(null)} title={project === "new" ? "New project" : "Edit project"} size="lg">
        {project !== null && (
          <ProjectForm
            initial={project === "new" ? undefined : project}
            fixedClientId={client.id}
            onCancel={() => setProject(null)}
            onSave={(p) => {
              actions.saveProject(p);
              setProject(null);
            }}
            onDelete={project === "new" ? undefined : () => {
              actions.deleteProject(project.id);
              setProject(null);
            }}
          />
        )}
      </Modal>
    </>
  );
}

export default function ClientProfilePage() {
  return (
    <Hydrated>
      <ClientProfile />
    </Hydrated>
  );
}
