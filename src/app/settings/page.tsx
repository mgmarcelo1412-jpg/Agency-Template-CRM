"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { roleLabel } from "@/lib/access";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useCRM } from "@/lib/store";

type PersonalProfile = {
  displayName: string; email: string; phone: string; photoUrl: string; jobTitle: string;
  timezone: string; language: "en" | "ar"; outOfOffice: boolean; backupPersonId: string;
  notifications: { email: boolean; tasks: boolean; mentions: boolean };
};
const emptyPersonalProfile: PersonalProfile = {
  displayName: "", email: "", phone: "", photoUrl: "", jobTitle: "", timezone: "Asia/Dubai", language: "en",
  outOfOffice: false, backupPersonId: "", notifications: { email: true, tasks: true, mentions: true },
};

export default function SettingsPage() {
  const { showExamples, setShowExamples, profileRole, profileDepartment, profileDisplayName } = useCRM();
  const exampleScope = !profileRole || profileRole === "super_admin" || profileRole === "admin"
    ? "Marketing, Sales, and Finance"
    : "your department";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [personal, setPersonal] = useState<PersonalProfile>(emptyPersonalProfile);
  const [backups, setBackups] = useState<Array<{ id: string; display_name: string; role: string; department: string | null }>>([]);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [auditEvents, setAuditEvents] = useState<Array<{ id: number; event_type: string; created_at: string; actor?: { display_name: string } | null; target?: { display_name: string } | null }>>([]);
  const [auditError, setAuditError] = useState("");
  const [workspaceSettings, setWorkspaceSettings] = useState({ companyName: "Northline", currency: "AED", vatRate: "0", pipelineStages: ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"], hotThreshold: "70", warmThreshold: "40", templates: "" });
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [workspaceMessage, setWorkspaceMessage] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetch("/api/profile", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load your profile.");
      const profile = result.profile;
      setPersonal({
        displayName: profile.display_name ?? "", email: profile.email ?? "", phone: profile.phone ?? "",
        photoUrl: profile.photo_url ?? "", jobTitle: profile.job_title ?? "", timezone: profile.timezone ?? "Asia/Dubai",
        language: profile.language === "ar" ? "ar" : "en", outOfOffice: Boolean(profile.out_of_office),
        backupPersonId: profile.backup_person_id ?? "", notifications: profile.notification_preferences ?? { email: true, tasks: true, mentions: true },
      });
      setBackups(result.backups ?? []);
    }).catch((cause) => setProfileError(cause instanceof Error ? cause.message : "Could not load your profile."));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || profileRole !== "super_admin") return;
    fetch("/api/admin/audit-log", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load the audit log.");
      setAuditEvents(result.events ?? []);
    }).catch((cause) => setAuditError(cause instanceof Error ? cause.message : "Could not load the audit log."));
  }, [profileRole]);

  useEffect(() => {
    if (!isSupabaseConfigured || !["super_admin", "admin"].includes(profileRole ?? "")) return;
    fetch("/api/workspace-settings", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load workspace settings.");
      setWorkspaceSettings({
        companyName: result.companyName ?? "Northline", currency: result.currency ?? "AED", vatRate: String(result.vatRate ?? 0),
        pipelineStages: result.pipelineStages ?? ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"],
        hotThreshold: String(result.scoringRules?.hotThreshold ?? 70), warmThreshold: String(result.scoringRules?.warmThreshold ?? 40),
        templates: (result.templates ?? []).join("\n\n"),
      });
    }).catch((cause) => setWorkspaceError(cause instanceof Error ? cause.message : "Could not load workspace settings."));
  }, [profileRole]);

  async function savePersonalProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileBusy(true); setProfileError(""); setProfileMessage("");
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(personal) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your profile.");
      setProfileMessage("Your profile and preferences are saved.");
      window.location.reload();
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally { setProfileBusy(false); }
  }

  async function saveWorkspaceSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setWorkspaceBusy(true); setWorkspaceError(""); setWorkspaceMessage("");
    try {
      const payload: Record<string, unknown> = {
        pipelineStages: workspaceSettings.pipelineStages,
        scoringRules: { hotThreshold: Number(workspaceSettings.hotThreshold), warmThreshold: Number(workspaceSettings.warmThreshold) },
        templates: workspaceSettings.templates.split(/\n\s*\n/).map((item) => item.trim()).filter(Boolean),
      };
      if (profileRole === "super_admin") Object.assign(payload, { companyName: workspaceSettings.companyName, currency: workspaceSettings.currency, vatRate: Number(workspaceSettings.vatRate) });
      const response = await fetch("/api/workspace-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save workspace settings.");
      setWorkspaceMessage("Workspace settings saved.");
      window.location.reload();
    } catch (cause) {
      setWorkspaceError(cause instanceof Error ? cause.message : "Could not save workspace settings.");
    } finally { setWorkspaceBusy(false); }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword.length < 12) {
      setPasswordError("Your new password must be at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Choose a new password that differs from your current one.");
      return;
    }

    setPasswordBusy(true);
    try {
      const { error } = await createSupabaseBrowserClient().auth.updateUser({
        password: newPassword,
        current_password: currentPassword,
      });
      if (error) throw error;
      setPasswordMessage("Your password has been updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setPasswordError(cause instanceof Error ? cause.message : "Could not update your password.");
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" description="Manage workspace display preferences." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="My account" description="Your account access is managed by your workspace administrator.">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs font-medium uppercase tracking-wide text-ink-400">Name</dt><dd className="mt-1 text-sm font-medium text-ink">{profileDisplayName ?? "Employee"}</dd></div>
            <div><dt className="text-xs font-medium uppercase tracking-wide text-ink-400">Role</dt><dd className="mt-1 text-sm font-medium text-ink">{profileRole ? roleLabel(profileRole, profileDepartment) : "Local workspace"}</dd></div>
            {profileDepartment && <div><dt className="text-xs font-medium uppercase tracking-wide text-ink-400">Department</dt><dd className="mt-1 text-sm font-medium capitalize text-ink">{profileDepartment}</dd></div>}
          </dl>
        </Card>

        {isSupabaseConfigured && <Card title="Personal profile & preferences" description="Keep your team profile and personal work preferences up to date." className="xl:col-span-2">
          <form onSubmit={savePersonalProfile} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-sm font-medium text-ink-700">Display name<input required maxLength={120} value={personal.displayName} onChange={(event) => setPersonal({ ...personal, displayName: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Work email<input type="email" value={personal.email} onChange={(event) => setPersonal({ ...personal, email: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Phone<input type="tel" value={personal.phone} onChange={(event) => setPersonal({ ...personal, phone: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Job title<input value={personal.jobTitle} onChange={(event) => setPersonal({ ...personal, jobTitle: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Photo URL<input type="url" value={personal.photoUrl} onChange={(event) => setPersonal({ ...personal, photoUrl: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Time zone<input value={personal.timezone} onChange={(event) => setPersonal({ ...personal, timezone: event.target.value })} placeholder="Asia/Dubai" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Language preference<select value={personal.language} onChange={(event) => setPersonal({ ...personal, language: event.target.value as "en" | "ar" })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm"><option value="en">English</option><option value="ar">العربية</option></select></label>
            </div>
            <div className="grid gap-2 border-t border-line pt-4 sm:grid-cols-3">
              {(["email", "tasks", "mentions"] as const).map((key) => <label key={key} className="flex items-center gap-2 text-sm text-ink-600"><input type="checkbox" checked={personal.notifications[key]} onChange={(event) => setPersonal({ ...personal, notifications: { ...personal.notifications, [key]: event.target.checked } })} />{key === "email" ? "Email updates" : key === "tasks" ? "Task reminders" : "Mentions"}</label>)}
            </div>
            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
              <label className="flex items-center gap-2 text-sm font-medium text-ink-700"><input type="checkbox" checked={personal.outOfOffice} onChange={(event) => setPersonal({ ...personal, outOfOffice: event.target.checked })} />I’m out of office</label>
              <label className="min-w-0 flex-1 text-sm font-medium text-ink-700">Backup person<select value={personal.backupPersonId} onChange={(event) => setPersonal({ ...personal, backupPersonId: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm"><option value="">No backup selected</option>{backups.map((person) => <option key={person.id} value={person.id}>{person.display_name} · {person.role.replaceAll("_", " ")}</option>)}</select></label>
            </div>
            {profileError && <p role="alert" className="text-sm text-red-700">{profileError}</p>}
            {profileMessage && <p role="status" className="text-sm text-green-700">{profileMessage}</p>}
            <Button type="submit" variant="primary" disabled={profileBusy}>{profileBusy ? "Saving…" : "Save profile"}</Button>
            <p className="text-xs text-ink-400">Language, notification, and out-of-office preferences are stored for your account. Translation and notification delivery require their corresponding CRM features to be enabled.</p>
          </form>
        </Card>}
        {isSupabaseConfigured && (profileRole === "super_admin" || profileRole === "admin") && <Card title="Workspace setup" description="Admins can order the pipeline and tune lead scoring. Super Admins manage company, currency, and VAT defaults." className="xl:col-span-2">
          <form onSubmit={saveWorkspaceSettings} className="space-y-5">
            {profileRole === "super_admin" && <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm font-medium text-ink-700">Company name<input required maxLength={100} value={workspaceSettings.companyName} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, companyName: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-ink-700">Currency<select value={workspaceSettings.currency} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, currency: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm">{["AED", "USD", "EUR", "GBP", "SAR", "QAR", "KWD", "BHD", "OMR"].map((currency) => <option key={currency}>{currency}</option>)}</select></label>
              <label className="block text-sm font-medium text-ink-700">VAT default (%)<input type="number" min="0" max="100" step="0.01" value={workspaceSettings.vatRate} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, vatRate: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
            </div>}
            <div className="grid gap-5 lg:grid-cols-2">
              <div><p className="text-sm font-medium text-ink-700">Pipeline stage order</p><ol className="mt-2 space-y-2">{workspaceSettings.pipelineStages.map((stage, index) => <li key={stage} className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm"><span>{index + 1}. {stage}</span><span className="flex gap-1"><button type="button" aria-label={`Move ${stage} up`} disabled={index === 0} onClick={() => { const next = [...workspaceSettings.pipelineStages]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setWorkspaceSettings({ ...workspaceSettings, pipelineStages: next }); }} className="rounded border border-line px-2 py-1 disabled:opacity-40">↑</button><button type="button" aria-label={`Move ${stage} down`} disabled={index === workspaceSettings.pipelineStages.length - 1} onClick={() => { const next = [...workspaceSettings.pipelineStages]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; setWorkspaceSettings({ ...workspaceSettings, pipelineStages: next }); }} className="rounded border border-line px-2 py-1 disabled:opacity-40">↓</button></span></li>)}</ol></div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-medium text-ink-700">Hot lead score from<input type="number" min="1" max="100" value={workspaceSettings.hotThreshold} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, hotThreshold: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label><label className="block text-sm font-medium text-ink-700">Warm lead score from<input type="number" min="0" max="99" value={workspaceSettings.warmThreshold} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, warmThreshold: event.target.value })} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label></div>
                <label className="block text-sm font-medium text-ink-700">Team templates<textarea rows={5} value={workspaceSettings.templates} onChange={(event) => setWorkspaceSettings({ ...workspaceSettings, templates: event.target.value })} placeholder="One reusable template per block, separated by a blank line" className="mt-1.5 block w-full rounded-md border border-line px-3 py-2 text-sm" /></label>
              </div>
            </div>
            {workspaceError && <p role="alert" className="text-sm text-red-700">{workspaceError}</p>}{workspaceMessage && <p role="status" className="text-sm text-green-700">{workspaceMessage}</p>}
            <Button type="submit" variant="primary" disabled={workspaceBusy}>{workspaceBusy ? "Saving…" : "Save workspace settings"}</Button>
          </form>
        </Card>}

        <Card title="Example data" description="Use fictional records to explore how each department’s CRM pages work.">
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line p-4">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-ink">Show example records</span>
              <span className="mt-1 block text-sm text-ink-500">
                Includes fictional clients and related sample records for {exampleScope}.
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={showExamples}
              onChange={(event) => setShowExamples(event.target.checked)}
              aria-label="Show example records"
              className="peer sr-only"
            />
            <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-ink-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-violet-600 peer-checked:after:translate-x-5 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2" />
          </label>
          <p className="mt-3 text-xs text-ink-400">
            Examples are read-only and are not saved to Supabase. Turning them off hides only the example records; it does not change your real client data.
          </p>
        </Card>

        <Card title="Change password" description="Change the password for your own employee login. Use at least 12 characters.">
          {isSupabaseConfigured ? (
            <form onSubmit={updatePassword} className="space-y-3">
              <label className="block text-sm font-medium text-ink-700">
                Current password
                <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
              </label>
              <label className="block text-sm font-medium text-ink-700">
                New password
                <input required type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
              </label>
              <label className="block text-sm font-medium text-ink-700">
                Confirm new password
                <input required type="password" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
              </label>
              {passwordError && <p role="alert" className="text-sm text-red-600">{passwordError}</p>}
              {passwordMessage && <p role="status" className="text-sm text-green-700">{passwordMessage}</p>}
              <Button type="submit" variant="primary" disabled={passwordBusy}>{passwordBusy ? "Updating…" : "Update password"}</Button>
            </form>
          ) : (
            <p className="text-sm text-ink-500">Password changes are available after Supabase authentication is connected.</p>
          )}
        </Card>
        {profileRole === "super_admin" && <Card title="Security audit log" description="Recent account and permission changes. Only Super Admins can access this log." className="xl:col-span-2">
          {auditError ? <p role="alert" className="text-sm text-amber-700">{auditError}</p> : auditEvents.length ? <div className="max-h-80 divide-y divide-line overflow-y-auto">{auditEvents.map((event) => <div key={event.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="font-medium text-ink">{event.event_type.replaceAll(".", " · ").replaceAll("_", " ")}</span><span className="text-ink-500">{event.actor?.display_name ?? "System"}{event.target ? ` → ${event.target.display_name}` : ""}</span><time className="text-xs text-ink-400">{new Date(event.created_at).toLocaleString()}</time></div>)}</div> : <p className="text-sm text-ink-500">No account or access events have been recorded yet.</p>}
        </Card>}
      </div>
    </>
  );
}
