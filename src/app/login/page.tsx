"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, usernameAuthEmail } from "@/lib/supabase/config";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: usernameAuthEmail(username),
        password,
      });
      if (authError) throw authError;
      // The timestamp is best effort so a missing optional profile migration
      // never prevents an otherwise valid sign-in.
      await fetch("/api/auth/last-login", { method: "POST" }).catch(() => undefined);
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed. Check your username and password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-4 py-10">
      <section className="w-full max-w-md rounded-xl border border-line bg-white p-7 shadow-sm sm:p-9">
        <Link href="/" className="brand-logo mb-8 inline-flex items-center gap-3" aria-label="Northlight home">
          <span className="brand-icon" aria-hidden="true"><span className="brand-bar brand-bar-1" /><span className="brand-bar brand-bar-2" /><span className="brand-bar brand-bar-3" /></span>
          <span className="brand-text"><span className="brand-name">Northlight</span><span className="brand-tagline">Agency CRM</span></span>
        </Link>
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-ink-400">Employee access</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Welcome back</h1>
        <p className="mt-2 text-sm text-ink-500">Sign in to your Northlight workspace with your username.</p>

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Supabase is not configured yet. Add the project URL and publishable key to <code>.env.local</code>.
          </div>
        )}
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-medium text-ink-700">
            Username
            <input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm text-ink outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
          </label>
          <label className="block text-sm font-medium text-ink-700">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 block w-full rounded-md border border-line px-3 py-2.5 text-sm text-ink outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={busy || !isSupabaseConfigured} className="inline-flex w-full items-center justify-center rounded-md bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-ink-500">Need an account? Ask your workspace administrator.</p>
        {!isSupabaseConfigured && <p className="mt-3 text-center text-xs"><Link className="text-violet-700 underline" href="/setup-admin">First-time setup</Link></p>}
      </section>
    </main>
  );
}
