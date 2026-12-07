import type {
  CampaignStatus,
  Channel,
  ClientStatus,
  ExpenseCategory,
  InvoiceDisplayStatus,
  LeadSource,
  LeadStatus,
  Priority,
  ProjectStatus,
  Stage,
} from "./types";

export type Tone = "neutral" | "violet" | "blue" | "green" | "amber" | "red" | "slate";

export const CHANNELS: Channel[] = [
  "Paid Search",
  "Paid Social",
  "Email",
  "Content & SEO",
  "Events",
  "Influencer",
  "Display",
];

export const CAMPAIGN_STATUSES: CampaignStatus[] = ["Planned", "Active", "Paused", "Completed"];

export const LEAD_STATUSES: LeadStatus[] = [
  "New",
  "Contacted",
  "Qualified",
  "Nurturing",
  "Unqualified",
  "Converted",
];

export const LEAD_SOURCES: LeadSource[] = [
  "Website",
  "Referral",
  "Paid Search",
  "Paid Social",
  "Email",
  "Content & SEO",
  "Event",
  "Outbound",
  "Influencer",
  "Display",
];

export const STAGES: Stage[] = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
export const OPEN_STAGES: Stage[] = ["New", "Qualified", "Proposal", "Negotiation"];

export const STAGE_PROBABILITY: Record<Stage, number> = {
  New: 0.1,
  Qualified: 0.3,
  Proposal: 0.5,
  Negotiation: 0.75,
  Won: 1,
  Lost: 0,
};

export const PRIORITIES: Priority[] = ["Low", "Medium", "High", "Urgent"];
export const PRIORITY_RANK: Record<Priority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Media spend",
  "Software",
  "Freelancers",
  "Production",
  "Events",
  "Travel",
  "Office",
  "Other",
];

export const INVOICE_DISPLAY_STATUSES: InvoiceDisplayStatus[] = ["Draft", "Sent", "Overdue", "Paid"];
export const CLIENT_STATUSES: ClientStatus[] = ["Prospect", "Active", "Past"];
export const PROJECT_STATUSES: ProjectStatus[] = ["Planned", "Active", "Completed"];

/** Which expense category a campaign's spend is booked under, by channel. */
export const CHANNEL_EXPENSE_CATEGORY: Record<Channel, ExpenseCategory> = {
  "Paid Search": "Media spend",
  "Paid Social": "Media spend",
  Display: "Media spend",
  Email: "Software",
  "Content & SEO": "Production",
  Events: "Events",
  Influencer: "Freelancers",
};

/** Lead source that matches a campaign channel. */
export const CHANNEL_LEAD_SOURCE: Record<Channel, LeadSource> = {
  "Paid Search": "Paid Search",
  "Paid Social": "Paid Social",
  Display: "Display",
  Email: "Email",
  "Content & SEO": "Content & SEO",
  Events: "Event",
  Influencer: "Influencer",
};

export const CAMPAIGN_STATUS_TONE: Record<CampaignStatus, Tone> = {
  Planned: "slate",
  Active: "green",
  Paused: "amber",
  Completed: "neutral",
};

export const LEAD_STATUS_TONE: Record<LeadStatus, Tone> = {
  New: "blue",
  Contacted: "slate",
  Qualified: "violet",
  Nurturing: "amber",
  Unqualified: "neutral",
  Converted: "green",
};

export const STAGE_TONE: Record<Stage, Tone> = {
  New: "slate",
  Qualified: "blue",
  Proposal: "violet",
  Negotiation: "amber",
  Won: "green",
  Lost: "red",
};

export const INVOICE_TONE: Record<InvoiceDisplayStatus, Tone> = {
  Draft: "neutral",
  Sent: "blue",
  Overdue: "red",
  Paid: "green",
};

export const PRIORITY_TONE: Record<Priority, Tone> = {
  Low: "neutral",
  Medium: "slate",
  High: "amber",
  Urgent: "red",
};

export const CLIENT_STATUS_TONE: Record<ClientStatus, Tone> = {
  Prospect: "blue",
  Active: "green",
  Past: "neutral",
};

/** Hex colours for charts (same hues as the Tailwind palette). */
export const COLORS = {
  marketing: "#5A3DD1",
  sales: "#095C99",
  finance: "#0C7250",
  clients: "#9A6416",
  ink: "#16202E",
  expense: "#C2742B",
  grid: "#E8ECF0",
  axis: "#5B6B80",
  stage: {
    New: "#8593A6",
    Qualified: "#0B6FB8",
    Proposal: "#6B4EE6",
    Negotiation: "#B7791F",
    Won: "#0F8A5F",
    Lost: "#C0392B",
  } as Record<Stage, string>,
  leadStatus: {
    New: "#0B6FB8",
    Contacted: "#8593A6",
    Qualified: "#6B4EE6",
    Nurturing: "#B7791F",
    Unqualified: "#B4BEC9",
    Converted: "#0F8A5F",
  } as Record<LeadStatus, string>,
  palette: ["#5A3DD1", "#095C99", "#0C7250", "#9A6416", "#C2742B", "#8593A6", "#C0392B", "#2B3748"],
};

export const STORAGE_KEY = "northlight-crm:v1";
export const AGENCY_NAME = "Northlight Studio";
