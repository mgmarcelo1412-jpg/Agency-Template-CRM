import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function TeamAccessLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured) redirect("/");

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !["super_admin", "admin"].includes(profile?.role ?? "") || !profile?.active) redirect("/");
  return <>{children}</>;
}
