"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCRM } from "@/lib/store";
import { cn, money } from "@/lib/format";

type Command = { id: string; label: string; detail: string; href?: string; action?: "deal" | "task" };

export function CommandPalette() {
  const router = useRouter();
  const { data, clientById } = useCRM();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands = useMemo<Command[]>(() => {
    const pages: Command[] = [
      { id: "page-dashboard", label: "Dashboard", detail: "Go to Overview", href: "/" },
      { id: "page-marketing", label: "Marketing", detail: "Campaigns and leads", href: "/marketing" },
      { id: "page-sales", label: "Sales", detail: "Pipeline and deals", href: "/sales" },
      { id: "page-finance", label: "Finance", detail: "Invoices and expenses", href: "/finance" },
      { id: "page-clients", label: "Clients", detail: "Client directory", href: "/clients" },
      { id: "page-reports", label: "Reports", detail: "Workspace reports", href: "/reports" },
      { id: "page-tasks", label: "Tasks", detail: "Tasks and follow-ups", href: "/tasks" },
      { id: "page-settings", label: "Settings", detail: "Personal and workspace settings", href: "/settings" },
    ];
    const records: Command[] = [
      ...data.clients.map((client) => ({ id: `client-${client.id}`, label: client.name, detail: `${client.industry} · Client`, href: `/clients/${client.id}` })),
      ...data.opportunities.map((deal) => ({ id: `deal-${deal.id}`, label: deal.name, detail: `${clientById.get(deal.clientId)?.name ?? "Deal"} · ${money(deal.value)}`, href: "/sales" })),
    ];
    const actions: Command[] = [
      { id: "create-deal", label: "Create a deal", detail: "Open a new deal form", href: "/sales", action: "deal" },
      { id: "create-task", label: "Create a task", detail: "Open a new task form", href: "/tasks", action: "task" },
    ];
    const term = query.trim().toLowerCase();
    return [...actions, ...pages, ...records].filter((item) => !term || `${item.label} ${item.detail}`.toLowerCase().includes(term)).slice(0, 12);
  }, [data.clients, data.opportunities, clientById, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") { event.preventDefault(); setActive((current) => (current + 1) % Math.max(commands.length, 1)); }
      if (event.key === "ArrowUp") { event.preventDefault(); setActive((current) => (current - 1 + Math.max(commands.length, 1)) % Math.max(commands.length, 1)); }
      if (event.key === "Enter" && commands[active]) { event.preventDefault(); run(commands[active]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, commands, active]);

  function run(command: Command) {
    setOpen(false);
    setQuery("");
    router.push(command.href ?? "/");
    if (command.action) window.setTimeout(() => window.dispatchEvent(new CustomEvent(`northlight:create-${command.action}`)), 100);
  }

  if (!open) return null;
  return <div className="fixed inset-0 z-[100] grid place-items-start bg-ink/40 px-4 pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
    <section role="dialog" aria-modal="true" aria-label="Command palette" className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border border-line bg-white shadow-2xl dark:bg-ink-900">
      <label className="sr-only" htmlFor="command-search">Search clients, deals and pages</label>
      <input id="command-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clients, deals, pages…" className="w-full border-0 border-b border-line bg-transparent px-4 py-4 text-sm text-ink outline-none focus:ring-0" />
      <ul role="listbox" aria-label="Commands" className="max-h-[55vh] overflow-y-auto p-2">
        {commands.map((command, index) => <li key={command.id}>
          <button type="button" role="option" aria-selected={active === index} onMouseEnter={() => setActive(index)} onClick={() => run(command)} className={cn("flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left", active === index ? "bg-violet-50 text-violet-900 dark:bg-violet-950/40 dark:text-violet-100" : "text-ink hover:bg-ink-50 dark:hover:bg-ink-800")}>
            <span className="min-w-0"><strong className="block truncate text-sm font-medium">{command.label}</strong><span className="block truncate text-xs text-ink-500">{command.detail}</span></span><span aria-hidden="true" className="text-xs text-ink-400">↵</span>
          </button>
        </li>)}
        {!commands.length && <li className="p-5 text-center text-sm text-ink-500">No matching clients, deals, or pages.</li>}
      </ul>
      <div className="border-t border-line px-4 py-2 text-xs text-ink-400">↑↓ to navigate · Enter to select · Esc to close</div>
    </section>
  </div>;
}
