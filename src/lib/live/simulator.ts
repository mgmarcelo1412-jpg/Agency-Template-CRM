import type { CRMActions, ActionOptions } from "@/lib/actions";
import { nowISO } from "@/lib/dates";
import { uid } from "@/lib/actions";
import type { CRMData, ID, Stage } from "@/lib/types";

const NEXT_STAGE: Partial<Record<Stage, Stage>> = { New: "Qualified", Qualified: "Proposal", Proposal: "Negotiation", Negotiation: "Won" };
const NOTE_TEXT = ["Shared a quick follow-up and next step with the team.", "Added context from today's client conversation.", "Flagged this for review in the next team stand-up."];
const LEAD_NAMES = ["Noor Al Mansoori", "Ethan Cole", "Lina Haddad", "Omar Rahman", "Sofia Martins"];

export interface SimulationAction { actorId: ID; label: string; run: (actions: CRMActions) => void; }
function pick<T>(items: T[]): T | undefined { return items[Math.floor(Math.random() * items.length)]; }
function actorOptions(actorId: ID): ActionOptions { return { actorId }; }

/** Builds one safe, realistic action from the current in-browser CRM data. */
export function chooseSimulationAction(data: CRMData, currentUserId: ID): SimulationAction | null {
  const actor = pick(data.team.filter((member) => member.id !== currentUserId));
  if (!actor) return null;
  const choices: SimulationAction[] = [];
  data.opportunities.forEach((opportunity) => {
    const nextStage = NEXT_STAGE[opportunity.stage];
    if (!nextStage) return;
    choices.push({ actorId: actor.id, label: `${actor.name} moved ${opportunity.name} to ${nextStage}`, run: (actions) => actions.moveOpportunity(opportunity.id, nextStage, actorOptions(actor.id)) });
  });
  data.clients.forEach((client) => choices.push({ actorId: actor.id, label: `${actor.name} added a note on ${client.name}`, run: (actions) => actions.addNote("client", client.id, pick(NOTE_TEXT) ?? NOTE_TEXT[0], actorOptions(actor.id)) }));
  data.opportunities.forEach((opportunity) => choices.push({ actorId: actor.id, label: `${actor.name} added a note on ${opportunity.name}`, run: (actions) => actions.addNote("opportunity", opportunity.id, pick(NOTE_TEXT) ?? NOTE_TEXT[0], actorOptions(actor.id)) }));
  data.invoices.filter((invoice) => invoice.status !== "Paid").forEach((invoice) => choices.push({ actorId: actor.id, label: `${actor.name} marked ${invoice.number} paid`, run: (actions) => actions.markInvoicePaid(invoice.id, actorOptions(actor.id)) }));
  data.tasks.filter((task) => !task.done).forEach((task) => choices.push({ actorId: actor.id, label: `${actor.name} completed ${task.title}`, run: (actions) => actions.toggleTask(task.id, actorOptions(actor.id)) }));
  const leadName = pick(LEAD_NAMES) ?? LEAD_NAMES[0];
  choices.push({
    actorId: actor.id,
    label: `${actor.name} captured a new website lead`,
    run: (actions) => actions.saveLead({ id: uid("lead"), name: leadName, company: "Website enquiry", email: `${leadName.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`, source: "Website", ownerId: actor.id, status: "New", createdAt: nowISO(), estimatedValue: 5000 + Math.floor(Math.random() * 15000), clientId: null, campaignId: null, notes: "Captured by the live team demo." }, "Captured from the website contact form.", actorOptions(actor.id)),
  });
  return pick(choices) ?? null;
}

export function randomDelay(): number { return (6 + Math.floor(Math.random() * 10)) * 1000; }
export function simulatorPreferenceKey(): string { return "northlight-crm:live-demo"; }
