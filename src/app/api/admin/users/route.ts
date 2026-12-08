import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { usernameAuthEmail } from "@/lib/supabase/config";

const validUsername = /^[a-z0-9][a-z0-9._-]{1,30}$/;

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const { data: profile, error } = await supabase.from("profiles").select("role, active").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "admin" || !profile.active) {
    return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("profiles").select("id, username, display_name, role, active, team_member_id, created_at").order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ users: data });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => null);
  const username = String(body?.username || "").trim().toLowerCase();
  const displayName = String(body?.displayName || "").trim();
  const password = String(body?.password || "");
  const teamMemberId = String(body?.teamMemberId || "");
  if (!validUsername.test(username) || !displayName || password.length < 12 || !teamMemberId) {
    return NextResponse.json({ error: "Enter a username, name, team member, and password with at least 12 characters." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: usernameAuthEmail(username),
    password,
    email_confirm: true,
    user_metadata: { username, display_name: displayName },
  });
  if (createError || !created.user) return NextResponse.json({ error: createError?.message || "Could not create the account." }, { status: 400 });

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    username,
    display_name: displayName,
    role: "employee",
    active: true,
    team_member_id: teamMemberId,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, username });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => null);
  const id = String(body?.id || "");
  const active = Boolean(body?.active);
  if (!id || id === auth.user.id) return NextResponse.json({ error: "You cannot disable your own account." }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin.from("profiles").select("role, active").eq("id", id).maybeSingle();
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (target.role === "admin" && target.active && !active) {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("active", true);
    if ((count || 0) <= 1) return NextResponse.json({ error: "Keep at least one active administrator." }, { status: 400 });
  }
  const { error } = await admin.from("profiles").update({ active }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
