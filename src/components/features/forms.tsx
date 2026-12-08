"use client";

import { type FormEvent, type ReactNode } from "react";
import { uid } from "@/lib/actions";
import {
  CAMPAIGN_STATUSES,
  CHANNELS,
  CLIENT_STATUSES,
  EXPENSE_CATEGORIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITIES,
  PROJECT_STATUSES,
} from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { useCRM } from "@/lib/store";
import type {
  Campaign,
  CampaignStatus,
  Channel,
  Client,
  ClientStatus,
  Contact,
  ContactStatus,
  ExpenseCategory,
  Expense,
  ID,
  Invoice,
  InvoiceStatus,
  Lead,
  LeadSource,
  LeadStatus,
  Opportunity,
  Priority,
  Project,
  ProjectStatus,
  Stage,
  Task,
} from "@/lib/types";
import { Button } from "@/components/ui/primitives";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { FormActions } from "@/components/ui/Modal";
import { CampaignOptions, ClientOptions, OwnerOptions } from "./shared";
import { isEmail, toNumber, useForm } from "./useForm";

const GRID = "grid gap-4 sm:grid-cols-2";

function DeleteButton({ onDelete }: { onDelete?: () => void }): ReactNode {
  if (!onDelete) return null;
  return (
    <Button variant="danger" onClick={onDelete}>
      Delete
    </Button>
  );
}

const MIN_DATE_MESSAGE = "Pick a date.";

/* ------------------------------------------------------------------ Campaign */

