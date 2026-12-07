import type {
  Activity,
  ActivityKind,
  Campaign,
  Client,
  Contact,
  CRMData,
  Expense,
  ID,
  Invoice,
  Lead,
  Note,
  NoteParent,
  Opportunity,
  Project,
  Stage,
  Task,
} from "./types";
import { nowISO, todayISO } from "./dates";

export type Updater = (fn: (d: CRMData) => CRMData) => void;

let counter = 0;
/** Short unique id. Only call this from event handlers, never during render. */
export function uid(prefix: string): ID {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export interface ActivityInput {
  kind: ActivityKind;
  summary: string;
  clientId?: ID | null;
  campaignId?: ID | null;
  leadId?: ID | null;
  opportunityId?: ID | null;
  invoiceId?: ID | null;
}

export interface ActionOptions {
  /** Used by the live demo simulator without changing the selected user. */
  actorId?: ID;
}

export interface CRMActions {
  saveClient: (client: Client) => void;
  saveContact: (contact: Contact) => void;
  deleteContact: (id: ID) => void;
  saveCampaign: (campaign: Campaign) => void;
  deleteCampaign: (id: ID) => void;
  saveLead: (lead: Lead, initialNote?: string, options?: ActionOptions) => void;
  deleteLead: (id: ID) => void;
  saveOpportunity: (opportunity: Opportunity) => void;
  moveOpportunity: (id: ID, stage: Stage, options?: ActionOptions) => void;
  deleteOpportunity: (id: ID) => void;
  saveProject: (project: Project) => void;
  deleteProject: (id: ID) => void;
  saveInvoice: (invoice: Invoice, options?: ActionOptions) => void;
  markInvoiceSent: (id: ID) => void;
  markInvoicePaid: (id: ID, options?: ActionOptions) => void;
  deleteInvoice: (id: ID) => void;
  saveExpense: (expense: Expense) => void;
  deleteExpense: (id: ID) => void;
  saveTask: (task: Task) => void;
  toggleTask: (id: ID, options?: ActionOptions) => void;
  deleteTask: (id: ID) => void;
  addNote: (parentType: NoteParent, parentId: ID, body: string, options?: ActionOptions) => void;
  deleteNote: (id: ID) => void;
  logActivity: (input: ActivityInput) => void;
}

function upsert<T extends { id: ID }>(list: T[], item: T): T[] {
  const index = list.findIndex((x) => x.id === item.id);
  if (index === -1) return [item, ...list];
  const copy = list.slice();
  copy[index] = item;
  return copy;
}

function without<T extends { id: ID }>(list: T[], id: ID): T[] {
  return list.filter((x) => x.id !== id);
}

export function nextInvoiceNumber(invoices: Invoice[]): string {
  const highest = invoices.reduce((max, inv) => {
    const n = Number(inv.number.replace(/\D/g, ""));
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  return `INV-${highest + 1}`;
}

/** Find the client/campaign/etc. that a note belongs to, so activity can be linked to them. */
function linksForParent(d: CRMData, type: NoteParent, id: ID): { links: Partial<ActivityInput>; label: string } {
  switch (type) {
    case "client": {
      const c = d.clients.find((x) => x.id === id);
      return { links: { clientId: id }, label: c?.name ?? "a client" };
    }
    case "campaign": {
      const c = d.campaigns.find((x) => x.id === id);
      return { links: { campaignId: id, clientId: c?.clientId ?? null }, label: c?.name ?? "a campaign" };
    }
    case "lead": {
      const l = d.leads.find((x) => x.id === id);
      return { links: { leadId: id, clientId: l?.clientId ?? null }, label: l?.name ?? "a lead" };
    }
    case "opportunity": {
      const o = d.opportunities.find((x) => x.id === id);
      return { links: { opportunityId: id, clientId: o?.clientId ?? null }, label: o?.name ?? "a deal" };
    }
    case "contact": {
      const c = d.contacts.find((x) => x.id === id);
      return { links: { clientId: c?.clientId ?? null }, label: c?.name ?? "a contact" };
    }
    case "invoice": {
      const i = d.invoices.find((x) => x.id === id);
      return { links: { invoiceId: id, clientId: i?.clientId ?? null }, label: i?.number ?? "an invoice" };
    }
  }
}

export function createActions(update: Updater, getData: () => CRMData, getUserId: () => ID): CRMActions {
  const make = (input: ActivityInput, actorId?: ID): Activity => ({
    id: uid("a"),
    kind: input.kind,
    summary: input.summary,
    at: nowISO(),
    actorId: actorId ?? getUserId(),
    clientId: input.clientId ?? null,
    campaignId: input.campaignId ?? null,
    leadId: input.leadId ?? null,
    opportunityId: input.opportunityId ?? null,
    invoiceId: input.invoiceId ?? null,
  });
  const withActivity = (d: CRMData, a: Activity | null): CRMData =>
    a ? { ...d, activities: [a, ...d.activities].slice(0, 400) } : d;

  const saveInvoice = (invoice: Invoice, options?: ActionOptions) => {
    const data = getData();
    const prev = data.invoices.find((x) => x.id === invoice.id);
    const today = todayISO();
    const next: Invoice = {
      ...invoice,
      number: invoice.number || nextInvoiceNumber(data.invoices),
      paidDate: invoice.status === "Paid" ? invoice.paidDate ?? today : null,
    };
    let act: Activity | null = null;
    if (!prev) {
      act = make({ kind: "invoice", summary: `Created invoice ${next.number}`, clientId: next.clientId, invoiceId: next.id }, options?.actorId);
    } else if (prev.status !== next.status) {
      const verb = next.status === "Paid" ? "Recorded payment for" : next.status === "Sent" ? "Sent" : "Moved to draft:";
      act = make({ kind: "invoice", summary: `${verb} invoice ${next.number}`, clientId: next.clientId, invoiceId: next.id }, options?.actorId);
    }
    update((d) => withActivity({ ...d, invoices: upsert(d.invoices, next) }, act));
  };

  const saveOpportunity = (opportunity: Opportunity, options?: ActionOptions) => {
    const prev = getData().opportunities.find((x) => x.id === opportunity.id);
    const today = todayISO();
    const closed = opportunity.stage === "Won" || opportunity.stage === "Lost";
    const next: Opportunity = {
      ...opportunity,
      closedAt: closed ? opportunity.closedAt ?? today : null,
      lostReason: opportunity.stage === "Lost" ? opportunity.lostReason : "",
    };
    let act: Activity | null = null;
    if (!prev) {
      act = make({ kind: "stage", summary: `Created deal "${next.name}"`, clientId: next.clientId, opportunityId: next.id }, options?.actorId);
    } else if (prev.stage !== next.stage) {
      const verb = next.stage === "Won" ? "Won" : next.stage === "Lost" ? "Lost" : `Moved to ${next.stage}:`;
      act = make({ kind: "stage", summary: `${verb} "${next.name}"`, clientId: next.clientId, opportunityId: next.id }, options?.actorId);
    }
    update((d) => withActivity({ ...d, opportunities: upsert(d.opportunities, next) }, act));
  };

  return {
    saveClient: (client) => {
      const prev = getData().clients.find((x) => x.id === client.id);
      let act: Activity | null = null;
      if (!prev) act = make({ kind: "client", summary: `Added ${client.name} as ${client.status === "Prospect" ? "a prospect" : "a client"}`, clientId: client.id });
      else if (prev.status !== client.status) act = make({ kind: "client", summary: `${client.name} is now ${client.status.toLowerCase()}`, clientId: client.id });
      update((d) => withActivity({ ...d, clients: upsert(d.clients, client) }, act));
    },

    saveContact: (contact) => {
      const prev = getData().contacts.find((x) => x.id === contact.id);
      const act = prev ? null : make({ kind: "client", summary: `Added contact ${contact.name}`, clientId: contact.clientId });
      update((d) => withActivity({ ...d, contacts: upsert(d.contacts, contact) }, act));
    },
    deleteContact: (id) =>
      update((d) => ({
        ...d,
        contacts: without(d.contacts, id),
        notes: d.notes.filter((n) => !(n.parentType === "contact" && n.parentId === id)),
        opportunities: d.opportunities.map((o) => (o.contactId === id ? { ...o, contactId: null } : o)),
      })),

    saveCampaign: (campaign) => {
      const prev = getData().campaigns.find((x) => x.id === campaign.id);
      let act: Activity | null = null;
      if (!prev) act = make({ kind: "campaign", summary: `Created campaign "${campaign.name}"`, campaignId: campaign.id, clientId: campaign.clientId });
      else if (prev.status !== campaign.status) act = make({ kind: "campaign", summary: `Campaign "${campaign.name}" is now ${campaign.status.toLowerCase()}`, campaignId: campaign.id, clientId: campaign.clientId });
      update((d) => withActivity({ ...d, campaigns: upsert(d.campaigns, campaign) }, act));
    },
    deleteCampaign: (id) =>
      update((d) => ({
        ...d,
        campaigns: without(d.campaigns, id),
        leads: d.leads.map((x) => (x.campaignId === id ? { ...x, campaignId: null } : x)),
        opportunities: d.opportunities.map((x) => (x.campaignId === id ? { ...x, campaignId: null } : x)),
        expenses: d.expenses.map((x) => (x.campaignId === id ? { ...x, campaignId: null } : x)),
        tasks: d.tasks.map((x) => (x.campaignId === id ? { ...x, campaignId: null } : x)),
        activities: d.activities.map((x) => (x.campaignId === id ? { ...x, campaignId: null } : x)),
        notes: d.notes.filter((n) => !(n.parentType === "campaign" && n.parentId === id)),
      })),

    saveLead: (lead, initialNote, options) => {
      const prev = getData().leads.find((x) => x.id === lead.id);
      let act: Activity | null = null;
      if (!prev) act = make({ kind: "lead", summary: `New lead: ${lead.name}${lead.company ? ` (${lead.company})` : ""}`, leadId: lead.id, clientId: lead.clientId }, options?.actorId);
      else if (prev.status !== lead.status) act = make({ kind: "lead", summary: `${lead.name} is now ${lead.status.toLowerCase()}`, leadId: lead.id, clientId: lead.clientId }, options?.actorId);
      const note: Note | null =
        !prev && initialNote && initialNote.trim()
          ? { id: uid("n"), parentType: "lead", parentId: lead.id, body: initialNote.trim(), authorId: options?.actorId ?? getUserId(), createdAt: nowISO() }
          : null;
      update((d) => {
        const next = withActivity({ ...d, leads: upsert(d.leads, lead) }, act);
        return note ? { ...next, notes: [note, ...next.notes] } : next;
      });
    },
    deleteLead: (id) =>
      update((d) => ({
        ...d,
        leads: without(d.leads, id),
        opportunities: d.opportunities.map((x) => (x.leadId === id ? { ...x, leadId: null } : x)),
        tasks: d.tasks.map((x) => (x.leadId === id ? { ...x, leadId: null } : x)),
        activities: d.activities.map((x) => (x.leadId === id ? { ...x, leadId: null } : x)),
        notes: d.notes.filter((n) => !(n.parentType === "lead" && n.parentId === id)),
      })),

    saveOpportunity,
    moveOpportunity: (id, stage, options) => {
      const opp = getData().opportunities.find((x) => x.id === id);
      if (opp && opp.stage !== stage) saveOpportunity({ ...opp, stage }, options);
    },
    deleteOpportunity: (id) =>
      update((d) => ({
        ...d,
        opportunities: without(d.opportunities, id),
        invoices: d.invoices.map((x) => (x.opportunityId === id ? { ...x, opportunityId: null } : x)),
        tasks: d.tasks.map((x) => (x.opportunityId === id ? { ...x, opportunityId: null } : x)),
        activities: d.activities.map((x) => (x.opportunityId === id ? { ...x, opportunityId: null } : x)),
        notes: d.notes.filter((n) => !(n.parentType === "opportunity" && n.parentId === id)),
      })),

    saveProject: (project) => update((d) => ({ ...d, projects: upsert(d.projects, project) })),
    deleteProject: (id) =>
      update((d) => ({
        ...d,
        projects: without(d.projects, id),
        invoices: d.invoices.map((x) => (x.projectId === id ? { ...x, projectId: null } : x)),
        expenses: d.expenses.map((x) => (x.projectId === id ? { ...x, projectId: null } : x)),
      })),

    saveInvoice,
    markInvoiceSent: (id) => {
      const inv = getData().invoices.find((x) => x.id === id);
      if (inv && inv.status === "Draft") saveInvoice({ ...inv, status: "Sent" });
    },
    markInvoicePaid: (id, options) => {
      const inv = getData().invoices.find((x) => x.id === id);
      if (inv && inv.status !== "Paid") saveInvoice({ ...inv, status: "Paid", paidDate: todayISO() }, options);
    },
    deleteInvoice: (id) =>
      update((d) => ({
        ...d,
        invoices: without(d.invoices, id),
        tasks: d.tasks.map((x) => (x.invoiceId === id ? { ...x, invoiceId: null } : x)),
        activities: d.activities.map((x) => (x.invoiceId === id ? { ...x, invoiceId: null } : x)),
        notes: d.notes.filter((n) => !(n.parentType === "invoice" && n.parentId === id)),
      })),

    saveExpense: (expense) => {
      const prev = getData().expenses.find((x) => x.id === expense.id);
      const campaign = getData().campaigns.find((c) => c.id === expense.campaignId);
      const act = prev
        ? null
        : make({ kind: "expense", summary: `Logged expense: ${expense.description}`, campaignId: expense.campaignId, clientId: campaign?.clientId ?? null });
      update((d) => withActivity({ ...d, expenses: upsert(d.expenses, expense) }, act));
    },
    deleteExpense: (id) => update((d) => ({ ...d, expenses: without(d.expenses, id) })),

    saveTask: (task) => {
      const prev = getData().tasks.find((x) => x.id === task.id);
      const next: Task = { ...task, doneAt: task.done ? task.doneAt ?? todayISO() : null };
      const act = prev ? null : make({ kind: "task", summary: `Created task "${task.title}"`, clientId: task.clientId, campaignId: task.campaignId, opportunityId: task.opportunityId });
      update((d) => withActivity({ ...d, tasks: upsert(d.tasks, next) }, act));
    },
    toggleTask: (id, options) => {
      const task = getData().tasks.find((x) => x.id === id);
      if (!task) return;
      const done = !task.done;
      const act = done
        ? make({ kind: "task", summary: `Completed "${task.title}"`, clientId: task.clientId, campaignId: task.campaignId, opportunityId: task.opportunityId }, options?.actorId)
        : null;
      update((d) =>
        withActivity(
          { ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, done, doneAt: done ? todayISO() : null } : x)) },
          act,
        ),
      );
    },
    deleteTask: (id) => update((d) => ({ ...d, tasks: without(d.tasks, id) })),

    addNote: (parentType, parentId, body, options) => {
      const text = body.trim();
      if (!text) return;
      const { links, label } = linksForParent(getData(), parentType, parentId);
      const note: Note = { id: uid("n"), parentType, parentId, body: text, authorId: options?.actorId ?? getUserId(), createdAt: nowISO() };
      const act = make({ kind: "note", summary: `Added a note on ${label}`, ...links }, options?.actorId);
      update((d) => withActivity({ ...d, notes: [note, ...d.notes] }, act));
    },
    deleteNote: (id) => update((d) => ({ ...d, notes: without(d.notes, id) })),

    logActivity: (input) => update((d) => withActivity(d, make(input))),
  };
}
