"use client";

import { useEffect, useMemo, useState } from "react";
import { TaskForm } from "@/components/features/forms";
import { TaskList } from "@/components/features/shared";
import { FilterSelect, SearchInput } from "@/components/ui/fields";
import { Hydrated } from "@/components/ui/Hydrated";
import { Icon } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { PRIORITIES } from "@/lib/constants";
import { groupTasks } from "@/lib/metrics";
import { useCRM } from "@/lib/store";
import type { Priority, Task } from "@/lib/types";

function Tasks() {
  const { data, today, actions, currentUserId, canEditRecord } = useCRM();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"open" | "done" | "all">("open");
  const [priority, setPriority] = useState<"all" | Priority>("all");
  const [owner, setOwner] = useState<string>("all");
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  useEffect(() => {
    const openCreate = () => setEditing("new");
    window.addEventListener("northlight:create-task", openCreate);
    return () => window.removeEventListener("northlight:create-task", openCreate);
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.tasks.filter((t) => {
      if (status === "open" && t.done) return false;
      if (status === "done" && !t.done) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (owner === "mine" ? t.ownerId !== currentUserId : owner !== "all" && t.ownerId !== owner) return false;
      return !term || t.title.toLowerCase().includes(term);
    });
  }, [data.tasks, q, status, priority, owner, currentUserId]);

  const groups = useMemo(() => groupTasks(filtered, today), [filtered, today]);
  const filtersActive = q !== "" || status !== "open" || priority !== "all" || owner !== "all";
  const clearFilters = () => {
    setQ("");
    setStatus("open");
    setPriority("all");
    setOwner("all");
  };

  const sections: Array<{ key: keyof typeof groups; title: string; tone: string }> = [
    { key: "overdue", title: "Overdue", tone: "text-red-700" },
    { key: "today", title: "Due today", tone: "text-ink" },
    { key: "upcoming", title: "Upcoming", tone: "text-ink" },
    { key: "done", title: "Completed", tone: "text-ink-500" },
  ];
  const shown = sections.filter((s) => groups[s.key].length > 0);

  return (
    <>
      <PageHeader
        title="Tasks"
        description="Follow-ups across marketing, sales and finance. Tick a task to complete it."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon name="plus" className="h-4 w-4" />
            New task
          </Button>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput label="Search tasks" placeholder="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as "open" | "done" | "all")}>
          <option value="open">Open tasks</option>
          <option value="done">Completed</option>
          <option value="all">All tasks</option>
        </FilterSelect>
        <FilterSelect label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as "all" | Priority)}>
          <option value="all">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </FilterSelect>
        <FilterSelect label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="all">Everyone</option>
          <option value="mine">My tasks</option>
          {data.team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </FilterSelect>
      </div>

      {shown.length === 0 ? (
        <Card>
          {data.tasks.length === 0 ? (
            <EmptyState
              icon="tasks"
              title="No tasks yet"
              description="Add a task to keep follow-ups, invoice chases and campaign checks from slipping."
              action={<Button variant="primary" onClick={() => setEditing("new")}>Add your first task</Button>}
            />
          ) : (
            <EmptyState
              icon="search"
              title="No tasks match these filters"
              description="Try a different search, or clear the filters."
              action={filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : undefined}
            />
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {shown.map((s) => (
            <Card key={s.key} bodyClassName="py-1 sm:py-1" title={`${s.title} (${groups[s.key].length})`}>
              <TaskList tasks={groups[s.key]} onEdit={(t) => setEditing(t)} />
            </Card>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New task" : editing && canEditRecord("tasks", editing.id) ? "Edit task" : "Task details"}>
        {editing !== null && (
          editing === "new" || canEditRecord("tasks", editing.id) ? <TaskForm
            initial={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSave={(task) => {
              actions.saveTask(task);
              setEditing(null);
            }}
            onDelete={editing === "new" ? undefined : () => setDeleting(editing)}
          /> : <div className="space-y-2 text-sm text-ink-600"><p><strong className="text-ink">{editing.title}</strong></p><p>Owner: {data.team.find((member) => member.id === editing.ownerId)?.name ?? "Employee"} · Due {editing.dueDate}</p><p>This task belongs to a direct report’s workspace and is read-only here.</p></div>
        )}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this task?"
        message={deleting ? `"${deleting.title}" will be removed.` : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) actions.deleteTask(deleting.id);
          setDeleting(null);
          setEditing(null);
        }}
      />
    </>
  );
}

export default function TasksPage() {
  return (
    <Hydrated>
      <Tasks />
    </Hydrated>
  );
}


\n