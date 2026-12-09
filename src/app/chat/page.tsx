"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useCRM } from "@/lib/store";
import type { Department } from "@/lib/types";

type Person = { id: string; display_name: string; department: Department; role: string };
type ChatMessage = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string; sender_name: string };
type Conversation = { id: string; department: Department; kind: "room" | "direct"; title: string; created_at: string; members: Person[]; last_message: { body: string; created_at: string; sender_id: string; sender_name: string } | null };

async function readJson(response: Response) {
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Chat request failed.");
  return body;
}

export default function ChatPage() {
  const { currentUserId, profileDepartment, profileRole } = useCRM();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refreshList = useCallback(async () => {
    const body = await readJson(await fetch("/api/chat", { cache: "no-store" }));
    setConversations(body.conversations ?? []);
    setPeople(body.people ?? []);
    setSelectedId((current) => current || body.conversations?.[0]?.id || "");
  }, []);

  const refreshMessages = useCallback(async (id: string) => {
    if (!id) { setMessages([]); return; }
    const body = await readJson(await fetch(`/api/chat?conversation=${encodeURIComponent(id)}`, { cache: "no-store" }));
    setMessages(body.messages ?? []);
  }, []);

  useEffect(() => {
    refreshList().catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load chats."));
    const timer = window.setInterval(() => refreshList().catch(() => undefined), 12000);
    return () => window.clearInterval(timer);
  }, [refreshList]);

  useEffect(() => {
    refreshMessages(selectedId).catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load messages."));
    if (!selectedId) return;
    const timer = window.setInterval(() => refreshMessages(selectedId).catch(() => undefined), 5000);
    return () => window.clearInterval(timer);
  }, [selectedId, refreshMessages]);

  const selected = useMemo(() => conversations.find((item) => item.id === selectedId), [conversations, selectedId]);
  const canStartPrivate = Boolean(profileDepartment && profileRole !== "admin" && profileRole !== "super_admin" && people.length);

  async function startDirect() {
    if (!targetId) return;
    setBusy(true); setError("");
    try {
      const body = await readJson(await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "direct", targetId }) }));
      await refreshList(); setSelectedId(body.conversationId); setTargetId("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start private chat."); }
    finally { setBusy(false); }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setBusy(true); setError("");
    try {
      const body = await readJson(await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId: selectedId, message: draft }) }));
      setMessages((current) => [...current, body.message]); setDraft(""); await refreshList();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send message."); }
    finally { setBusy(false); }
  }

  return <>
    <PageHeader title="Department chat" description="Talk with your department in a shared room or start a private one-to-one conversation." />
    {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <Card className="overflow-hidden" bodyClassName="!p-0">
      <div className="grid min-h-[min(68vh,680px)] grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="border-b border-line bg-ink-50/60 p-3 md:border-b-0 md:border-r">
          <div className="mb-3 flex items-center justify-between px-2 pt-1"><h2 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Conversations</h2><span className="text-xs text-ink-400">{conversations.length}</span></div>
          <div className="space-y-1">
            {conversations.map((conversation) => {
              const active = selectedId === conversation.id;
              return <button key={conversation.id} type="button" onClick={() => setSelectedId(conversation.id)} className={`w-full rounded-lg border p-3 text-left transition-colors ${active ? "border-line bg-white shadow-sm" : "border-transparent hover:bg-white/70"}`}>
                <span className="flex items-center gap-2"><span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${conversation.kind === "room" ? "bg-mkt-100 text-mkt-700" : "bg-sales-100 text-sales-700"}`}><Icon name={conversation.kind === "room" ? "users" : "message"} className="h-4 w-4" /></span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{conversation.title}</span><span className="rounded-full bg-ink-100 px-1.5 py-0.5 text-[10px] uppercase text-ink-500">{conversation.department.slice(0, 3)}</span></span>
                <span className="mt-2 block truncate text-xs text-ink-500">{conversation.last_message ? `${conversation.last_message.sender_name}: ${conversation.last_message.body}` : conversation.kind === "room" ? "Department-wide conversation" : "No messages yet"}</span>
              </button>;
            })}
            {!conversations.length && <p className="px-2 py-4 text-sm text-ink-500">No conversations yet. Apply the department chat migration to create department rooms.</p>}
          </div>
          {canStartPrivate && <div className="mt-5 border-t border-line pt-4"><label htmlFor="chat-teammate" className="px-2 text-xs font-semibold uppercase tracking-wide text-ink-500">New private chat</label><div className="mt-2 flex gap-2"><select id="chat-teammate" value={targetId} onChange={(event) => setTargetId(event.target.value)} className="min-w-0 flex-1 rounded-md border border-line bg-white px-2 py-2 text-sm"><option value="">Choose teammate</option>{people.map((person) => <option key={person.id} value={person.id}>{person.display_name} · {person.role.replaceAll("_", " ")}</option>)}</select><Button aria-label="Start private chat" onClick={startDirect} disabled={!targetId || busy}><Icon name="plus" className="h-4 w-4" /></Button></div></div>}
        </aside>
        <section className="flex min-h-[520px] min-w-0 flex-col">
          {selected ? <>
            <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5"><span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-mkt-100 text-mkt-700"><Icon name={selected.kind === "room" ? "users" : "message"} className="h-4 w-4" /></span><div className="min-w-0"><h2 className="truncate text-sm font-semibold text-ink">{selected.title}</h2><p className="text-xs capitalize text-ink-500">{selected.kind === "room" ? `${selected.department} department room` : `${selected.department} · private chat`}</p></div></header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/50 p-4 sm:p-5" aria-live="polite">
              {messages.length ? messages.map((message) => {
                const mine = message.sender_id === currentUserId;
                return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[min(85%,36rem)] rounded-2xl px-3.5 py-2.5 ${mine ? "rounded-br-md bg-ink text-white" : "rounded-bl-md border border-line bg-white text-ink"}`}>
                  {!mine && <p className="mb-1 text-[11px] font-semibold text-sales-700">{message.sender_name}</p>}<p className="whitespace-pre-wrap break-words text-sm">{message.body}</p><time className={`mt-1 block text-right text-[10px] ${mine ? "text-white/70" : "text-ink-400"}`}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
                </div></div>;
              }) : <EmptyState compact icon="message" title="Start the conversation" description="Messages in this conversation will appear here." />}
            </div>
            <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-line bg-white p-3 sm:p-4"><label htmlFor="chat-message" className="sr-only">Write a message</label><textarea id="chat-message" rows={1} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Write a message… (Enter to send)" className="max-h-32 min-h-11 flex-1 resize-y rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-ink-400" /><Button type="submit" variant="primary" disabled={busy || !draft.trim()}><span className="hidden sm:inline">Send</span><Icon name="chevronRight" className="h-4 w-4 rotate-[-45deg]" /></Button></form>
          </> : <EmptyState icon="message" title="Choose a conversation" description="Select your department room or open a private chat with a teammate." />}
        </section>
      </div>
    </Card>
    <p className="mt-3 text-xs text-ink-400">Messages refresh automatically. Department heads see their department; Admin and Super Admin can read all department conversations.</p>
  </>;
}
