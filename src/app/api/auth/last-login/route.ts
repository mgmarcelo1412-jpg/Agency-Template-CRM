import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", user.id).eq("active", true);
  if (error) return NextResponse.json({ error: "Could not record the login time." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
