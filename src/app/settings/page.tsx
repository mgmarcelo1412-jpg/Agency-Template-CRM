"use client";

import { useState, type FormEvent } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { roleLabel } from "@/lib/access";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useCRM } from "@/lib/store";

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
      </div>
    </>
  );
}
