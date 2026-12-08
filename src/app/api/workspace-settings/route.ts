import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const BASE_STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const currencies = ["AED", "USD", "EUR", "GBP", "SAR", "QAR", "KWD", "BHD", "OMR"];

async function getViewer() {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin.from("profiles").select("role, active").eq("id", user.id).maybeSingle();
  if (!profile?.active) return { error: NextResponse.json({ error: "Active account required." }, { status: 403 }) };
  return { user, profile, admin };
}

export async function GET() {
  const auth = await getViewer();
  if ("error" in auth) return auth.error;
  const { data, error } = await auth.admin.from("workspace_settings").select("company_name, currency, vat_rate, pipeline_stages, scoring_rules, templates").eq("id", "main").maybeSingle();
  if (error) return NextResponse.json({ error: "Workspace settings migration is not ready." }, { status: 503 });
  const scoring = data?.scoring_rules && typeof data.scoring_rules === "object" ? data.scoring_rules : {};
  return NextResponse.json({
    companyName: data?.company_name ?? "Northline",
    currency: data?.currency ?? "AED",
    vatRate: Number(data?.vat_rate ?? 0) * 100,
    pipelineStages: Array.isArray(data?.pipeline_stages) ? data.pipeline_stages : BASE_STAGES,
    scoringRules: { hotThreshold: Number((scoring as Record<string, unknown>).hotThreshold ?? 70), warmThreshold: Number((scoring as Record<string, unknown>).warmThreshold ?? 40) },
    templates: Array.isArray(data?.templates) ? data.templates : [],
    canManage: ["super_admin", "admin"].includes(auth.profile.role),
    role: auth.profile.role,
  });
}

export async function PATCH(request: Request) {
  const auth = await getViewer();
  if ("error" in auth) return auth.error;
  if (!["super_admin", "admin"].includes(auth.profile.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
  const values: Record<string, unknown> = { updated_at: new Date().toISOString(), updated_by: auth.user.id };
  const changed: string[] = [];
  if (Array.isArray(body.pipelineStages)) {
    const stages = body.pipelineStages.map((stage: unknown) => String(stage));
    if (stages.length !== BASE_STAGES.length || new Set(stages).size !== BASE_STAGES.length || stages.some((stage: string) => !BASE_STAGES.includes(stage))) {
      return NextResponse.json({ error: "Keep all six supported stages and reorder them as needed." }, { status: 400 });
    }
    values.pipeline_stages = stages;
    changed.push("pipeline_stages");
  }
  if (body.scoringRules && typeof body.scoringRules === "object") {
    const hot = Number(body.scoringRules.hotThreshold);
    const warm = Number(body.scoringRules.warmThreshold);
    if (!Number.isInteger(hot) || !Number.isInteger(warm) || warm < 0 || hot > 100 || warm >= hot) return NextResponse.json({ error: "Lead score thresholds must be 0–100, with Hot higher than Warm." }, { status: 400 });
    values.scoring_rules = { hotThreshold: hot, warmThreshold: warm };
    changed.push("scoring_rules");
  }
  if (Array.isArray(body.templates)) {
    if (body.templates.length > 30 || body.templates.some((template: unknown) => typeof template !== "string" || template.length > 4000)) return NextResponse.json({ error: "Templates must be up to 30 text entries, each no longer than 4,000 characters." }, { status: 400 });
    values.templates = body.templates;
    changed.push("templates");
  }
  if (auth.profile.role === "super_admin") {
    if (body.companyName !== undefined) {
      const companyName = String(body.companyName).trim();
      if (!companyName || companyName.length > 100) return NextResponse.json({ error: "Company name must be 1–100 characters." }, { status: 400 });
      values.company_name = companyName;
      changed.push("company_name");
    }
    if (body.currency !== undefined) {
      const currency = String(body.currency).toUpperCase();
      if (!currencies.includes(currency)) return NextResponse.json({ error: "Choose a supported currency." }, { status: 400 });
      values.currency = currency;
      changed.push("currency");
    }
    if (body.vatRate !== undefined) {
      const vat = Number(body.vatRate);
      if (!Number.isFinite(vat) || vat < 0 || vat > 100) return NextResponse.json({ error: "VAT must be between 0 and 100 percent." }, { status: 400 });
      values.vat_rate = vat / 100;
      changed.push("vat_rate");
    }
  } else if (body.companyName !== undefined || body.currency !== undefined || body.vatRate !== undefined) {
    return NextResponse.json({ error: "Only Super Admins can change company, currency, and VAT settings." }, { status: 403 });
  }
  if (!changed.length) return NextResponse.json({ error: "No supported settings were provided." }, { status: 400 });
  const { error } = await auth.admin.from("workspace_settings").upsert({ id: "main", ...values }, { onConflict: "id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auth.admin.from("audit_log").insert({ actor_id: auth.user.id, event_type: "workspace.settings_updated", details: { fields: changed } });
  return NextResponse.json({ ok: true });
}
