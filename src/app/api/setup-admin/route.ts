import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { usernameAuthEmail } from "@/lib/supabase/config";

const validUsername = /^[a-z0-9][a-z0-9._-]{1,30}$/;

export async function POST(request: Request) {
  const bootstrapSecret = process.env.SUPABASE_BOOTSTRAP_SECRET;
  if (!bootstrapSecret) return NextResponse.json({ error: "Set SUPABASE_BOOTSTRAP_SECRET in the server environment first." }, { status: 503 });

  const body = await request.json().catch(() => null);
  if (!body || body.bootstrapSecret !== bootstrapSecret) return NextResponse.json({ error: "Bootstrap secret is incorrect." }, { status: 403 });
  const username = String(body.username || "").trim().toLowerCase();
  const name = String(body.name || "").trim();
  const password = String(body.password || "");
  if (!validUsername.test(username) || !name || password.length < 12) {
    return NextResponse.json({ error: "Enter a valid username, name, and password with at least 12 characters." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { count, error: countError } = await admin.from("profiles").select("id", { count: "exact", head: true }).in("role", ["admin", "super_admin"]);
  if (countError) return NextResponse.json({ error: countError.message }, { status: 500 });
  if ((count || 0) > 0) return NextResponse.json({ error: "An administrator already exists. Sign in instead." }, { status: 409 });

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: usernameAuthEmail(username),
    password,
    email_confirm: true,
    user_metadata: { username, display_name: name },
  });
  if (createError || !created.user) return NextResponse.json({ error: createError?.message || "Could not create the admin account." }, { status: 400 });

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    username,
    display_name: name,
    role: "super_admin",
    team_member_id: created.user.id,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, username });
}