export function CampaignForm({
  initial,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Campaign;
  onSave: (campaign: Campaign) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId, workspaceTemplates } = useCRM();
  const { values, errors, setErrors, bind, set } = useForm({
    name: initial?.name ?? "",
    clientId: initial?.clientId ?? "",
    channel: initial?.channel ?? "Paid Search",
    status: initial?.status ?? "Planned",
    ownerId: initial?.ownerId ?? currentUserId,
    budget: initial ? String(initial.budget) : "",
    spend: String(initial?.spend ?? 0),
    startDate: initial?.startDate ?? today,
    endDate: initial?.endDate ?? addDays(today, 30),
    impressions: String(initial?.impressions ?? 0),
    clicks: String(initial?.clicks ?? 0),
    objective: initial?.objective ?? "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const budget = toNumber(values.budget);
    const spend = toNumber(values.spend);
    const impressions = toNumber(values.impressions);
    const clicks = toNumber(values.clicks);
    if (!values.name.trim()) e.name = "Give the campaign a name.";
    if (budget === null || budget < 0) e.budget = "Enter a budget of 0 or more.";
    if (spend === null || spend < 0) e.spend = "Enter spend of 0 or more.";
    if (impressions === null || impressions < 0) e.impressions = "Enter 0 or more.";
    if (clicks === null || clicks < 0) e.clicks = "Enter 0 or more.";
    else if (impressions !== null && clicks > impressions && impressions > 0) e.clicks = "Clicks can't exceed impressions.";
    if (!values.startDate) e.startDate = MIN_DATE_MESSAGE;
    if (!values.endDate) e.endDate = MIN_DATE_MESSAGE;
    else if (values.startDate && values.endDate < values.startDate) e.endDate = "The end date can't be before the start date.";
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("cmp"),
      name: values.name.trim(),
      clientId: values.clientId || null,
      channel: values.channel as Channel,
      status: values.status as CampaignStatus,
      ownerId: values.ownerId,
      budget: budget ?? 0,
      spend: spend ?? 0,
      startDate: values.startDate,
      endDate: values.endDate,
      impressions: impressions ?? 0,
      clicks: clicks ?? 0,
      objective: values.objective.trim(),
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Campaign name" required className="sm:col-span-2" error={errors.name} {...bind("name")} />
        <SelectField label="Client" hint="Leave as internal for the agency's own marketing." {...bind("clientId")}>
          <ClientOptions noneLabel="Internal (Northlight)" />
        </SelectField>
        <SelectField label="Channel" {...bind("channel")}>
          {CHANNELS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
        <SelectField label="Status" {...bind("status")}>
          {CAMPAIGN_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <SelectField label="Owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <TextField label="Budget (AED)" type="number" min="0" step="1" inputMode="numeric" required error={errors.budget} {...bind("budget")} />
        <TextField label="Spend so far (AED)" type="number" min="0" step="1" inputMode="numeric" error={errors.spend} {...bind("spend")} />
        <TextField label="Start date" type="date" required error={errors.startDate} {...bind("startDate")} />
        <TextField label="End date" type="date" required error={errors.endDate} {...bind("endDate")} />
        <TextField label="Impressions" type="number" min="0" step="1" inputMode="numeric" error={errors.impressions} {...bind("impressions")} />
        <TextField label="Clicks" type="number" min="0" step="1" inputMode="numeric" error={errors.clicks} {...bind("clicks")} />
        {workspaceTemplates.length > 0 && <SelectField label="Apply a team objective template" value="" onChange={(event) => { if (event.target.value) set("objective", workspaceTemplates[Number(event.target.value)] ?? ""); }}><option value="">Choose a template…</option>{workspaceTemplates.map((template, index) => <option key={`${index}-${template.slice(0, 12)}`} value={index}>{template.slice(0, 64) || `Template ${index + 1}`}</option>)}</SelectField>}
        <TextAreaField label="Objective" className="sm:col-span-2" {...bind("objective")} />
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Create campaign"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ---------------------------------------------------------------------- Lead */

export function LeadForm({
  initial,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Lead;
  onSave: (lead: Lead, initialNote?: string) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId, campaignById } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    name: initial?.name ?? "",
    company: initial?.company ?? "",
    role: initial?.role ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    source: initial?.source ?? "Website",
    status: initial?.status ?? "New",
    ownerId: initial?.ownerId ?? currentUserId,
    campaignId: initial?.campaignId ?? "",
    estimatedValue: initial ? String(initial.estimatedValue) : "",
    createdAt: initial?.createdAt ?? today,
    note: "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const value = values.estimatedValue.trim() === "" ? 0 : toNumber(values.estimatedValue);
    if (!values.name.trim()) e.name = "Enter the lead's name.";
    if (values.email.trim() && !isEmail(values.email.trim())) e.email = "That doesn't look like an email address.";
    if (value === null || value < 0) e.estimatedValue = "Enter a value of 0 or more.";
    if (!values.createdAt) e.createdAt = MIN_DATE_MESSAGE;
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    const campaign = values.campaignId ? campaignById.get(values.campaignId) : undefined;
    onSave(
      {
        id: initial?.id ?? uid("l"),
        name: values.name.trim(),
        company: values.company.trim(),
        role: values.role.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        source: values.source as LeadSource,
        status: values.status as LeadStatus,
        ownerId: values.ownerId,
        campaignId: values.campaignId || null,
        clientId: campaign?.clientId ?? null,
        createdAt: values.createdAt,
        estimatedValue: value ?? 0,
      },
      initial ? undefined : values.note,
    );
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Name" required error={errors.name} {...bind("name")} />
        <TextField label="Company" {...bind("company")} />
        <TextField label="Job title" {...bind("role")} />
        <TextField label="Email" type="email" error={errors.email} {...bind("email")} />
        <TextField label="Phone" type="tel" {...bind("phone")} />
        <SelectField label="Source" {...bind("source")}>
          {LEAD_SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <SelectField label="Status" {...bind("status")}>
          {LEAD_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <SelectField label="Owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <SelectField label="Campaign" hint="The lead is linked to that campaign's client automatically." {...bind("campaignId")}>
          <CampaignOptions noneLabel="No campaign" />
        </SelectField>
        <TextField label="Estimated value (AED)" type="number" min="0" step="1" inputMode="numeric" error={errors.estimatedValue} {...bind("estimatedValue")} />
        <TextField label="Date added" type="date" error={errors.createdAt} {...bind("createdAt")} />
        {!initial && <TextAreaField label="First note" className="sm:col-span-2" placeholder="Optional. How did they get in touch?" {...bind("note")} />}
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add lead"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* --------------------------------------------------------------- Opportunity */

export interface OpportunityDefaults {
  name?: string;
  clientId?: ID;
  contactId?: ID | null;
  campaignId?: ID | null;
  leadId?: ID | null;
  value?: number;
  newClientName?: string;
}

const NEW_CLIENT = "__new";

export function OpportunityForm({
  initial,
  defaults,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Opportunity;
  defaults?: OpportunityDefaults;
  onSave: (opportunity: Opportunity, newClient?: Client) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId, data, pipelineStages } = useCRM();
  const startClient = initial?.clientId ?? defaults?.clientId ?? (defaults?.newClientName ? NEW_CLIENT : "");
  const { values, errors, setErrors, bind } = useForm({
    name: initial?.name ?? defaults?.name ?? "",
    clientId: startClient,
    newClientName: defaults?.newClientName ?? "",
    contactId: initial?.contactId ?? defaults?.contactId ?? "",
    campaignId: initial?.campaignId ?? defaults?.campaignId ?? "",
    stage: initial?.stage ?? "New",
    value: initial ? String(initial.value) : defaults?.value ? String(defaults.value) : "",
    expectedClose: initial?.expectedClose ?? addDays(today, 30),
    ownerId: initial?.ownerId ?? currentUserId,
    lostReason: initial?.lostReason ?? "",
  });

  const contacts = data.contacts.filter((c) => c.clientId === values.clientId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const value = toNumber(values.value);
    if (!values.name.trim()) e.name = "Name the deal.";
    if (!values.clientId) e.clientId = "Choose a client.";
    if (values.clientId === NEW_CLIENT && !values.newClientName.trim()) e.newClientName = "Enter the new client's name.";
    if (value === null || value <= 0) e.value = "Enter a value above 0.";
    if (!values.expectedClose) e.expectedClose = MIN_DATE_MESSAGE;
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    let clientId = values.clientId;
    let newClient: Client | undefined;
    if (clientId === NEW_CLIENT) {
      newClient = {
        id: uid("c"),
        name: values.newClientName.trim(),
        industry: "",
        website: "",
        city: "",
        status: "Prospect",
        ownerId: values.ownerId,
        since: today,
        retainer: 0,
        description: "",
      };
      clientId = newClient.id;
    }
    const contactOk = values.contactId && contacts.some((c) => c.id === values.contactId);
    onSave(
      {
        id: initial?.id ?? uid("opp"),
        name: values.name.trim(),
        clientId,
        contactId: contactOk ? values.contactId : null,
        campaignId: values.campaignId || null,
        leadId: initial?.leadId ?? defaults?.leadId ?? null,
        value: value ?? 0,
        stage: values.stage as Stage,
        expectedClose: values.expectedClose,
        ownerId: values.ownerId,
        createdAt: initial?.createdAt ?? today,
        closedAt: initial?.closedAt ?? null,
        lostReason: values.lostReason.trim(),
      },
      newClient,
    );
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Deal name" required className="sm:col-span-2" error={errors.name} {...bind("name")} />
        <SelectField label="Client" required error={errors.clientId} {...bind("clientId")}>
          <option value="">Choose a client…</option>
          {!initial && <option value={NEW_CLIENT}>+ New client (prospect)</option>}
          <ClientOptions />
        </SelectField>
        {values.clientId === NEW_CLIENT ? (
          <TextField label="New client name" required error={errors.newClientName} {...bind("newClientName")} />
        ) : (
          <SelectField label="Contact" {...bind("contactId")}>
            <option value="">No contact</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField label="Stage" {...bind("stage")}>
          {pipelineStages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <TextField label="Value (AED)" type="number" min="0" step="1" inputMode="numeric" required error={errors.value} {...bind("value")} />
        <TextField label="Expected close date" type="date" required error={errors.expectedClose} {...bind("expectedClose")} />
        <SelectField label="Owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <SelectField label="Came from campaign" className="sm:col-span-2" {...bind("campaignId")}>
          <CampaignOptions noneLabel="No campaign" />
        </SelectField>
        {values.stage === "Lost" && <TextAreaField label="Why was it lost?" className="sm:col-span-2" {...bind("lostReason")} />}
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Create deal"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ------------------------------------------------------------------- Invoice */

export function InvoiceForm({
  initial,
  onSave,
  onCancel,
  onDelete,
  defaultClientId,
}: {
  initial?: Invoice;
  onSave: (invoice: Invoice) => void;
  onCancel: () => void;
  onDelete?: () => void;
  defaultClientId?: ID;
}) {
  const { today, data } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    clientId: initial?.clientId ?? defaultClientId ?? "",
    projectId: initial?.projectId ?? "",
    description: initial?.description ?? "",
    amount: initial ? String(initial.amount) : "",
    issueDate: initial?.issueDate ?? today,
    dueDate: initial?.dueDate ?? addDays(today, 14),
    status: initial?.status ?? "Draft",
    paidDate: initial?.paidDate ?? today,
  });
  const projects = data.projects.filter((p) => p.clientId === values.clientId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const amount = toNumber(values.amount);
    if (!values.clientId) e.clientId = "Choose a client.";
    if (!values.description.trim()) e.description = "Describe what the invoice is for.";
    if (amount === null || amount <= 0) e.amount = "Enter an amount above 0.";
    if (!values.issueDate) e.issueDate = MIN_DATE_MESSAGE;
    if (!values.dueDate) e.dueDate = MIN_DATE_MESSAGE;
    else if (values.issueDate && values.dueDate < values.issueDate) e.dueDate = "The due date can't be before the issue date.";
    if (values.status === "Paid" && !values.paidDate) e.paidDate = MIN_DATE_MESSAGE;
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    const projectOk = values.projectId && projects.some((p) => p.id === values.projectId);
    onSave({
      id: initial?.id ?? uid("inv"),
      number: initial?.number ?? "",
      clientId: values.clientId,
      opportunityId: initial?.opportunityId ?? null,
      projectId: projectOk ? values.projectId : null,
      description: values.description.trim(),
      amount: amount ?? 0,
      issueDate: values.issueDate,
      dueDate: values.dueDate,
      paidDate: values.status === "Paid" ? values.paidDate : null,
      status: values.status as InvoiceStatus,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="mb-4 rounded-md bg-ink-50 px-3 py-2 text-xs text-ink-600">
        Invoice records are tracked here. Nothing is sent, charged or filed, and no payment details are collected.
      </p>
      <div className={GRID}>
        <SelectField label="Client" required error={errors.clientId} {...bind("clientId")}>
          <option value="">Choose a client…</option>
          <ClientOptions />
        </SelectField>
        <SelectField label="Project" hint="Optional" {...bind("projectId")}>
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <TextField label="Description" required className="sm:col-span-2" error={errors.description} {...bind("description")} />
        <TextField label="Amount (AED)" type="number" min="0" step="1" inputMode="numeric" required error={errors.amount} {...bind("amount")} />
        <SelectField label="Status" {...bind("status")}>
          {(["Draft", "Sent", "Paid"] as InvoiceStatus[]).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <TextField label="Issue date" type="date" required error={errors.issueDate} {...bind("issueDate")} />
        <TextField label="Due date" type="date" required error={errors.dueDate} {...bind("dueDate")} />
        {values.status === "Paid" && <TextField label="Paid on" type="date" error={errors.paidDate} {...bind("paidDate")} />}
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Create invoice"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ------------------------------------------------------------------- Expense */

export function ExpenseForm({
  initial,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Expense;
  onSave: (expense: Expense) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, data } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    description: initial?.description ?? "",
    category: initial?.category ?? "Media spend",
    amount: initial ? String(initial.amount) : "",
    date: initial?.date ?? today,
    vendor: initial?.vendor ?? "",
    campaignId: initial?.campaignId ?? "",
    projectId: initial?.projectId ?? "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const amount = toNumber(values.amount);
    if (!values.description.trim()) e.description = "Describe the expense.";
    if (amount === null || amount <= 0) e.amount = "Enter an amount above 0.";
    if (!values.date) e.date = MIN_DATE_MESSAGE;
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("exp"),
      description: values.description.trim(),
      category: values.category as ExpenseCategory,
      amount: amount ?? 0,
      date: values.date,
      vendor: values.vendor.trim(),
      campaignId: values.campaignId || null,
      projectId: values.projectId || null,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Description" required className="sm:col-span-2" error={errors.description} {...bind("description")} />
        <SelectField label="Category" {...bind("category")}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
        <TextField label="Amount (AED)" type="number" min="0" step="1" inputMode="numeric" required error={errors.amount} {...bind("amount")} />
        <TextField label="Date" type="date" required error={errors.date} {...bind("date")} />
        <TextField label="Vendor" {...bind("vendor")} />
        <SelectField label="Campaign" hint="Link spend to the campaign it paid for." {...bind("campaignId")}>
          <CampaignOptions noneLabel="No campaign" />
        </SelectField>
        <SelectField label="Project" {...bind("projectId")}>
          <option value="">No project</option>
          {data.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add expense"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ---------------------------------------------------------------------- Task */

export function TaskForm({
  initial,
  defaults,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Task;
  defaults?: Partial<Pick<Task, "clientId" | "campaignId" | "opportunityId" | "invoiceId" | "leadId">>;
  onSave: (task: Task) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId, data } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    title: initial?.title ?? "",
    priority: initial?.priority ?? "Medium",
    dueDate: initial?.dueDate ?? today,
    ownerId: initial?.ownerId ?? currentUserId,
    clientId: initial?.clientId ?? defaults?.clientId ?? "",
    campaignId: initial?.campaignId ?? defaults?.campaignId ?? "",
    opportunityId: initial?.opportunityId ?? defaults?.opportunityId ?? "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    if (!values.title.trim()) e.title = "Describe the task.";
    if (!values.dueDate) e.dueDate = MIN_DATE_MESSAGE;
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("t"),
      title: values.title.trim(),
      priority: values.priority as Priority,
      dueDate: values.dueDate,
      ownerId: values.ownerId,
      done: initial?.done ?? false,
      doneAt: initial?.doneAt ?? null,
      clientId: values.clientId || null,
      campaignId: values.campaignId || null,
      opportunityId: values.opportunityId || null,
      invoiceId: initial?.invoiceId ?? defaults?.invoiceId ?? null,
      leadId: initial?.leadId ?? defaults?.leadId ?? null,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Task" required className="sm:col-span-2" error={errors.title} {...bind("title")} />
        <SelectField label="Priority" {...bind("priority")}>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </SelectField>
        <TextField label="Due date" type="date" required error={errors.dueDate} {...bind("dueDate")} />
        <SelectField label="Owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <SelectField label="Client" {...bind("clientId")}>
          <ClientOptions noneLabel="No client" />
        </SelectField>
        <SelectField label="Campaign" {...bind("campaignId")}>
          <CampaignOptions noneLabel="No campaign" />
        </SelectField>
        <SelectField label="Deal" {...bind("opportunityId")}>
          <option value="">No deal</option>
          {data.opportunities.filter((opportunity) => !opportunity.isExample).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </SelectField>
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add task"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* -------------------------------------------------------------------- Client */

export function ClientForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Client;
  onSave: (client: Client) => void;
  onCancel: () => void;
}) {
  const { today, currentUserId } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    name: initial?.name ?? "",
    industry: initial?.industry ?? "",
    website: initial?.website ?? "",
    city: initial?.city ?? "",
    status: initial?.status ?? "Prospect",
    ownerId: initial?.ownerId ?? currentUserId,
    since: initial?.since ?? today,
    retainer: String(initial?.retainer ?? 0),
    description: initial?.description ?? "",
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const retainer = toNumber(values.retainer);
    if (!values.name.trim()) e.name = "Enter the client's name.";
    if (retainer === null || retainer < 0) e.retainer = "Enter 0 or more.";
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("c"),
      name: values.name.trim(),
      industry: values.industry.trim(),
      website: values.website.trim(),
      city: values.city.trim(),
      status: values.status as ClientStatus,
      ownerId: values.ownerId,
      since: values.since || today,
      retainer: retainer ?? 0,
      description: values.description.trim(),
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Client name" required className="sm:col-span-2" error={errors.name} {...bind("name")} />
        <TextField label="Industry" {...bind("industry")} />
        <TextField label="City" {...bind("city")} />
        <TextField label="Website" placeholder="www.example.com" {...bind("website")} />
        <SelectField label="Status" {...bind("status")}>
          {CLIENT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <SelectField label="Account owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <TextField label="Monthly retainer (AED)" type="number" min="0" step="1" inputMode="numeric" hint="Use 0 for project-based clients." error={errors.retainer} {...bind("retainer")} />
        <TextAreaField label="About this client" className="sm:col-span-2" {...bind("description")} />
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add client"} />
    </form>
  );
}

/* ------------------------------------------------------------------- Contact */

export function ContactForm({
  initial,
  fixedClientId,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Contact;
  fixedClientId?: ID;
  onSave: (contact: Contact) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId } = useCRM();
  const { values, errors, setErrors, bind, set } = useForm({
    clientId: initial?.clientId ?? fixedClientId ?? "",
    name: initial?.name ?? "",
    role: initial?.role ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    source: initial?.source ?? "Referral",
    ownerId: initial?.ownerId ?? currentUserId,
    status: initial?.status ?? "Active",
    isPrimary: initial?.isPrimary ?? false,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    if (!values.clientId) e.clientId = "Choose a client.";
    if (!values.name.trim()) e.name = "Enter the contact's name.";
    if (values.email.trim() && !isEmail(values.email.trim())) e.email = "That doesn't look like an email address.";
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("ct"),
      clientId: values.clientId,
      name: values.name.trim(),
      role: values.role.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      source: values.source as LeadSource,
      ownerId: values.ownerId,
      status: values.status as ContactStatus,
      isPrimary: values.isPrimary,
      createdAt: initial?.createdAt ?? today,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <SelectField label="Client" required error={errors.clientId} disabled={Boolean(fixedClientId || initial)} {...bind("clientId")}>
          <option value="">Choose a client…</option>
          <ClientOptions />
        </SelectField>
        <TextField label="Name" required error={errors.name} {...bind("name")} />
        <TextField label="Job title" {...bind("role")} />
        <TextField label="Email" type="email" error={errors.email} {...bind("email")} />
        <TextField label="Phone" type="tel" {...bind("phone")} />
        <SelectField label="Source" {...bind("source")}>
          {LEAD_SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <SelectField label="Relationship owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <SelectField label="Status" {...bind("status")}>
          <option>Active</option>
          <option>Inactive</option>
        </SelectField>
        <div className="flex items-center gap-2 sm:col-span-2">
          <input
            id="contact-primary"
            type="checkbox"
            checked={values.isPrimary}
            onChange={(e) => set("isPrimary", e.target.checked)}
            className="h-4 w-4 rounded border-ink-300 accent-sales-600"
          />
          <label htmlFor="contact-primary" className="text-sm text-ink-700">
            Primary contact for this client
          </label>
        </div>
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add contact"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ------------------------------------------------------------------- Project */

export function ProjectForm({
  initial,
  fixedClientId,
  onSave,
  onCancel,
  onDelete,
}: {
  initial?: Project;
  fixedClientId?: ID;
  onSave: (project: Project) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { today, currentUserId } = useCRM();
  const { values, errors, setErrors, bind } = useForm({
    name: initial?.name ?? "",
    clientId: initial?.clientId ?? fixedClientId ?? "",
    status: initial?.status ?? "Planned",
    budget: initial ? String(initial.budget) : "",
    startDate: initial?.startDate ?? today,
    endDate: initial?.endDate ?? addDays(today, 60),
    ownerId: initial?.ownerId ?? currentUserId,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Partial<Record<keyof typeof values, string>> = {};
    const budget = toNumber(values.budget);
    if (!values.name.trim()) e.name = "Name the project.";
    if (budget === null || budget < 0) e.budget = "Enter a budget of 0 or more.";
    if (values.endDate < values.startDate) e.endDate = "The end date can't be before the start date.";
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave({
      id: initial?.id ?? uid("p"),
      name: values.name.trim(),
      clientId: values.clientId || null,
      status: values.status as ProjectStatus,
      budget: budget ?? 0,
      startDate: values.startDate,
      endDate: values.endDate,
      ownerId: values.ownerId,
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className={GRID}>
        <TextField label="Project name" required className="sm:col-span-2" error={errors.name} {...bind("name")} />
        <SelectField label="Client" disabled={Boolean(fixedClientId)} {...bind("clientId")}>
          <ClientOptions noneLabel="Internal (Northlight)" />
        </SelectField>
        <SelectField label="Status" {...bind("status")}>
          {PROJECT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectField>
        <TextField label="Budget (AED)" type="number" min="0" step="1" inputMode="numeric" required error={errors.budget} {...bind("budget")} />
        <SelectField label="Owner" {...bind("ownerId")}>
          <OwnerOptions />
        </SelectField>
        <TextField label="Start date" type="date" {...bind("startDate")} />
        <TextField label="End date" type="date" error={errors.endDate} {...bind("endDate")} />
      </div>
      <FormActions onCancel={onCancel} submitLabel={initial ? "Save changes" : "Add project"} extra={<DeleteButton onDelete={onDelete} />} />
    </form>
  );
}

/* ------------------------------------------------------------ Log an activity */

export function LogActivityForm({
  onSave,
  onCancel,
}: {
  onSave: (kind: "call" | "email" | "meeting", summary: string) => void;
  onCancel: () => void;
}) {
  const { values, errors, setErrors, bind } = useForm({ kind: "call", summary: "" });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!values.summary.trim()) {
      setErrors({ summary: "Say what happened." });
      return;
    }
    onSave(values.kind as "call" | "email" | "meeting", values.summary.trim());
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4">
        <SelectField label="Type" {...bind("kind")}>
          <option value="call">Call</option>
          <option value="email">Email</option>
          <option value="meeting">Meeting</option>
        </SelectField>
        <TextAreaField label="What happened?" required error={errors.summary} {...bind("summary")} />
      </div>
      <FormActions onCancel={onCancel} submitLabel="Log activity" />
    </form>
  );
}
