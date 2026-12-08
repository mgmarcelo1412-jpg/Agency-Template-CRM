import type { CRMData } from "./types";

export function emptyData(): CRMData {
  return {
    team: [],
    clients: [],
    contacts: [],
    campaigns: [],
    leads: [],
    opportunities: [],
    projects: [],
    invoices: [],
    expenses: [],
    tasks: [],
    notes: [],
    activities: [],
  };
}
