import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AccountRole, Department } from "@/lib/types";

type Profile = { id: string; active: boolean; role: AccountRole; department: Department | null; display_name: string };
type Conversation = { id: string; department: Department; kind: "room" | "direct"; participant_low: string | null; participant_high: string | null; created_at: string };

async function identity() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin.from("profiles").select("id, active, role, department, display_name").eq("id", user.id).maybeSingle();
  if (!profile?.active) return { response: NextResponse.json({ error: "Active employee account required." }, { status: 403 }) };
  return { user, profile: profile as Profile, admin };
}

function isAdmin(profile: Profile) { return profile.role === "admin" || profile.role === "super_admin"; }
function canRead(profile: Profile, conversation: Conversation) {
  return isAdmin(profile) || (profile.department === conversation.department && (conversation.kind === "room" || profile.id === conversation.participant_low || profile.id === conversation.participant_high));
}
function canWrite(profile: Profile, conversation: Conversation) {
  return Boolean(profile.department && profile.department === conversation.department && (conversation.kind === "room" || profile.id === conversation.participant_low || profile.id === conversation.participant_high));
}

export async function GET(request: Request) {
  const ctx = await identity();
  if ("response" in ctx) return ctx.response;
  const { profile, admin } = ctx;
  const conversationId = new URL(request.url).searchParams.get("conversation");

  if (conversationId) {
    const { data: conversation } = await admin.from("department_chat_conversations").select("*").eq("id", conversationId).maybeSingle();
    if (!conversation) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    if (!canRead(profile, conversation as Conversation)) return NextResponse.json({ error: "You cannot read this conversation." }, { status: 403 });
    const { data: messages, error } = await admin.from("department_chat_messages").select("id, conversation_id, sender_id, body, created_at").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: "Chat is not ready. Apply migration 202612090001_department_chat.sql to Supabase." }, { status: 503 });
    const ids = Array.from(new Set((messages ?? []).map((message) => message.sender_id)));
    const { data: people } = ids.length ? await admin.from("profiles").select("id, display_name").in("id", ids) : { data: [] };
    const names = new Map((people ?? []).map((person) => [person.id, person.display_name]));
    return NextResponse.json({ messages: (messages ?? []).reverse().map((message) => ({ ...message, sender_name: names.get(message.sender_id) ?? "Employee" })) });
  }

  let query = admin.from("department_chat_conversations").select("*").order("created_at", { ascending: true });
  if (!isAdmin(profile)) {
    if (!profile.department) return NextResponse.json({ conversations: [] });
    query = query.eq("department", profile.department);
  }
  const { data: rows, error } = await query;
  if (error) return NextResponse.json({ error: "Chat is not ready. Apply migration 202612090001_department_chat.sql to Supabase." }, { status: 503 });
  const conversations = (rows ?? []).filter((row) => canRead(profile, row as Conversation)) as Conversation[];
  const ids = Array.from(new Set(conversations.flatMap((row) => [row.participant_low, row.participant_high].filter(Boolean) as string[])));
  const conversationIds = conversations.map((row) => row.id);
  const { data: recent } = conversationIds.length ? await admin.from("department_chat_messages").select("conversation_id, body, created_at, sender_id").in("conversation_id", conversationIds).order("created_at", { ascending: false }).limit(400) : { data: [] };
  const senderIds = Array.from(new Set((recent ?? []).map((message) => message.sender_id)));
  const peopleIds = Array.from(new Set([...ids, ...senderIds]));
  const { data: people } = peopleIds.length ? await admin.from("profiles").select("id, display_name, department, role").in("id", peopleIds) : { data: [] };
  const names = new Map((people ?? []).map((person) => [person.id, person]));
  const latest = new Map<string, { body: string; created_at: string; sender_id: string }>();
  for (const message of recent ?? []) if (!latest.has(message.conversation_id)) latest.set(message.conversation_id, message);
  const { data: directory } = profile.department
    ? await admin.from("profiles").select("id, display_name, role, department").eq("active", true).eq("department", profile.department).neq("id", profile.id).order("display_name")
    : { data: [] };
  return NextResponse.json({ people: directory ?? [], conversations: conversations.map((row) => {
    const memberIds = [row.participant_low, row.participant_high].filter(Boolean) as string[];
    const otherId = memberIds.find((id) => id !== profile.id);
    const other = otherId ? names.get(otherId) : null;
    const last = latest.get(row.id);
    return { id: row.id, department: row.department, kind: row.kind, title: row.kind === "room" ? `${row.department[0].toUpperCase()}${row.department.slice(1)} team` : (other?.display_name ?? "Private chat"), members: memberIds.map((id) => names.get(id)).filter(Boolean), created_at: row.created_at, last_message: last ? { ...last, sender_name: names.get(last.sender_id)?.display_name ?? "Employee" } : null };
  }).sort((a, b) => (b.last_message?.created_at ?? b.created_at).localeCompare(a.last_message?.created_at ?? a.created_at)) });
}

export async function POST(request: Request) {
  const ctx = await identity();
  if ("response" in ctx) return ctx.response;
  const { user, profile, admin } = ctx;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  if (body.action === "direct") {
    const targetId = String(body.targetId ?? "");
    if (!profile.department || isAdmin(profile) || !targetId || targetId === user.id) return NextResponse.json({ error: "Choose a teammate in your department." }, { status: 400 });
    const { data: target } = await admin.from("profiles").select("id, active, department").eq("id", targetId).maybeSingle();
    if (!target?.active || target.department !== profile.department) return NextResponse.json({ error: "Private chats are limited to active people in your department." }, { status: 403 });
    const [low, high] = [user.id, targetId].sort();
    let { data: conversation } = await admin.from("department_chat_conversations").select("*").eq("department", profile.department).eq("kind", "direct").eq("participant_low", low).eq("participant_high", high).maybeSingle();
    if (!conversation) {
      const created = await admin.from("department_chat_conversations").insert({ department: profile.department, kind: "direct", participant_low: low, participant_high: high, created_by: user.id }).select("*").single();
      conversation = created.data;
      if (created.error && created.error.code !== "23505") return NextResponse.json({ error: "Could not start this private chat." }, { status: 500 });
      if (!conversation) {
        const retry = await admin.from("department_chat_conversations").select("*").eq("department", profile.department).eq("kind", "direct").eq("participant_low", low).eq("participant_high", high).single();
        conversation = retry.data;
      }
    }
    return NextResponse.json({ conversationId: conversation?.id }, { status: 201 });
  }

  const conversationId = String(body.conversationId ?? "");
  const message = String(body.message ?? "").trim();
  if (!conversationId || !message || message.length > 4000) return NextResponse.json({ error: "Enter a message up to 4,000 characters." }, { status: 400 });
  const { data: conversation } = await admin.from("department_chat_conversations").select("*").eq("id", conversationId).maybeSingle();
  if (!conversation) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (!canWrite(profile, conversation as Conversation)) return NextResponse.json({ error: "You cannot send messages in this conversation." }, { status: 403 });
  const { data, error } = await admin.from("department_chat_messages").insert({ conversation_id: conversationId, sender_id: user.id, body: message }).select("id, conversation_id, sender_id, body, created_at").single();
  if (error) return NextResponse.json({ error: "Could not send the message. Apply migration 202612090001_department_chat.sql if chat is not set up." }, { status: 503 });
  return NextResponse.json({ message: { ...data, sender_name: profile.display_name } }, { status: 201 });
}
