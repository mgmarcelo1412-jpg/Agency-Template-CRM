import type {
  Campaign,
  CRMData,
  Expense,
  ID,
  Invoice,
  InvoiceDisplayStatus,
  ISODate,
  Lead,
  LeadSource,
  LeadStatus,
  Note,
  NoteParent,
  Opportunity,
  Stage,
  Task,
} from "./types";
import { EXPENSE_CATEGORIES, LEAD_SOURCES, LEAD_STATUSES, OPEN_STAGES, STAGES, STAGE_PROBABILITY } from "./constants";
import { addDays, lastMonths, monthKey, monthLabel } from "./dates";
import { safeDiv } from "./format";

/* ------------------------------------------------------------------ Invoices */

export function invoiceDisplayStatus(inv: Invoice, today: ISODate): InvoiceDisplayStatus {
  return inv.status === "Sent" && inv.dueDate < today ? "Overdue" : inv.status;
}

export function outstandingInvoices(invoices: Invoice[], today: ISODate) {
  const unpaid = invoices.filter((i) => i.status === "Sent");
  const overdue = unpaid.filter((i) => i.dueDate < today);
  return {
    amount: unpaid.reduce((s, i) => s + i.amount, 0),
    count: unpaid.length,
    overdueAmount: overdue.reduce((s, i) => s + i.amount, 0),
    overdueCount: overdue.length,
  };
}

/* ----------------------------------------------------------------- Campaigns */

export interface CampaignStats {
  leads: number;
  qualified: number;
  converted: number;
  ctr: number;
  costPerLead: number;
  conversionRate: number;
  outcomes: Record<LeadStatus, number>;
  spendShare: number;
  revenue: number;
  roas: number;
}

export function emptyOutcomes(): Record<LeadStatus, number> {
  return { New: 0, Contacted: 0, Qualified: 0, Nurturing: 0, Unqualified: 0, Converted: 0 };
}

export function leadOutcomes(leads: Lead[]): Record<LeadStatus, number> {
  const out = emptyOutcomes();
  for (const l of leads) out[l.status] += 1;
  return out;
}

