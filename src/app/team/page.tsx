"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/primitives";
import { roleLabel } from "@/lib/access";
import { useCRM } from "@/lib/store";
import type { AccountRole, Department } from "@/lib/types";

interface EmployeeAccount {
  id: string;
  username: string;
  display_name: string;
  role: AccountRole;
  active: boolean;
  department: Department | null;
  reports_to: string | null;
  created_at: string;
  email: string | null;
  phone: string | null;
  employee_id: string | null;
  photo_url: string | null;
  job_title: string | null;
  start_date: string | null;
  sales_monthly_target: number | null;
  sales_commission_rate: number | null;
  sales_territory: string | null;
  marketing_channels: string[];
  marketing_budget_limit: number | null;
  finance_approval_limit: number | null;
  finance_cost_centre: string | null;
  last_login_at: string | null;
}

type ProfileFields = {
  email: string; phone: string; employeeId: string; photoUrl: string; jobTitle: string; startDate: string;
  salesMonthlyTarget: string; salesCommissionRate: string; salesTerritory: string; marketingChannels: string;
  marketingBudgetLimit: string; financeApprovalLimit: string; financeCostCentre: string;
};
const emptyProfileFields: ProfileFields = {
  email: "", phone: "", employeeId: "", photoUrl: "", jobTitle: "", startDate: "",
  salesMonthlyTarget: "", salesCommissionRate: "", salesTerritory: "", marketingChannels: "",
  marketingBudgetLimit: "", financeApprovalLimit: "", financeCostCentre: "",
};
function fieldsFromUser(user: EmployeeAccount): ProfileFields {
  return {
    email: user.email ?? "", phone: user.phone ?? "", employeeId: user.employee_id ?? "", photoUrl: user.photo_url ?? "",
    jobTitle: user.job_title ?? "", startDate: user.start_date ?? "", salesMonthlyTarget: user.sales_monthly_target?.toString() ?? "",
    salesCommissionRate: user.sales_commission_rate === null ? "" : (user.sales_commission_rate * 100).toString(),
    salesTerritory: user.sales_territory ?? "", marketingChannels: (user.marketing_channels ?? []).join(", "),
    marketingBudgetLimit: user.marketing_budget_limit?.toString() ?? "", financeApprovalLimit: user.finance_approval_limit?.toString() ?? "",
    financeCostCentre: user.finance_cost_centre ?? "",
  };
}

function ProfileFieldsForm({ values, onChange, department }: { values: ProfileFields; onChange: (values: ProfileFields) => void; department: Department | null }) {
  const inputClass = "mt-1 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm";
  const textField = (key: keyof ProfileFields, label: string, type = "text") => (
    <label key={key} className="block text-sm font-medium text-ink-700">{label}
      <input type={type} value={values[key]} onChange={(event) => onChange({ ...values, [key]: event.target.value })} className={inputClass} />
    </label>
  );
  return <div className="space-y-4 border-t border-line pt-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Employee profile</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {textField("email", "Work email", "email")}{textField("phone", "Phone", "tel")}
      {textField("employeeId", "Employee ID")}{textField("jobTitle", "Job title")}
      {textField("photoUrl", "Photo URL", "url")}{textField("startDate", "Start date", "date")}
    </div>
    {department === "sales" && <div className="grid gap-3 sm:grid-cols-3">
      {textField("salesMonthlyTarget", "Monthly target", "number")}{textField("salesCommissionRate", "Commission (%)", "number")}{textField("salesTerritory", "Territory")}
    </div>}
    {department === "marketing" && <div className="grid gap-3 sm:grid-cols-2">
      {textField("marketingChannels", "Channels managed (comma separated)")}{textField("marketingBudgetLimit", "Campaign budget limit", "number")}
    </div>}
    {department === "finance" && <div className="grid gap-3 sm:grid-cols-2">
      {textField("financeApprovalLimit", "Approval limit", "number")}{textField("financeCostCentre", "Cost centre")}
    </div>}
  </div>;
}

const DEPARTMENTS: Department[] = ["marketing", "sales", "finance"];

function supervisorOptions(users: EmployeeAccount[], role: AccountRole, department: Department, excludeId?: string) {
  return users.filter((user) => {
    if (!user.active || user.id === excludeId) return false;
    if (role === "admin") return user.role === "super_admin";
    if (role === "department_head") return user.role === "admin";
    return user.role === "department_head" && user.department === department;
  });
}

