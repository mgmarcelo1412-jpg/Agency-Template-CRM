import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function currentProfile() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const admin = createSupabaseAdminClient();
  const { data: profile, error } = await admin.from("profiles").select("id, active, display_name, email, phone, photo_url, job_title, timezone, language, notification_preferences, out_of_office, backup_person_id, department, role").eq("id", user.id).maybeSingle();
  if (error || !profile?.active) return { response: NextResponse.json({ error: "Active account required." }, { status: 403 }) };
  return { admin, profile, user };
}

export async function GET() {
  const auth = await currentProfile();
  if ("response" in auth) return auth.response;
  let query = auth.admin.from("profiles")
    .select("id, display_name, role, department")
    .eq("active", true)
    .neq("id", auth.user.id)
    .order("display_name");
  if (auth.profile.department) query = query.eq("department", auth.profile.department);
  const { data: backups } = await query;
  return NextResponse.json({ profile: auth.profile, backups: backups ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await currentProfile();
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  const text = (value: unknown, max = 160) => {
    const result = String(value ?? "").trim();
    return result ? result.slice(0, max) : null;
  };
  const email = text(body.email, 254)?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid work email." }, { status: 400 });
  const timezone = text(body.timezone, 80) ?? "Asia/Dubai";
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { return NextResponse.json({ error: "Choose a valid time zone." }, { status: 400 }); }
  const language = body.language === "ar" ? "ar" : "en";
  const backupId = text(body.backupPersonId, 80);
  if (body.outOfOffice && !backupId) return NextResponse.json({ error: "Select a backup person before turning on out-of-office." }, { status: 400 });
  if (backupId) {
    const { data: backup } = await auth.admin.from("profiles").select("id, active, department").eq("id", backupId).maybeSingle();
    if (!backup?.active || backup.id === auth.user.id || (auth.profile.department && backup.department !== auth.profile.department)) {
      return NextResponse.json({ error: "Choose an active backup person in your department." }, { status: 400 });
    }
  }
  const notifications = body.notifications && typeof body.notifications === "object"
    ? Object.fromEntries(["email", "tasks", "mentions"].map((key) => [key, Boolean(body.notifications[key])]))
    : { email: true, tasks: true, mentions: true };
  const values = {
    display_name: text(body.displayName, 120) ?? auth.profile.display_name,
    email,
    phone: text(body.phone, 40),
    photo_url: text(body.photoUrl, 1000),
    job_title: text(body.jobTitle, 120),
    timezone,
    language,
    notification_preferences: notifications,
    out_of_office: Boolean(body.outOfOffice),
    backup_person_id: backupId,
  };
  const { error } = await auth.admin.from("profiles").update(values).eq("id", auth.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auth.admin.from("audit_log").insert({ actor_id: auth.user.id, target_id: auth.user.id, event_type: "profile.updated", details: { fields: Object.keys(values) } });
  return NextResponse.json({ ok: true });
}