export function leadScore(lead: Lead, today: ISODate): number {
  const statusPoints: Record<LeadStatus, number> = { New: 15, Contacted: 30, Qualified: 45, Nurturing: 20, Unqualified: 0, Converted: 0 };
  const valuePoints = lead.estimatedValue >= 25000 ? 30 : lead.estimatedValue >= 10000 ? 20 : lead.estimatedValue >= 5000 ? 12 : 0;
  const ageDays = Math.max(0, Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${lead.createdAt}T12:00:00Z`)) / 86_400_000));
  const recencyPoints = ageDays <= 3 ? 15 : ageDays <= 14 ? 8 : 0;
  const sourcePoints = lead.source === "Referral" ? 10 : lead.source === "Website" ? 8 : 0;
  return Math.min(100, statusPoints[lead.status] + valuePoints + recencyPoints + sourcePoints);
}

export function leadTemperature(score: number, hotThreshold = 70, warmThreshold = 40): "Hot" | "Warm" | "Cold" {
  return score >= hotThreshold ? "Hot" : score >= warmThreshold ? "Warm" : "Cold";
}

export function campaignStats(campaign: Campaign, leads: Lead[], revenue: number): CampaignStats {
  const outcomes = leadOutcomes(leads);
  const converted = outcomes.Converted;
  return {
    leads: leads.length,
    qualified: outcomes.Qualified + converted,
    converted,
    ctr: safeDiv(campaign.clicks, campaign.impressions),
    costPerLead: safeDiv(campaign.spend, leads.length),
    conversionRate: safeDiv(converted, leads.length),
    outcomes,
    spendShare: safeDiv(campaign.spend, campaign.budget),
    revenue,
    roas: safeDiv(revenue, campaign.spend),
  };
}

/** Revenue credited to each campaign: the value of won deals that came from it. */
export function revenueByCampaign(opportunities: Opportunity[]): Map<ID, number> {
  const map = new Map<ID, number>();
  for (const o of opportunities) {
    if (o.stage === "Won" && o.campaignId) map.set(o.campaignId, (map.get(o.campaignId) ?? 0) + o.value);
  }
  return map;
}

export function leadsByCampaign(leads: Lead[]): Map<ID, Lead[]> {
  const map = new Map<ID, Lead[]>();
  for (const l of leads) {
    if (!l.campaignId) continue;
    const list = map.get(l.campaignId);
    if (list) list.push(l);
    else map.set(l.campaignId, [l]);
  }
  return map;
}

export function spendByChannel(campaigns: Campaign[]): Array<{ channel: string; spend: number }> {
  const map = new Map<string, number>();
  for (const c of campaigns) map.set(c.channel, (map.get(c.channel) ?? 0) + c.spend);
  return Array.from(map, ([channel, spend]) => ({ channel, spend }))
    .filter((x) => x.spend > 0)
    .sort((a, b) => b.spend - a.spend);
}

export function leadsBySource(leads: Lead[]): Array<{ source: LeadSource; leads: number; converted: number; rate: number }> {
  return LEAD_SOURCES.map((source) => {
    const items = leads.filter((l) => l.source === source);
    const converted = items.filter((l) => l.status === "Converted").length;
    return { source, leads: items.length, converted, rate: safeDiv(converted, items.length) };
  })
    .filter((x) => x.leads > 0)
    .sort((a, b) => b.leads - a.leads);
}

/* --------------------------------------------------------------------- Sales */

export function pipelineByStage(opps: Opportunity[]): Array<{ stage: Stage; count: number; value: number }> {
  return STAGES.map((stage) => {
    const items = opps.filter((o) => o.stage === stage);
    return { stage, count: items.length, value: items.reduce((s, o) => s + o.value, 0) };
  });
}

export function openPipeline(opps: Opportunity[]) {
  const open = opps.filter((o) => OPEN_STAGES.includes(o.stage));
  return {
    count: open.length,
    value: open.reduce((s, o) => s + o.value, 0),
    weighted: open.reduce((s, o) => s + o.value * STAGE_PROBABILITY[o.stage], 0),
  };
}

/* ------------------------------------------------------------------- Finance */

export interface MonthPoint {
  key: string;
  label: string;
  revenue: number;
  expenses: number;
  net: number;
  cumulative: number;
}

/** Cash basis: revenue is counted in the month an invoice was paid. */
export function monthlyFinance(data: CRMData, today: ISODate, count: number): MonthPoint[] {
  const keys = lastMonths(today, count);
  let running = 0;
  return keys.map((key) => {
    const revenue = data.invoices
      .filter((i) => i.status === "Paid" && i.paidDate && monthKey(i.paidDate) === key)
      .reduce((s, i) => s + i.amount, 0);
    const expenses = data.expenses.filter((e) => monthKey(e.date) === key).reduce((s, e) => s + e.amount, 0);
    const net = revenue - expenses;
    running += net;
    return { key, label: monthLabel(key), revenue, expenses, net, cumulative: running };
  });
}

export function expensesByCategory(expenses: Expense[]): Array<{ category: string; amount: number }> {
  return EXPENSE_CATEGORIES.map((category) => ({
    category,
    amount: expenses.filter((e) => e.category === category).reduce((s, e) => s + e.amount, 0),
  }))
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

/* ----------------------------------------------------------------- Dashboard */

export interface DashboardMetrics {
  windowDays: number;
  from: ISODate;
  campaignSpend: number;
  activeCampaigns: number;
  activeBudget: number;
  leads: number;
  convertedLeads: number;
  conversionRate: number;
  pipelineValue: number;
  weightedPipeline: number;
  openDeals: number;
  wonCount: number;
  wonValue: number;
  winRate: number;
  revenue: number;
  expenses: number;
  netCash: number;
  outstanding: number;
  outstandingCount: number;
  overdue: number;
  overdueCount: number;
}

export function dashboardMetrics(data: CRMData, today: ISODate, windowDays = 90): DashboardMetrics {
  const from = addDays(today, -windowDays);
  const inWindow = (iso: ISODate) => iso >= from && iso <= today;

  const campaignSpend = data.expenses.filter((e) => e.campaignId && inWindow(e.date)).reduce((s, e) => s + e.amount, 0);
  const active = data.campaigns.filter((c) => c.status === "Active");

  const leads = data.leads.filter((l) => inWindow(l.createdAt));
  const convertedLeads = leads.filter((l) => l.status === "Converted").length;

  const pipeline = openPipeline(data.opportunities);
  const won = data.opportunities.filter((o) => o.stage === "Won" && o.closedAt && inWindow(o.closedAt));
  const lost = data.opportunities.filter((o) => o.stage === "Lost" && o.closedAt && inWindow(o.closedAt));

  const revenue = data.invoices.filter((i) => i.status === "Paid" && i.paidDate && inWindow(i.paidDate)).reduce((s, i) => s + i.amount, 0);
  const expenses = data.expenses.filter((e) => inWindow(e.date)).reduce((s, e) => s + e.amount, 0);
  const owed = outstandingInvoices(data.invoices, today);

  return {
    windowDays,
    from,
    campaignSpend,
    activeCampaigns: active.length,
    activeBudget: active.reduce((s, c) => s + c.budget, 0),
    leads: leads.length,
    convertedLeads,
    conversionRate: safeDiv(convertedLeads, leads.length),
    pipelineValue: pipeline.value,
    weightedPipeline: pipeline.weighted,
    openDeals: pipeline.count,
    wonCount: won.length,
    wonValue: won.reduce((s, o) => s + o.value, 0),
    winRate: safeDiv(won.length, won.length + lost.length),
    revenue,
    expenses,
    netCash: revenue - expenses,
    outstanding: owed.amount,
    outstandingCount: owed.count,
    overdue: owed.overdueAmount,
    overdueCount: owed.overdueCount,
  };
}

/* ------------------------------------------------------------------- Clients */

export interface ClientRollup {
  paidRevenue: number;
  invoiced: number;
  outstanding: number;
  openPipeline: number;
  wonValue: number;
  openTasks: number;
}

export function clientRollup(data: CRMData, clientId: ID): ClientRollup {
  const invoices = data.invoices.filter((i) => i.clientId === clientId && i.status !== "Draft");
  const opps = data.opportunities.filter((o) => o.clientId === clientId);
  return {
    paidRevenue: invoices.filter((i) => i.status === "Paid").reduce((s, i) => s + i.amount, 0),
    invoiced: invoices.reduce((s, i) => s + i.amount, 0),
    outstanding: invoices.filter((i) => i.status === "Sent").reduce((s, i) => s + i.amount, 0),
    openPipeline: opps.filter((o) => OPEN_STAGES.includes(o.stage)).reduce((s, o) => s + o.value, 0),
    wonValue: opps.filter((o) => o.stage === "Won").reduce((s, o) => s + o.value, 0),
    openTasks: data.tasks.filter((t) => t.clientId === clientId && !t.done).length,
  };
}

/* --------------------------------------------------------------------- Tasks */

export type TaskGroupKey = "overdue" | "today" | "upcoming" | "done";

export function groupTasks(tasks: Task[], today: ISODate): Record<TaskGroupKey, Task[]> {
  const sortOpen = (a: Task, b: Task) => (a.dueDate === b.dueDate ? a.title.localeCompare(b.title) : a.dueDate.localeCompare(b.dueDate));
  const open = tasks.filter((t) => !t.done).sort(sortOpen);
  return {
    overdue: open.filter((t) => t.dueDate < today),
    today: open.filter((t) => t.dueDate === today),
    upcoming: open.filter((t) => t.dueDate > today),
    done: tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")),
  };
}

export { LEAD_STATUSES };

/** The newest note for each record of one kind (for example, each lead). */
export function latestNoteBy(notes: Note[], parentType: NoteParent): Map<ID, Note> {
  const map = new Map<ID, Note>();
  for (const n of notes) {
    if (n.parentType !== parentType) continue;
    const current = map.get(n.parentId);
    if (!current || n.createdAt > current.createdAt) map.set(n.parentId, n);
  }
  return map;
}
