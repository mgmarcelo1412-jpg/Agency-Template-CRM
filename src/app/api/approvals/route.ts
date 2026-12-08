import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AccountRole, Department } from "@/lib/types";

type Profile = {
  id: string; active: boolean; role: AccountRole; department: Department | null; reports_to: string | null;
  display_name: string; finance_approval_limit: number | null; marketing_budget_limit: number | null;
};
const kinds = ["discount", "expense", "budget"] as const;

async function identity() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin.from("profiles")
    .select("id, active, role, department, reports_to, display_name, finance_approval_limit, marketing_budget_limit")
    .eq("id", user.id).maybeSingle();
  if (!profile?.active) return { response: NextResponse.json({ error: "Active employee account required." }, { status: 403 }) };
  return { user, profile: profile as Profile, admin };
}

function canReview(profile: Profile, request: { requester_id: string; department: Department }) {
  if (profile.role === "super_admin" || profile.role === "admin") return true;
  return profile.role === "department_head" && profile.department === request.department;
}

export async function GET() {
  const ctx = await identity();
  if ("response" in ctx) return ctx.response;
  const { profile, admin } = ctx;
  let query = admin.from("approval_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (profile.role === "employee") query = query.eq("requester_id", profile.id);
  else if (profile.role === "department_head") query = query.eq("department", profile.department);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Approval requests are not available yet. Apply migration 202612080005_approval_requests.sql to Supabase." }, { status: 503 });
  const ids = Array.from(new Set((data ?? []).flatMap((item) => [item.requester_id, item.approver_id])));
  const { data: people } = ids.length ? await admin.from("profiles").select("id, display_name, role, department").in("id", ids) : { data: [] };
  const names = new Map((people ?? []).map((person) => [person.id, person]));
  return NextResponse.json({ requests: (data ?? []).map((item) => ({ ...item, requester: names.get(item.requester_id), approver: names.get(item.approver_id) })) });
}

export async function POST(request: Request) {
  const ctx = await identity();
  if ("response" in ctx) return ctx.response;
  const { user, profile, admin } = ctx;
  if (!profile.department || !profile.reports_to) return NextResponse.json({ error: "Your account needs a department and reporting manager before you can request approval." }, { status: 400 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const requestType = String(body.type ?? "") as typeof kinds[number];
  const title = String(body.title ?? "").trim().slice(0, 180);
  const details = String(body.details ?? "").trim().slice(0, 4000);
  const rawAmount = body.amount === "" || body.amount == null ? null : Number(body.amount);
  if (!kinds.includes(requestType) || title.length < 2 || (rawAmount !== null && (!Number.isFinite(rawAmount) || rawAmount < 0))) {
    return NextResponse.json({ error: "Enter a request type, title, and valid non-negative amount." }, { status: 400 });
  }
  const { data: approver } = await admin.from("profiles").select("id, role, active, department").eq("id", profile.reports_to).maybeSingle();
  if (!approver?.active) return NextResponse.json({ error: "Your reporting manager is not active. Ask an administrator to update your reporting line." }, { status: 400 });
  const { data, error } = await admin.from("approval_requests").insert({
    requester_id: user.id,
    approver_id: profile.reports_to,
    department: profile.department,
    request_type: requestType,
    title,
    amount: rawAmount,
    details,
  }).select("*").single();
  if (error) return NextResponse.json({ error: "Approval requests are not ready. Apply migration 202612080005_approval_requests.sql to Supabase." }, { status: 503 });
  await admin.from("audit_log").insert({ actor_id: user.id, target_id: profile.reports_to, event_type: "approval.requested", details: { request_id: data.id, department: profile.department, request_type: requestType } });
  return NextResponse.json({ request: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await identity();
  if ("response" in ctx) return ctx.response;
  const { user, profile, admin } = ctx;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");
  const decisionNote = String(body.decisionNote ?? "").trim().slice(0, 2000);
  if (!id || !["approved", "rejected"].includes(status)) return NextResponse.json({ error: "Choose an approval decision." }, { status: 400 });
  const { data: item } = await admin.from("approval_requests").select("*").eq("id", id).maybeSingle();
  if (!item) return NextResponse.json({ error: "Approval request not found." }, { status: 404 });
  if (item.status !== "pending") return NextResponse.json({ error: "This request has already been decided." }, { status: 409 });
  if (!canReview(profile, item)) return NextResponse.json({ error: "You cannot review this department's requests." }, { status: 403 });
  if (profile.role === "department_head") {
    const limit = item.department === "finance" ? Number(profile.finance_approval_limit ?? 0) : item.department === "marketing" ? Number(profile.marketing_budget_limit ?? 0) : 0;
    if (item.amount !== null && Number(item.amount) > limit) return NextResponse.json({ error: "This request is above your approval limit. Forward it to your Admin." }, { status: 403 });
    if (item.department === "finance" && profile.department !== "finance") return NextResponse.json({ error: "Finance requests can only be approved by Finance leadership or an administrator." }, { status: 403 });
  }
  const { data: updated, error } = await admin.from("approval_requests").update({ status, decision_note: decisionNote, decided_at: new Date().toISOString() }).eq("id", id).eq("status", "pending").select("*").maybeSingle();
  if (error || !updated) return NextResponse.json({ error: "Could not update the approval request." }, { status: 409 });
  await admin.from("audit_log").insert({ actor_id: user.id, target_id: item.requester_id, event_type: `approval.${status}`, details: { request_id: id, department: item.department } });
  return NextResponse.json({ request: updated });
}