function chooseSupervisor(current: string, options: EmployeeAccount[]) {
  return options.some((option) => option.id === current) ? current : options[0]?.id ?? "";
}

function AccessFields({
  users, role, department, reportsToId, viewerRole, excludeId,
  onRoleChange, onDepartmentChange, onReportsToChange,
}: {
  users: EmployeeAccount[];
  role: AccountRole;
  department: Department;
  reportsToId: string;
  viewerRole: AccountRole | null;
  excludeId?: string;
  onRoleChange: (role: AccountRole) => void;
  onDepartmentChange: (department: Department) => void;
  onReportsToChange: (id: string) => void;
}) {
  const roles: AccountRole[] = viewerRole === "super_admin"
    ? ["admin", "department_head", "employee"]
    : ["department_head", "employee"];
  const options = supervisorOptions(users, role, department, excludeId);
  const selectedSupervisor = chooseSupervisor(reportsToId, options);
  const needsDepartment = role === "department_head" || role === "employee";

  return (
    <>
      {needsDepartment && (
        <label className="block text-sm font-medium text-ink-700">
          Department
          <select value={department} onChange={(event) => onDepartmentChange(event.target.value as Department)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm">
            {DEPARTMENTS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
          </select>
        </label>
      )}
      <label className="block text-sm font-medium text-ink-700">
        Access role
        <select value={role} onChange={(event) => onRoleChange(event.target.value as AccountRole)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm">
          {roles.map((item) => <option key={item} value={item}>{roleLabel(item, needsDepartment ? department : null)}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium text-ink-700">
        Reports to
        <select required value={selectedSupervisor} onChange={(event) => onReportsToChange(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm" disabled={!options.length}>
          {!options.length && <option value="">No eligible supervisor yet</option>}
          {options.map((user) => <option key={user.id} value={user.id}>{user.display_name} · {roleLabel(user.role, user.department)}</option>)}
        </select>
      </label>
    </>
  );
}

export default function TeamPage() {
  const { profileRole } = useCRM();
  const [users, setUsers] = useState<EmployeeAccount[]>([]);
  const [viewerId, setViewerId] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [profileFields, setProfileFields] = useState<ProfileFields>(emptyProfileFields);
  const [role, setRole] = useState<AccountRole>("employee");
  const [department, setDepartment] = useState<Department>("marketing");
  const [reportsToId, setReportsToId] = useState("");
  const [editingUser, setEditingUser] = useState<EmployeeAccount | null>(null);
  const [editRole, setEditRole] = useState<AccountRole>("employee");
  const [editDepartment, setEditDepartment] = useState<Department>("marketing");
  const [editReportsToId, setEditReportsToId] = useState("");
  const [editProfileFields, setEditProfileFields] = useState<ProfileFields>(emptyProfileFields);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refreshUsers = useCallback(async () => {
    const response = await fetch("/api/admin/users", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load employee accounts.");
    setUsers(result.users);
    setViewerId(result.viewerId);
  }, []);

  useEffect(() => {
    refreshUsers().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load employee accounts."));
  }, [refreshUsers]);

  const createSupervisors = useMemo(() => supervisorOptions(users, role, department), [users, role, department]);
  const selectedCreateSupervisor = chooseSupervisor(reportsToId, createSupervisors);
  const editSupervisors = useMemo(
    () => supervisorOptions(users, editRole, editDepartment, editingUser?.id),
    [users, editRole, editDepartment, editingUser],
  );
  const selectedEditSupervisor = chooseSupervisor(editReportsToId, editSupervisors);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, password, role, department: role === "admin" ? null : department, reportsToId: selectedCreateSupervisor, ...profileFields }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create the account.");
      setMessage(`${roleLabel(role, role === "admin" ? null : department)} account created for @${result.username}.`);
      setUsername("");
      setDisplayName("");
      setPassword("");
      setProfileFields(emptyProfileFields);
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the account.");
    } finally {
      setBusy(false);
    }
  }

  async function updateAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingUser.id, role: editRole, department: editRole === "admin" ? null : editDepartment, reportsToId: selectedEditSupervisor, ...editProfileFields }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update account access.");
      setMessage(`Access updated for @${editingUser.username}.`);
      setEditingUser(null);
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update account access.");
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
      setMessage(`@${user.username} ${user.active ? "disabled" : "enabled"}.`);
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the account.");
    }
  }

  function startEditing(user: EmployeeAccount) {
    setEditingUser(user);
    setEditRole(user.role === "super_admin" ? "admin" : user.role);
    setEditDepartment(user.department ?? "marketing");
    setEditReportsToId(user.reports_to ?? "");
    setEditProfileFields(fieldsFromUser(user));
    setError("");
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-ink-400">Workspace access</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Team accounts</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-500">Assign each account a role, department, and supervisor. Employees see their own work; department heads can review all work in their department.</p>
      </header>

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-md border border-fin-200 bg-fin-50 p-3 text-sm text-fin-800">{message}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-ink">Add account</h2>
          <form onSubmit={createUser} className="mt-4 space-y-4">
            <label className="block text-sm font-medium text-ink-700">Employee name<input required value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <label className="block text-sm font-medium text-ink-700">Username<input required minLength={2} maxLength={31} pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <label className="block text-sm font-medium text-ink-700">Initial password (12 characters minimum)<input required minLength={12} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            <AccessFields users={users} role={role} department={department} reportsToId={reportsToId} viewerRole={profileRole} onRoleChange={setRole} onDepartmentChange={setDepartment} onReportsToChange={setReportsToId} />
            <ProfileFieldsForm values={profileFields} onChange={setProfileFields} department={role === "admin" ? null : department} />
            <button disabled={busy || !selectedCreateSupervisor} className="rounded-md bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? "Creating…" : "Create account"}</button>
          </form>
        </section>

        <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">Employee logins</h2><span className="text-xs text-ink-400">{users.length} accounts</span></div>
          <div className="mt-4 divide-y divide-line">
            {users.map((user) => {
              const supervisor = users.find((candidate) => candidate.id === user.reports_to);
              const isManager = user.role === "admin" || user.role === "super_admin";
              const canManageThisUser = user.id !== viewerId && user.role !== "super_admin" && (profileRole === "super_admin" || user.role !== "admin");
              return (
                <div key={user.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-50 text-xs font-semibold text-violet-700">{user.display_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-ink">{user.display_name}</p><p className="truncate text-xs text-ink-500">@{user.username} · {roleLabel(user.role, user.department)}</p>{user.job_title && <p className="truncate text-xs text-ink-500">{user.job_title}</p>}<p className="truncate text-xs text-ink-400">{supervisor ? `Reports to ${supervisor.display_name}` : isManager ? "Workspace owner" : "Supervisor not assigned"}{user.last_login_at ? ` · Last login ${new Date(user.last_login_at).toLocaleDateString()}` : " · Never signed in"}</p></div>
                  <span className={user.active ? "text-xs font-medium text-fin-700" : "text-xs font-medium text-ink-400"}>{user.active ? "Active" : "Disabled"}</span>
                  {canManageThisUser && <>
                    <button type="button" onClick={() => startEditing(user)} className="rounded border border-line px-2.5 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-50">Edit access</button>
                    <button type="button" onClick={() => toggleUser(user)} className="rounded border border-line px-2.5 py-1.5 text-xs font-medium text-ink-600 hover:bg-ink-50">{user.active ? "Disable" : "Enable"}</button>
                  </>}
                </div>
              );
            })}
            {!users.length && <p className="py-8 text-center text-sm text-ink-400">No accounts loaded yet.</p>}
          </div>
        </section>
      </div>

      <Modal open={Boolean(editingUser)} onClose={() => setEditingUser(null)} title="Edit account access" description={editingUser ? `Set role and reporting line for ${editingUser.display_name}.` : undefined}>
        {editingUser && <form onSubmit={updateAccess} className="space-y-4">
          <AccessFields users={users} role={editRole} department={editDepartment} reportsToId={editReportsToId} viewerRole={profileRole} excludeId={editingUser.id} onRoleChange={setEditRole} onDepartmentChange={setEditDepartment} onReportsToChange={setEditReportsToId} />
          <ProfileFieldsForm values={editProfileFields} onChange={setEditProfileFields} department={editRole === "admin" ? null : editDepartment} />
          <div className="flex justify-end gap-2 border-t border-line pt-4"><Button onClick={() => setEditingUser(null)}>Cancel</Button><Button type="submit" variant="primary" disabled={busy || !selectedEditSupervisor}>{busy ? "Saving…" : "Save access"}</Button></div>
        </form>}
      </Modal>
    </div>
  );
}
