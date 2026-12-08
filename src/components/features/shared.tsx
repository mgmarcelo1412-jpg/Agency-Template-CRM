"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { PRIORITY_TONE } from "@/lib/constants";
import { formatAgo, formatDue, formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/format";
import { useCRM } from "@/lib/store";
import type { Activity, ActivityKind, ID, NoteParent, Task } from "@/lib/types";
import { Icon, type IconName } from "@/components/ui/icons";
import { Avatar, Badge, Button, Card, EmptyState, IconButton, Owner } from "@/components/ui/primitives";
import { TextAreaField } from "@/components/ui/fields";

/* -------------------------------------------------------------- Select options */

export function OwnerOptions() {
  const { data } = useCRM();
  return (
    <>
      {data.team.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </>
  );
}

export function ClientOptions({ noneLabel }: { noneLabel?: string }) {
  const { data } = useCRM();
  const sorted = useMemo(() => data.clients.filter((client) => !client.isExample).sort((a, b) => a.name.localeCompare(b.name)), [data.clients]);
  return (
    <>
      {noneLabel !== undefined && <option value="">{noneLabel}</option>}
      {sorted.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </>
  );
}

export function CampaignOptions({ noneLabel }: { noneLabel?: string }) {
  const { data } = useCRM();
  const sorted = useMemo(() => data.campaigns.filter((campaign) => !campaign.isExample).sort((a, b) => a.name.localeCompare(b.name)), [data.campaigns]);
  return (
    <>
      {noneLabel !== undefined && <option value="">{noneLabel}</option>}
      {sorted.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ Link text */

export function ClientLink({ id, className }: { id: ID | null | undefined; className?: string }) {
  const { clientById } = useCRM();
  const client = id ? clientById.get(id) : undefined;
  if (!client) return <span className="text-ink-400">None</span>;
  return (
    <Link href={`/clients/${client.id}`} className={cn("font-medium text-ink hover:text-ochre-700 hover:underline", className)}>
      {client.name}
    </Link>
  );
}

export function CampaignLink({ id, className }: { id: ID | null | undefined; className?: string }) {
  const { campaignById } = useCRM();
  const campaign = id ? campaignById.get(id) : undefined;
  if (!campaign) return <span className="text-ink-400">None</span>;
  return (
    <Link href={`/marketing/${campaign.id}`} className={cn("font-medium text-ink hover:text-mkt-700 hover:underline", className)}>
      {campaign.name}
    </Link>
  );
}

/* ----------------------------------------------------------------------- Notes */

export function NotesPanel({
  parentType,
  parentId,
  title = "Notes",
  bare = false,
}: {
  parentType: NoteParent;
  parentId: ID;
  title?: string;
  /** Render without the surrounding card (for use inside dialogs). */
  bare?: boolean;
}) {
  const { data, actions, userById, canEditRecord } = useCRM();
  const parentCollection: Record<NoteParent, keyof ReturnType<typeof useCRM>["data"]> = {
    client: "clients", campaign: "campaigns", lead: "leads", opportunity: "opportunities", contact: "contacts", invoice: "invoices",
  };
  const canEditParent = canEditRecord(parentCollection[parentType], parentId);
  const [text, setText] = useState("");
  const notes = useMemo(
    () =>
      data.notes
        .filter((n) => n.parentType === parentType && n.parentId === parentId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.notes, parentType, parentId],
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    actions.addNote(parentType, parentId, text);
    setText("");
  };

  const body = (
    <>
      {canEditParent && <form onSubmit={submit} className="space-y-2">
        <TextAreaField label="Add a note" value={text} onChange={(e) => setText(e.target.value)} placeholder="What happened, or what should the team know?" />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={!text.trim()}>
            Save note
          </Button>
        </div>
      </form>}
      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-ink-500">No notes yet.{canEditParent ? " Notes you add here also appear in the activity history." : ""}</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {notes.map((note) => {
            const author = userById.get(note.authorId);
            return (
              <li key={note.id} className="flex gap-3">
                {author ? <Avatar initials={author.initials} tone={author.tone} className="mt-0.5 h-7 w-7" /> : <span className="h-7 w-7" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-500">
                    <span className="font-medium text-ink-700">{author?.name ?? "Someone"}</span> · {formatAgo(note.createdAt)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink">{note.body}</p>
                </div>
                {canEditRecord("notes", note.id) && <IconButton label="Delete note" icon="trash" onClick={() => actions.deleteNote(note.id)} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  return bare ? <div>{body}</div> : <Card title={title}>{body}</Card>;
}

/* -------------------------------------------------------------------- Activity */

const ACTIVITY_ICON: Record<ActivityKind, IconName> = {
  note: "note",
  call: "phone",
  email: "mail",
  meeting: "users",
  task: "tasks",
  stage: "funnel",
  invoice: "receipt",
  campaign: "megaphone",
  lead: "user",
  expense: "receipt",
  client: "briefcase",
};
const ACTIVITY_TONE: Record<ActivityKind, string> = {
  note: "bg-ink-100 text-ink-600",
  call: "bg-ink-100 text-ink-600",
  email: "bg-ink-100 text-ink-600",
  meeting: "bg-ink-100 text-ink-600",
  task: "bg-ink-100 text-ink-600",
  stage: "bg-sales-100 text-sales-700",
  invoice: "bg-fin-100 text-fin-700",
  campaign: "bg-mkt-100 text-mkt-700",
  lead: "bg-sales-100 text-sales-700",
  expense: "bg-fin-100 text-fin-700",
  client: "bg-ochre-100 text-ochre-700",
};

export function ActivityList({
  activities,
  limit,
  showClient = true,
  emptyText = "No activity yet.",
}: {
  activities: Activity[];
  limit?: number;
  showClient?: boolean;
  emptyText?: string;
}) {
  const { userById, clientById } = useCRM();
  const items = limit ? activities.slice(0, limit) : activities;
  if (items.length === 0) return <EmptyState compact icon="clock" title={emptyText} />;
  return (
    <ol className="space-y-4">
      {items.map((a) => {
        const actor = userById.get(a.actorId);
        const client = a.clientId ? clientById.get(a.clientId) : undefined;
        return (
          <li key={a.id} className="flex gap-3">
            <span className={cn("mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full", ACTIVITY_TONE[a.kind])}>
              <Icon name={ACTIVITY_ICON[a.kind]} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="break-words text-sm text-ink">{a.summary}</p>
              <p className="mt-0.5 text-xs text-ink-500">
                {actor?.name ?? "Someone"} · {formatAgo(a.at)}
                {showClient && client && (
                  <>
                    {" "}
                    ·{" "}
                    <Link href={`/clients/${client.id}`} className="hover:text-ink hover:underline">
                      {client.name}
                    </Link>
                  </>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ----------------------------------------------------------------------- Tasks */

export function TaskRow({ task, onEdit, showClient = true }: { task: Task; onEdit?: (task: Task) => void; showClient?: boolean }) {
  const { actions, today, clientById, campaignById, opportunityById, canEditRecord } = useCRM();
  const editable = canEditRecord("tasks", task.id);
  const overdue = !task.done && task.dueDate < today;
  const client = task.clientId ? clientById.get(task.clientId) : undefined;
  const campaign = task.campaignId ? campaignById.get(task.campaignId) : undefined;
  const opp = task.opportunityId ? opportunityById.get(task.opportunityId) : undefined;
  const checkId = `task-${task.id}`;

  return (
    <li className="flex items-start gap-3 py-3">
      <input
        id={checkId}
        type="checkbox"
        checked={task.done}
        disabled={!editable}
        onChange={() => actions.toggleTask(task.id)}
        className="mt-1 h-4 w-4 shrink-0 rounded border-ink-300 accent-fin-600"
      />
      <div className="min-w-0 flex-1">
        <label htmlFor={checkId} className={cn("block cursor-pointer break-words text-sm font-medium", task.done ? "text-ink-400 line-through" : "text-ink")}>
          {task.title}
        </label>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
          <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-red-700")}>
            <Icon name="calendar" className="h-3.5 w-3.5" />
            {task.done ? `Done ${formatShortDate(task.doneAt)}` : `${formatDue(task.dueDate, today)} · ${formatShortDate(task.dueDate)}`}
          </span>
          {showClient && client && (
            <Link href={`/clients/${client.id}`} className="hover:text-ink hover:underline">
              {client.name}
            </Link>
          )}
          {campaign && (
            <Link href={`/marketing/${campaign.id}`} className="hover:text-ink hover:underline">
              {campaign.name}
            </Link>
          )}
          {opp && <span>{opp.name}</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
        <span className="hidden text-xs text-ink-600 sm:inline">
          <Owner id={task.ownerId} />
        </span>
        {onEdit && editable && <IconButton label={`Edit task: ${task.title}`} icon="edit" onClick={() => onEdit(task)} />}
      </div>
    </li>
  );
}

export function TaskList({
  tasks,
  onEdit,
  showClient = true,
  emptyTitle = "No tasks",
  emptyText,
}: {
  tasks: Task[];
  onEdit?: (task: Task) => void;
  showClient?: boolean;
  emptyTitle?: string;
  emptyText?: string;
}) {
  if (tasks.length === 0) return <EmptyState compact icon="tasks" title={emptyTitle} description={emptyText} />;
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} onEdit={onEdit} showClient={showClient} />
      ))}
    </ul>
  );
}
