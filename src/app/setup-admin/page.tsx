"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, usernameAuthEmail } from "@/lib/supabase/config";

export default function SetupAdminPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/setup-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, name, password, bootstrapSecret }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create the administrator.");
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: usernameAuthEmail(username),
        password,
      });
      if (signInError) throw signInError;
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Setup failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-4 py-10">
      <section className="w-full max-w-lg rounded-xl border border-line bg-white p-7 shadow-sm sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-violet-700">One-time setup</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Create the first admin</h1>
        <p className="mt-2 text-sm leading-6 text-ink-500">This creates your first employee login. The bootstrap secret is only used once and is not an email or employee password.</p>
        {!isSupabaseConfigured && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">Add your Supabase URL and publishable key to <code>.env.local</code> first.</p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-ink-700">Admin name<input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm" /></label>
          <label className="block text-sm font-medium text-ink-700">Username<input required minLength={2} maxLength={31} pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm" /></label>
          <label className="block text-sm font-medium text-ink-700">Password (12 characters minimum)<input required minLength={12} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm" /></label>
          <label className="block text-sm font-medium text-ink-700">Bootstrap secret<input required type="password" value={bootstrapSecret} onChange={(event) => setBootstrapSecret(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm" /></label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={busy || !isSupabaseConfigured} className="w-full rounded-md bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? "Creating admin…" : "Create administrator"}</button>
        </form>
      </section>
    </main>
  );
}
