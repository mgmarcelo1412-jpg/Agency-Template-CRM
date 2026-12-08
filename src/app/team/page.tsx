"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useCRM } from "@/lib/store";

interface EmployeeAccount {
  id: string;
  username: string;
  display_name: string;
  role: "admin" | "employee";
  active: boolean;
  team_member_id: string;
  created_at: string;
}

export default function TeamPage() {
  const { data } = useCRM();
  const [users, setUsers] = useState<EmployeeAccount[]>([]);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [teamMemberId, setTeamMemberId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refreshUsers = useCallback(async () => {
    const response = await fetch("/api/admin/users", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load employee accounts.");
    setUsers(result.users);
  }, []);

  useEffect(() => {
    refreshUsers().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load employee accounts."));
    if (data.team[0]) setTeamMemberId(data.team[0].id);
  }, [refreshUsers, data.team]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, password, teamMemberId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create the employee account.");
      setMessage("Account created for @" + result.username + ".");
      setUsername("");
      setDisplayName("");
      setPassword("");
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the employee account.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleUser(user: EmployeeAccount) {
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, active: !user.active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update the account.");
      setMessage("@" + user.username + (user.active ? " disabled." : " enabled."));
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the account.");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-ink-400">Workspace access</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Team accounts</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-500">Create a username and password for each employee. No employee email address is needed.</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-ink">Add employee</h2>
          <form onSubmit={createUser} className="mt-4 space-y-4">
            <label className="block text-sm font-medium text-ink-700">Employee name<input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <label className="block text-sm font-medium text-ink-700">Username<input required minLength={2} maxLength={31} pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <label className="block text-sm font-medium text-ink-700">Initial password (12 characters minimum)<input required minLength={12} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <label className="block text-sm font-medium text-ink-700">CRM team profile<select required value={teamMemberId} onChange={(event) => setTeamMemberId(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm">{data.team.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}</select></label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="text-sm text-fin-700">{message}</p>}
            <button disabled={busy || !data.team.length} className="rounded-md bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? "Creating…" : "Create employee account"}</button>
          </form>
        </section>

        <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">Employee logins</h2><span className="text-xs text-ink-400">{users.length} accounts</span></div>
          <div className="mt-4 divide-y divide-line">
            {users.map((user) => (
              <div key={user.id} className="flex items-center gap-3 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-50 text-xs font-semibold text-violet-700">{user.display_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-ink">{user.display_name}</p><p className="truncate text-xs text-ink-500">@{user.username} · {user.role === "admin" ? "Admin" : "Employee"}</p></div>
                <span className={user.active ? "text-xs font-medium text-fin-700" : "text-xs font-medium text-ink-400"}>{user.active ? "Active" : "Disabled"}</span>
                {user.role !== "admin" && <button type="button" onClick={() => toggleUser(user)} className="rounded border border-line px-2.5 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-50">{user.active ? "Disable" : "Enable"}</button>}
              </div>
            ))}
            {!users.length && <p className="py-8 text-center text-sm text-ink-400">No accounts loaded yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
