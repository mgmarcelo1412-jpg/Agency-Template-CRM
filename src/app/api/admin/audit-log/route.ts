import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const admin = createSupabaseAdminClient();
  const { data: viewer } = await admin.from("profiles").select("role, active").eq("id", user.id).maybeSingle();
  if (!viewer?.active || viewer.role !== "super_admin") return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  const { data, error } = await admin.from("audit_log").select("id, actor_id, target_id, event_type, details, created_at").order("created_at", { ascending: false }).limit(250);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const ids = Array.from(new Set((data ?? []).flatMap((row) => [row.actor_id, row.target_id]).filter(Boolean)));
  const { data: profiles } = ids.length ? await admin.from("profiles").select("id, display_name, username").in("id", ids) : { data: [] };
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return NextResponse.json({ events: (data ?? []).map((row) => ({ ...row, actor: names.get(row.actor_id), target: names.get(row.target_id) })) });
}
