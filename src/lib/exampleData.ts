import { emptyData } from "./emptyData";
import type { CRMData, Department, ID, ISODate } from "./types";

const departments: Department[] = ["marketing", "sales", "finance"];

function offsetDate(today: ISODate, offset: number): ISODate {
  const date = new Date(`${today}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/** Ephemeral, read-only sample records. These never enter the saved workspace. */
export function createExampleData(today: ISODate, ownerId: ID, visibleDepartments: Department[]): CRMData {
  const data = emptyData();
  const visible = new Set(visibleDepartments);

  if (visible.has("marketing")) {
    const clientId = "example_client_marketing";
    const contactId = "example_contact_marketing";
    const campaignId = "example_campaign_marketing";
    data.clients.push({
      id: clientId,
      name: "Example client · Northstar Botanics",
      industry: "Wellness",
      website: "northstarbotanics.example",
      city: "Dubai",
      status: "Active",
      ownerId,
      since: offsetDate(today, -140),
      retainer: 8500,
      description: "Fictional client record for exploring the Marketing workspace.",
      isExample: true,
    });
    data.contacts.push({ id: contactId, clientId, name: "Taylor Morgan", role: "Marketing Director", email: "taylor@northstarbotanics.example", isPrimary: true, isExample: true });
    data.campaigns.push({
      id: campaignId,
      name: "Example campaign · Spring brand launch",
      clientId,
      channel: "Paid Social",
      budget: 12000,
      spend: 4650,
      startDate: offsetDate(today, -18),
      endDate: offsetDate(today, 32),
      status: "Active",
      ownerId,
      impressions: 54800,
      clicks: 1360,
      objective: "Demonstrate a sample brand awareness campaign.",
      isExample: true,
    });
    data.leads.push({
      id: "example_lead_marketing",
      name: "Example lead · Sam Rivera",
      clientId,
      campaignId,
      source: "Paid Social",
      ownerId,
      status: "Qualified",
      createdAt: offsetDate(today, -6),
      estimatedValue: 8500,
      company: "Northstar Botanics",
      email: "sam@northstarbotanics.example",
      notes: "Fictional lead for the sample campaign.",
      isExample: true,
    });
  }

  if (visible.has("sales")) {
    const clientId = "example_client_sales";
    const contactId = "example_contact_sales";
    data.clients.push({
      id: clientId,
      name: "Example client · Meridian Mobility",
      industry: "Transportation",
      website: "meridianmobility.example",
      city: "Abu Dhabi",
      status: "Prospect",
      ownerId,
      since: offsetDate(today, -24),
      description: "Fictional prospect for exploring the Sales workspace.",
      isExample: true,
    });
    data.contacts.push({ id: contactId, clientId, name: "Alex Bennett", role: "Operations Lead", email: "alex@meridianmobility.example", isPrimary: true, isExample: true });
    data.leads.push({
      id: "example_lead_sales",
      name: "Example lead · Fleet services inquiry",
      clientId,
      source: "Referral",
      ownerId,
      status: "Contacted",
      createdAt: offsetDate(today, -9),
      estimatedValue: 28000,
      company: "Meridian Mobility",
      email: "hello@meridianmobility.example",
      notes: "Fictional sales inquiry.",
      isExample: true,
    });
    data.opportunities.push({
      id: "example_opportunity_sales",
      name: "Example deal · Fleet services",
      clientId,
      ownerId,
      stage: "Proposal",
      value: 28000,
      expectedClose: offsetDate(today, 21),
      isExample: true,
    });
  }

  if (visible.has("finance")) {
    const clientId = "example_client_finance";
    data.clients.push({
      id: clientId,
      name: "Example client · Cedar House",
      industry: "Hospitality",
      website: "cedarhouse.example",
      city: "Dubai",
      status: "Active",
      ownerId,
      since: offsetDate(today, -90),
      retainer: 9600,
      description: "Fictional client record for exploring the Finance workspace.",
      isExample: true,
    });
    data.contacts.push({ id: "example_contact_finance", clientId, name: "Jamie Chen", role: "Finance Manager", email: "jamie@cedarhouse.example", isPrimary: true, isExample: true });
    data.invoices.push({
      id: "example_invoice_finance",
      number: "EXAMPLE-FIN-001",
      clientId,
      amount: 9600,
      issueDate: offsetDate(today, -12),
      dueDate: offsetDate(today, 18),
      status: "Sent",
      description: "Example monthly retainer invoice.",
      isExample: true,
    });
    data.expenses.push({
      id: "example_expense_finance",
      date: offsetDate(today, -4),
      description: "Example project management software",
      vendor: "Sample Systems",
      category: "Software",
      amount: 420,
      isExample: true,
    });
  }

  return data;
}

export const ALL_DEPARTMENTS: Department[] = departments;
