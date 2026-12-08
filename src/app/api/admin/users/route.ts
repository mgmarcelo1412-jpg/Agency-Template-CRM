import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { usernameAuthEmail } from "@/lib/supabase/config";
import type { AccountRole, Department } from "@/lib/types";

const validUsername = /^[a-z0-9][a-z0-9._-]{1,30}$/;
const roles: AccountRole[] = ["super_admin", "admin", "department_head", "employee"];
const departments: Department[] = ["marketing", "sales", "finance"];
const optionalText = (value: unknown, maxLength = 160) => {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, maxLength) : null;
};
function parseAmount(value: unknown, label: string, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined || value === null || value === "") return { value: null, error: null };
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > maximum) return { value: null, error: `${label} must be a valid non-negative number.` };
  return { value: parsed, error: null };
}
function profileDetails(body: Record<string, unknown>, department: Department | null) {
  const email = optionalText(body.email, 254)?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { values: null, error: "Enter a valid work email." };
  const date = optionalText(body.startDate, 10);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { values: null, error: "Enter the start date in YYYY-MM-DD format." };
  const target = parseAmount(body.salesMonthlyTarget, "Monthly sales target");
  const commission = parseAmount(body.salesCommissionRate, "Commission rate", 100);
  const marketingLimit = parseAmount(body.marketingBudgetLimit, "Marketing budget limit");
  const approvalLimit = parseAmount(body.financeApprovalLimit, "Finance approval limit");
  const invalid = target.error || commission.error || marketingLimit.error || approvalLimit.error;
  if (invalid) return { values: null, error: invalid };
  const channels = Array.isArray(body.marketingChannels)
    ? body.marketingChannels.map((item) => String(item).trim()).filter(Boolean).slice(0, 30)
    : String(body.marketingChannels ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 30);
  return {
    values: {
      email,
      phone: optionalText(body.phone, 40),
      employee_id: optionalText(body.employeeId, 80),
      photo_url: optionalText(body.photoUrl, 1000),
      job_title: optionalText(body.jobTitle, 120),
      start_date: date,
      sales_monthly_target: department === "sales" ? target.value : null,
      sales_commission_rate: department === "sales" && commission.value !== null ? commission.value / 100 : null,
      sales_territory: department === "sales" ? optionalText(body.salesTerritory, 120) : null,
      marketing_channels: department === "marketing" ? channels : [],
      marketing_budget_limit: department === "marketing" ? marketingLimit.value : null,
      finance_approval_limit: department === "finance" ? approvalLimit.value : null,
      finance_cost_centre: department === "finance" ? optionalText(body.financeCostCentre, 120) : null,
    },
    error: null,
  };
}

async function recordAudit(admin: ReturnType<typeof createSupabaseAdminClient>, actorId: string, targetId: string | null, eventType: string, details: Record<string, unknown> = {}) {
  await admin.from("audit_log").insert({ actor_id: actorId, target_id: targetId, event_type: eventType, details });
}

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
    return reportsTo?.role === "admin" ? null : "Department heads must report to an Admin.";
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
    .select("id, username, display_name, role, active, department, reports_to, team_member_id, created_at, email, phone, employee_id, photo_url, job_title, start_date, sales_monthly_target, sales_commission_rate, sales_territory, marketing_channels, marketing_budget_limit, finance_approval_limit, finance_cost_centre, last_login_at")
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
  const details = profileDetails(body ?? {}, department);
  if (!validUsername.test(username) || !displayName || password.length < 12 || !roles.includes(role)) {
    return NextResponse.json({ error: "Enter a valid username, name, role, and password with at least 12 characters." }, { status: 400 });
  }
  if (role === "super_admin" || (role === "admin" && auth.profile.role !== "super_admin")) {
    return NextResponse.json({ error: "Only the Super Admin can create Admin accounts." }, { status: 403 });
  }
  if (department && !departments.includes(department)) return NextResponse.json({ error: "Choose a valid department." }, { status: 400 });
  if (details.error) return NextResponse.json({ error: details.error }, { status: 400 });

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
    ...details.values,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }
  await recordAudit(admin, auth.user.id, created.user.id, "team.account_created", { role, department, username });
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
    await recordAudit(admin, auth.user.id, id, body.active ? "team.account_enabled" : "team.account_disabled");
    return NextResponse.json({ ok: true });
  }

  const role = String(body?.role || target.role) as AccountRole;
  const department = body?.department ? String(body.department) as Department : null;
  const reportsToId = String(body?.reportsToId || "");
  if (!roles.includes(role) || role === "super_admin" || (role === "admin" && auth.profile.role !== "super_admin")) {
    return NextResponse.json({ error: "You do not have permission to assign that role." }, { status: 403 });
  }
  if (department && !departments.includes(department)) return NextResponse.json({ error: "Choose a valid department." }, { status: 400 });
  const details = profileDetails(body ?? {}, department);
  if (details.error) return NextResponse.json({ error: details.error }, { status: 400 });
  const assignment = await resolveAssignment(admin, role, department, reportsToId);
  if (assignment.error) return NextResponse.json({ error: assignment.error }, { status: 400 });

  const { error } = await admin.from("profiles").update({
    role,
    department: role === "admin" ? null : department,
    reports_to: reportsToId,
    ...details.values,
  }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await recordAudit(admin, auth.user.id, id, "team.access_updated", { role, department, reportsToId });
  return NextResponse.json({ ok: true });
}
