import type { CRMData, ID } from "./types";
import { emptyData } from "./emptyData";

const sampleIdPrefixes: Partial<Record<keyof CRMData, string[]>> = {
  team: ["u_maya", "u_daniel", "u_priya", "u_tomas", "u_ava"],
  clients: ["c_"],
  contacts: ["ct_"],
  campaigns: ["cmp_"],
  leads: ["l_"],
  opportunities: ["opp_"],
  projects: ["p_"],
  invoices: ["inv_"],
  expenses: ["exp_"],
  tasks: ["t_"],
  notes: ["n_"],
  activities: ["a_"],
};

/** Remove only the known seeded rows and live-demo leads from saved workspaces. */
export function removeSampleData(data: CRMData): CRMData {
  const cleaned = { ...emptyData(), ...data };
  const removedIds = new Set<ID>();

  for (const [key, prefixes] of Object.entries(sampleIdPrefixes)) {
    const collection = key as keyof CRMData;
    const rows = cleaned[collection] as Array<{ id?: ID; notes?: string }>;
    const kept = rows.filter((row) => {
      const isLiveDemoLead = collection === "leads" && row.notes === "Captured by the live team demo.";
      const isSample = Boolean(row.id && prefixes?.some((prefix) => row.id!.startsWith(prefix)));
      if (row.id && (isSample || isLiveDemoLead)) removedIds.add(row.id);
      return !isSample && !isLiveDemoLead;
    });
    (cleaned[collection] as unknown) = kept;
  }

  cleaned.notes = cleaned.notes.filter((note) => !removedIds.has(note.parentId));
  cleaned.activities = cleaned.activities.filter((activity) =>
    activity.summary !== "Captured from the website contact form." &&
    ![activity.clientId, activity.campaignId, activity.leadId, activity.opportunityId, activity.invoiceId]
      .some((id) => id && removedIds.has(id)),
  );

  return cleaned;
}
