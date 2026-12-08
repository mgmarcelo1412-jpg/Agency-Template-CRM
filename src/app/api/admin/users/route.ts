import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { usernameAuthEmail } from "@/lib/supabase/config";
import type { AccountRole, Department } from "@/lib/types";

const validUsername = /^[a-z0-9][a-z0-9._-]{1,30}$/;
const roles: AccountRole[] = ["super_admin", "admin", "department_head", "employee"];
const departments: Department[] = ["marketing", "sales", "finance"];

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const { data: profile, error } = await supabase.from("profiles").select("role, active, department").eq("id", user.id).maybeSingle();
  if (error || !profile?.active || !["super_admin", "admin"].includes(profile.role)) {
    return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }
  return { user, profile };
}

function invalidAssignment(role: AccountRole, department: Department | null, reportsTo: { role: string; department: string | null } | null) {
  if (role === "super_admin") return "Super Admin accounts can only be created through first-time setup.";
  if (role === "admin") return reportsTo?.role === "super_admin" ? null : "Admins must report to a Super Admin.";
  if (!department) return "Choose a department for this account.";
  if (role === "department_head") {
    return reportsTo && ["admin", "super_admin"].includes(reportsTo.role) ? null : "Department heads must report to an Admin or Super Admin.";
  }
  if (reportsTo?.role !== "department_head" || reportsTo.department !== department) {
    return "Employees must report to a department head in the same department.";
  }
  return null;
}

async function resolveAssignment(admin: ReturnType<typeof createSupabaseAdminClient>, role: AccountRole, department: Department | null, reportsToId: string) {
  if (!reportsToId) return { profile: null, error: "Choose who this account reports to." };
  const { data: supervisor, error } = await admin.from("profiles").select("id, role, department, active").eq("id", reportsToId).maybeSingle();
  if (error || !supervisor?.active) return { profile: null, error: "The selected supervisor is not active." };
  const errorMessage = invalidAssignment(role, department, supervisor);
  return { profile: supervisor, error: errorMessage };
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("profiles")
    .select("id, username, display_name, role, active, department, reports_to, team_member_id, created_at")
    .order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ users: data, viewerRole: auth.profile.role, viewerId: auth.user.id });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => null);
  const username = String(body?.username || "").trim().toLowerCase();
  const displayName = String(body?.displayName || "").trim();
  const password = String(body?.password || "");
  const role = String(body?.role || "") as AccountRole;
  const department = body?.department ? String(body.department) as Department : null;
  const reportsToId = String(body?.reportsToId || "");
  if (!validUsername.test(username) || !displayName || password.length < 12 || !roles.includes(role)) {
    return NextResponse.json({ error: "Enter a valid username, name, role, and password with at least 12 characters." }, { status: 400 });
  }
  if (role === "super_admin" || (role === "admin" && auth.profile.role !== "super_admin")) {
    return NextResponse.json({ error: "Only the Super Admin can create Admin accounts." }, { status: 403 });
  }
  if (department && !departments.includes(department)) return NextResponse.json({ error: "Choose a valid department." }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const assignment = await resolveAssignment(admin, role, department, reportsToId);
  if (assignment.error) return NextResponse.json({ error: assignment.error }, { status: 400 });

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
    role,
    department: role === "admin" ? null : department,
    reports_to: reportsToId,
    active: true,
    team_member_id: created.user.id,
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
  if (!id || id === auth.user.id) return NextResponse.json({ error: "You cannot change your own account here." }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: target, error: targetError } = await admin.from("profiles")
    .select("id, role, active, department, reports_to")
    .eq("id", id)
    .maybeSingle();
  if (targetError || !target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (target.role === "super_admin" || (target.role === "admin" && auth.profile.role !== "super_admin")) {
    return NextResponse.json({ error: "Only a Super Admin can manage Admin accounts." }, { status: 403 });
  }

  if (typeof body?.active === "boolean") {
    if (!body.active) {
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("reports_to", id).eq("active", true);
      if ((count || 0) > 0) return NextResponse.json({ error: "Reassign this account’s active reports before disabling it." }, { status: 400 });
    }
    const { error } = await admin.from("profiles").update({ active: body.active }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const role = String(body?.role || target.role) as AccountRole;
  const department = body?.department ? String(body.department) as Department : null;
  const reportsToId = String(body?.reportsToId || "");
  if (!roles.includes(role) || role === "super_admin" || (role === "admin" && auth.profile.role !== "super_admin")) {
    return NextResponse.json({ error: "You do not have permission to assign that role." }, { status: 403 });
  }
  if (department && !departments.includes(department)) return NextResponse.json({ error: "Choose a valid department." }, { status: 400 });
  const assignment = await resolveAssignment(admin, role, department, reportsToId);
  if (assignment.error) return NextResponse.json({ error: assignment.error }, { status: 400 });

  const { error } = await admin.from("profiles").update({
    role,
    department: role === "admin" ? null : department,
    reports_to: reportsToId,
  }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
