import type {
  Activity,
  ActivityKind,
  Campaign,
  CampaignStatus,
  Channel,
  Client,
  ClientStatus,
  Contact,
  CRMData,
  Expense,
  ExpenseCategory,
  ID,
  Invoice,
  InvoiceStatus,
  ISODate,
  Lead,
  LeadSource,
  LeadStatus,
  Note,
  NoteParent,
  Opportunity,
  Priority,
  Project,
  ProjectStatus,
  Stage,
  Task,
  TeamMember,
} from "./types";
import { CHANNEL_EXPENSE_CATEGORY, CHANNEL_LEAD_SOURCE } from "./constants";
import { addDays } from "./dates";

/** Small seeded random number generator so the demo data is the same on every reset. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const FIRST_NAMES = [
  "Amelia", "Noah", "Priya", "Mateo", "Chloe", "Kwame", "Sana", "Liam", "Yuki", "Fatima",
  "Oscar", "Zoe", "Arjun", "Hana", "Ethan", "Marisol", "Tariq", "Ingrid", "Jamal", "Nadia",
  "Felix", "Lucia", "Omar", "Greta", "Diego", "Mei", "Caleb", "Tessa", "Ravi", "Alma",
];
const LAST_NAMES = [
  "Walker", "Chen", "Okafor", "Ramirez", "Nguyen", "Patel", "Fischer", "Moreno", "Haddad", "Larsen",
  "Kowalski", "Brooks", "Tanaka", "Silva", "Adeyemi", "Bennett", "Novak", "Castillo", "Reyes", "Hughes",
  "Lindgren", "Mbeki", "Foster", "Rossi", "Dalton", "Iyer", "Ward", "Sato", "Quinn", "Duarte",
];
const COMPANIES = [
  "Cobalt Home Goods", "Redwood Dental Supply", "Lumen Logistics", "Briar & Co.", "Summit Ridge Realty",
  "Nimbus Software", "Foxglove Florals", "Pioneer Fitness Co.", "Granite Peak Brewing", "Evergreen Pediatrics",
  "Copperline Roofing", "Sunbeam Solar Services", "Harborview Insurance", "Marlow Interiors", "Tallgrass Farms",
  "Cinder & Oak Restaurant Group", "Atlas Freight", "Blue Heron Spa", "Keystone Accounting", "Velvet Peak Hotels",
  "Northgate Auto Group", "Wildflower Market", "Ironbridge Fabrication", "Silverleaf Wellness", "Maple & Vine Wines",
];
const ROLES = [
  "Owner", "Marketing Manager", "Operations Manager", "Founder", "Head of Growth",
  "Office Manager", "Director", "Brand Manager", "General Manager",
];

export function buildSeed(today: ISODate): CRMData {
  const rand = mulberry32(20240611);
  const pick = <T>(items: T[]): T => items[Math.floor(rand() * items.length)];
  const between = (min: number, max: number): number => Math.round(min + rand() * (max - min));
  const d = (offset: number): ISODate => addDays(today, offset);
  const dt = (offset: number, h = 9, m = 0): string => `${d(offset)}T${pad2(h)}:${pad2(m)}:00`;

  /* ------------------------------------------------------------------ Team */
  const team: TeamMember[] = [
    { id: "u_maya", name: "Maya Okafor", role: "Account Director", initials: "MO", tone: "violet" },
    { id: "u_daniel", name: "Daniel Reyes", role: "Paid Media Lead", initials: "DR", tone: "blue" },
    { id: "u_priya", name: "Priya Nair", role: "Head of Sales", initials: "PN", tone: "green" },
    { id: "u_tomas", name: "Tomás Lindqvist", role: "Finance & Operations", initials: "TL", tone: "ochre" },
    { id: "u_ava", name: "Ava Chen", role: "Content Lead", initials: "AC", tone: "slate" },
  ];

  /* --------------------------------------------------------------- Clients */
  interface ClientDef {
    id: ID; name: string; industry: string; domain: string; city: string;
    status: ClientStatus; ownerId: ID; sinceOff: number; retainer: number; description: string;
  }
  const clientDefs: ClientDef[] = [
    { id: "c_harbor", name: "Harbor & Pine Coffee Roasters", industry: "Food & Beverage", domain: "harborandpine.example", city: "Portland, OR", status: "Active", ownerId: "u_maya", sinceOff: -410, retainer: 6500, description: "Small-batch roaster with three cafés and a growing coffee subscription." },
    { id: "c_alder", name: "Alder Dental Group", industry: "Healthcare", domain: "alderdental.example", city: "Denver, CO", status: "Active", ownerId: "u_daniel", sinceOff: -330, retainer: 8200, description: "Four-clinic dental group focused on new-patient growth." },
    { id: "c_brightwell", name: "Brightwell Solar", industry: "Energy", domain: "brightwellsolar.example", city: "Phoenix, AZ", status: "Active", ownerId: "u_priya", sinceOff: -250, retainer: 9500, description: "Residential and light-commercial solar installer." },
    { id: "c_fernhill", name: "Fernhill Furniture Co.", industry: "Retail", domain: "fernhillfurniture.example", city: "Asheville, NC", status: "Active", ownerId: "u_maya", sinceOff: -300, retainer: 4800, description: "Direct-to-consumer furniture brand with seasonal catalogues." },
    { id: "c_meridian", name: "Meridian Law Partners", industry: "Professional Services", domain: "meridianlaw.example", city: "Chicago, IL", status: "Active", ownerId: "u_ava", sinceOff: -220, retainer: 5500, description: "Boutique commercial law firm building a thought-leadership hub." },
    { id: "c_pocket", name: "Pocket Atlas Travel", industry: "Travel", domain: "pocketatlas.example", city: "Austin, TX", status: "Active", ownerId: "u_daniel", sinceOff: -190, retainer: 7200, description: "Trip-planning app with a freemium model." },
    { id: "c_tidewater", name: "Tidewater Fitness", industry: "Health & Fitness", domain: "tidewaterfitness.example", city: "San Diego, CA", status: "Active", ownerId: "u_ava", sinceOff: -280, retainer: 0, description: "Boutique gym chain. Works with the agency on a project basis." },
    { id: "c_volt", name: "Volt Cycle Co.", industry: "Mobility", domain: "voltcycle.example", city: "Seattle, WA", status: "Active", ownerId: "u_priya", sinceOff: -140, retainer: 0, description: "Electric bike brand preparing its spring product launch." },
    { id: "c_juniper", name: "Juniper Bay Hotels", industry: "Hospitality", domain: "juniperbay.example", city: "Charleston, SC", status: "Active", ownerId: "u_maya", sinceOff: -75, retainer: 10500, description: "Boutique hotel group with six coastal properties." },
    { id: "c_kestrel", name: "Kestrel Outdoor Gear", industry: "Retail", domain: "kestrelgear.example", city: "Boulder, CO", status: "Past", ownerId: "u_priya", sinceOff: -520, retainer: 0, description: "Outdoor equipment retailer. Paused marketing spend this year." },
    { id: "c_larkspur", name: "Larkspur Wealth Advisors", industry: "Financial Services", domain: "larkspurwealth.example", city: "Boston, MA", status: "Prospect", ownerId: "u_priya", sinceOff: -26, retainer: 0, description: "Independent wealth advisory looking for a brand refresh." },
    { id: "c_orchard", name: "Orchard Lane Bakery Group", industry: "Food & Beverage", domain: "orchardlane.example", city: "Minneapolis, MN", status: "Prospect", ownerId: "u_ava", sinceOff: -9, retainer: 0, description: "Eight-bakery group wanting local search and social help." },
    { id: "c_sable", name: "Sable & Stone Architects", industry: "Architecture", domain: "sableandstone.example", city: "Nashville, TN", status: "Prospect", ownerId: "u_priya", sinceOff: -33, retainer: 0, description: "Design studio that needs a new website and lead capture." },
  ];
  const clients: Client[] = clientDefs.map((c) => ({
    id: c.id, name: c.name, industry: c.industry, website: `www.${c.domain}`, city: c.city,
    status: c.status, ownerId: c.ownerId, since: d(c.sinceOff), retainer: c.retainer, description: c.description,
  }));
  const domainOf = (clientId: ID): string => clientDefs.find((c) => c.id === clientId)?.domain ?? "mail.example";

  /* -------------------------------------------------------------- Contacts */
  type ContactDef = [ID, ID, string, string, boolean, LeadSource, ID];
  const contactDefs: ContactDef[] = [
    ["ct_harbor_1", "c_harbor", "Elena Marsh", "Founder & CEO", true, "Referral", "u_maya"],
    ["ct_harbor_2", "c_harbor", "Jonah Pike", "Marketing Manager", false, "Referral", "u_maya"],
    ["ct_alder_1", "c_alder", "Samir Patel", "Managing Partner", true, "Paid Search", "u_daniel"],
    ["ct_alder_2", "c_alder", "Leah Brandt", "Practice Manager", false, "Paid Search", "u_daniel"],
    ["ct_brightwell_1", "c_brightwell", "Nora Whitfield", "VP Marketing", true, "Event", "u_priya"],
    ["ct_brightwell_2", "c_brightwell", "Calvin Ortiz", "Demand Gen Manager", false, "Event", "u_priya"],
    ["ct_fernhill_1", "c_fernhill", "Isla Moreau", "E-commerce Director", true, "Website", "u_maya"],
    ["ct_fernhill_2", "c_fernhill", "Ben Hartley", "Brand Manager", false, "Website", "u_maya"],
    ["ct_meridian_1", "c_meridian", "Gregory Lane", "Partner", true, "Referral", "u_ava"],
    ["ct_meridian_2", "c_meridian", "Sofia Rinaldi", "Business Development", false, "Referral", "u_ava"],
    ["ct_pocket_1", "c_pocket", "Theo Yamamoto", "Head of Growth", true, "Content & SEO", "u_daniel"],
    ["ct_pocket_2", "c_pocket", "Mina Kovacs", "Product Marketing", false, "Content & SEO", "u_daniel"],
    ["ct_tidewater_1", "c_tidewater", "Rachel Okoye", "Owner", true, "Email", "u_ava"],
    ["ct_tidewater_2", "c_tidewater", "Dev Malhotra", "Membership Manager", false, "Email", "u_ava"],
    ["ct_volt_1", "c_volt", "Hannah Sorensen", "CMO", true, "Event", "u_priya"],
    ["ct_volt_2", "c_volt", "Luca Bianchi", "Partnerships Lead", false, "Event", "u_priya"],
    ["ct_juniper_1", "c_juniper", "Marcus Albright", "Director of Sales & Marketing", true, "Outbound", "u_maya"],
    ["ct_juniper_2", "c_juniper", "Camille Dubois", "Events Manager", false, "Outbound", "u_maya"],
    ["ct_kestrel_1", "c_kestrel", "Owen Trask", "Marketing Director", true, "Referral", "u_priya"],
    ["ct_larkspur_1", "c_larkspur", "Victoria Chandler", "Managing Director", true, "Referral", "u_priya"],
    ["ct_orchard_1", "c_orchard", "Bianca Rossi", "Operations Director", true, "Website", "u_ava"],
    ["ct_sable_1", "c_sable", "Felix Adeyemi", "Principal", true, "Event", "u_priya"],
  ];
  const contacts: Contact[] = contactDefs.map(([id, clientId, name, role, isPrimary, source, ownerId], i) => {
    const [first, ...rest] = name.split(" ");
    const client = clients.find((c) => c.id === clientId);
    const inactive = id === "ct_kestrel_1";
    return {
      id, clientId, name, role, email: `${slug(first)}.${slug(rest.join(""))}@${domainOf(clientId)}`,
      phone: `+1 (555) 01${pad2(10 + i)}`, source, ownerId, status: inactive ? "Inactive" : "Active",
      isPrimary, createdAt: client ? client.since : d(-60),
    };
  });

  /* ------------------------------------------------------------- Campaigns */
  interface CampaignDef {
    id: ID; name: string; clientId: ID | null; channel: Channel; budget: number; spend: number;
    startOff: number; endOff: number; status: CampaignStatus; ownerId: ID; impressions: number;
    clicks: number; leads: number; b2b: boolean; value: [number, number]; objective: string;
  }
  const campaignDefs: CampaignDef[] = [
    { id: "cmp_roast", name: "Spring Roast Launch", clientId: "c_harbor", channel: "Paid Social", budget: 18000, spend: 14250, startOff: -75, endOff: 15, status: "Active", ownerId: "u_daniel", impressions: 1420000, clicks: 31800, leads: 12, b2b: false, value: [180, 900], objective: "Drive subscription sign-ups for the new single-origin line." },
    { id: "cmp_alder_search", name: "New Patient Search", clientId: "c_alder", channel: "Paid Search", budget: 24000, spend: 19480, startOff: -95, endOff: 25, status: "Active", ownerId: "u_daniel", impressions: 610000, clicks: 22400, leads: 14, b2b: false, value: [400, 3200], objective: "Book new-patient consultations across all four clinics." },
    { id: "cmp_solar_webinar", name: "Rooftop Solar Webinar Series", clientId: "c_brightwell", channel: "Events", budget: 15000, spend: 11200, startOff: -60, endOff: 10, status: "Active", ownerId: "u_ava", impressions: 190000, clicks: 6900, leads: 10, b2b: true, value: [4000, 18000], objective: "Fill the sales team's calendar with qualified site surveys." },
    { id: "cmp_fernhill_email", name: "Autumn Sale Email Flow", clientId: "c_fernhill", channel: "Email", budget: 6000, spend: 4650, startOff: -45, endOff: -5, status: "Completed", ownerId: "u_ava", impressions: 420000, clicks: 29400, leads: 9, b2b: false, value: [300, 2400], objective: "Win back lapsed customers ahead of the autumn catalogue." },
    { id: "cmp_meridian_seo", name: "Thought Leadership Hub", clientId: "c_meridian", channel: "Content & SEO", budget: 12000, spend: 7600, startOff: -110, endOff: 40, status: "Active", ownerId: "u_ava", impressions: 880000, clicks: 24100, leads: 8, b2b: true, value: [6000, 30000], objective: "Rank for commercial-contract searches and capture enquiries." },
    { id: "cmp_atlas_install", name: "App Install Push", clientId: "c_pocket", channel: "Paid Social", budget: 30000, spend: 27940, startOff: -100, endOff: -8, status: "Completed", ownerId: "u_daniel", impressions: 3900000, clicks: 88000, leads: 16, b2b: false, value: [20, 150], objective: "Grow trial sign-ups at a lower cost per install." },
    { id: "cmp_tide_jan", name: "January Reset Membership Drive", clientId: "c_tidewater", channel: "Paid Social", budget: 8000, spend: 7800, startOff: -150, endOff: -110, status: "Completed", ownerId: "u_ava", impressions: 940000, clicks: 17600, leads: 8, b2b: false, value: [300, 1200], objective: "Sell founding memberships in the first weeks of the year." },
    { id: "cmp_volt_creator", name: "Creator Rides Collab", clientId: "c_volt", channel: "Influencer", budget: 20000, spend: 9100, startOff: -30, endOff: 50, status: "Active", ownerId: "u_maya", impressions: 1150000, clicks: 26500, leads: 7, b2b: false, value: [900, 4200], objective: "Build pre-launch demand with commuter and trail creators." },
    { id: "cmp_juniper_search", name: "Direct Booking Search", clientId: "c_juniper", channel: "Paid Search", budget: 28000, spend: 13350, startOff: -50, endOff: 40, status: "Active", ownerId: "u_daniel", impressions: 740000, clicks: 29800, leads: 11, b2b: false, value: [600, 5200], objective: "Shift bookings from travel sites to the hotels' own website." },
    { id: "cmp_juniper_retreats", name: "Winter Corporate Retreats Outreach", clientId: "c_juniper", channel: "Email", budget: 5000, spend: 0, startOff: 10, endOff: 60, status: "Planned", ownerId: "u_maya", impressions: 0, clicks: 0, leads: 0, b2b: true, value: [8000, 40000], objective: "Fill midweek winter rooms with corporate retreat bookings." },
    { id: "cmp_fernhill_retarget", name: "Spring Retargeting", clientId: "c_fernhill", channel: "Display", budget: 9000, spend: 3100, startOff: -25, endOff: 30, status: "Paused", ownerId: "u_daniel", impressions: 1050000, clicks: 5100, leads: 4, b2b: false, value: [300, 2400], objective: "Bring catalogue browsers back to the checkout." },
    { id: "cmp_nl_newsletter", name: "Northlight Insights Newsletter", clientId: null, channel: "Email", budget: 3000, spend: 2150, startOff: -140, endOff: 30, status: "Active", ownerId: "u_ava", impressions: 96000, clicks: 5800, leads: 9, b2b: true, value: [6000, 40000], objective: "Keep the agency's name in front of marketing leads." },
    { id: "cmp_nl_linkedin", name: "LinkedIn Case Study Ads", clientId: null, channel: "Paid Social", budget: 9000, spend: 6420, startOff: -70, endOff: 20, status: "Active", ownerId: "u_priya", impressions: 410000, clicks: 8300, leads: 8, b2b: true, value: [8000, 55000], objective: "Promote the Alder and Tidewater case studies to similar businesses." },
    { id: "cmp_nl_summit", name: "Retail Growth Breakfast", clientId: null, channel: "Events", budget: 7500, spend: 7350, startOff: -40, endOff: -20, status: "Completed", ownerId: "u_priya", impressions: 22000, clicks: 1900, leads: 7, b2b: true, value: [8000, 45000], objective: "Meet 40 retail marketing leads over breakfast." },
  ];
  const campaigns: Campaign[] = campaignDefs.map((c) => ({
    id: c.id, name: c.name, clientId: c.clientId, channel: c.channel, budget: c.budget, spend: c.spend,
    startDate: d(c.startOff), endDate: d(c.endOff), status: c.status, ownerId: c.ownerId,
    impressions: c.impressions, clicks: c.clicks, objective: c.objective,
  }));

  /* ----------------------------------------------------------------- Leads */
  const leads: Lead[] = [];
  const pickStatus = (maturity: number): LeadStatus => {
    const weights: Array<[LeadStatus, number]> = [
      ["New", 0.22 * (1 - maturity) + 0.04],
      ["Contacted", 0.18],
      ["Qualified", 0.17],
      ["Nurturing", 0.12],
      ["Unqualified", 0.14],
      ["Converted", 0.09 + 0.1 * maturity],
    ];
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    let r = rand() * total;
    for (const [status, w] of weights) {
      r -= w;
      if (r <= 0) return status;
    }
    return "Contacted";
  };
  for (const c of campaignDefs) {
    for (let i = 0; i < c.leads; i++) {
      const first = pick(FIRST_NAMES);
      const last = pick(LAST_NAMES);
      const company = c.b2b ? pick(COMPANIES) : "";
      const span = Math.max(1, Math.min(c.endOff, -1) - c.startOff);
      const createdOff = c.startOff + Math.floor(rand() * span);
      const maturity = Math.min(1, Math.max(0, (-c.startOff - 0) / 110));
      leads.push({
        id: `l_${c.id.replace("cmp_", "")}_${i + 1}`,
        name: `${first} ${last}`,
        company,
        role: c.b2b ? pick(ROLES) : "",
        email: `${slug(first)}.${slug(last)}@${c.b2b ? `${slug(company)}.example` : "mail.example"}`,
        phone: `+1 (555) 02${pad2(between(0, 99))}`,
        source: CHANNEL_LEAD_SOURCE[c.channel],
        status: pickStatus(maturity),
        ownerId: c.clientId ? c.ownerId : pick(["u_priya", "u_maya", "u_ava"]),
        campaignId: c.id,
        clientId: c.clientId,
        createdAt: d(createdOff),
        estimatedValue: Math.round(between(c.value[0], c.value[1]) / 50) * 50,
      });
    }
  }
  // Agency prospects that did not come from a campaign, plus the three that became deals.
  const prospect = (
    id: ID, name: string, company: string, role: string, source: LeadSource, status: LeadStatus,
    ownerId: ID, campaignId: ID | null, createdOff: number, value: number,
  ): Lead => {
    const [first, ...rest] = name.split(" ");
    return {
      id, name, company, role, email: `${slug(first)}.${slug(rest.join(""))}@${slug(company)}.example`,
      phone: `+1 (555) 03${pad2(between(0, 99))}`, source, status, ownerId, campaignId, clientId: null,
      createdAt: d(createdOff), estimatedValue: value,
    };
  };
  leads.push(
    prospect("l_larkspur", "Victoria Chandler", "Larkspur Wealth Advisors", "Managing Director", "Referral", "Qualified", "u_priya", null, -26, 54000),
    prospect("l_orchard", "Bianca Rossi", "Orchard Lane Bakery Group", "Operations Director", "Email", "Qualified", "u_ava", "cmp_nl_newsletter", -9, 28800),
    prospect("l_sable", "Felix Adeyemi", "Sable & Stone Architects", "Principal", "Event", "Qualified", "u_priya", "cmp_nl_summit", -33, 41500),
    prospect("l_ref_1", "Gwen Halloran", "Halloran & Finch Optometry", "Practice Owner", "Referral", "Contacted", "u_priya", null, -5, 18000),
    prospect("l_out_1", "Rafael Montoya", "Montoya Custom Builders", "Founder", "Outbound", "Contacted", "u_priya", null, -12, 22000),
    prospect("l_out_2", "Alicia Brandt", "Brandt Family Dentistry", "Office Manager", "Outbound", "Nurturing", "u_maya", null, -48, 15000),
    prospect("l_web_1", "Kenji Watanabe", "Watanabe Ramen House", "Owner", "Website", "New", "u_ava", null, -2, 9500),
    prospect("l_web_2", "Priscilla Odum", "Odum Legal Group", "Partner", "Website", "New", "u_priya", null, -1, 26000),
    prospect("l_out_3", "Stefan Kruger", "Kruger Cycles", "Owner", "Outbound", "Unqualified", "u_priya", null, -61, 7000),
  );

  /* --------------------------------------------------------- Opportunities */
  type OppDef = [ID, string, ID, ID | null, ID | null, ID | null, number, Stage, number, ID, number, number | null, string];
  const oppDefs: OppDef[] = [
    // id, name, client, contact, campaign, lead, value, stage, expectedCloseOffset, owner, createdOffset, closedOffset, lostReason
    ["opp_juniper_retreat", "Corporate retreat campaign package", "c_juniper", "ct_juniper_1", "cmp_juniper_retreats", null, 38000, "Proposal", 21, "u_maya", -18, null, ""],
    ["opp_brightwell_expand", "Commercial solar lead-gen expansion", "c_brightwell", "ct_brightwell_1", "cmp_solar_webinar", null, 62000, "Negotiation", 12, "u_priya", -40, null, ""],
    ["opp_larkspur", "Brand refresh and paid search launch", "c_larkspur", "ct_larkspur_1", "cmp_nl_linkedin", "l_larkspur", 54000, "Qualified", 35, "u_priya", -22, null, ""],
    ["opp_orchard", "Local SEO and social retainer", "c_orchard", "ct_orchard_1", "cmp_nl_newsletter", "l_orchard", 28800, "New", 45, "u_ava", -6, null, ""],
    ["opp_sable", "Website and lead capture build", "c_sable", "ct_sable_1", "cmp_nl_summit", "l_sable", 41500, "Proposal", 18, "u_priya", -30, null, ""],
    ["opp_harbor_sub", "Subscription landing pages", "c_harbor", "ct_harbor_1", null, null, 16500, "Qualified", 28, "u_maya", -12, null, ""],
    ["opp_alder_multi", "Second location launch", "c_alder", "ct_alder_1", null, null, 33000, "Negotiation", 9, "u_daniel", -35, null, ""],
    ["opp_pocket_retain", "Retention email programme", "c_pocket", "ct_pocket_1", null, null, 21000, "New", 40, "u_daniel", -4, null, ""],
    ["opp_fernhill_holiday", "Holiday campaign bundle", "c_fernhill", "ct_fernhill_1", null, null, 19500, "Proposal", 16, "u_maya", -20, null, ""],
    ["opp_meridian_audit", "Annual content audit", "c_meridian", "ct_meridian_1", null, null, 9800, "New", 30, "u_ava", -3, null, ""],
    ["opp_volt_launch", "Product launch video series", "c_volt", "ct_volt_1", null, null, 47000, "Qualified", 33, "u_priya", -14, null, ""],
    ["opp_tidewater_app", "Member app promo creative", "c_tidewater", "ct_tidewater_1", "cmp_nl_newsletter", null, 18500, "Won", -34, "u_priya", -70, -34, ""],
    ["opp_alder_rebrand", "Practice rebrand and website", "c_alder", "ct_alder_1", null, null, 36000, "Won", -62, "u_daniel", -110, -62, ""],
    ["opp_brightwell_webinar", "Webinar series production", "c_brightwell", "ct_brightwell_1", "cmp_nl_newsletter", null, 24000, "Won", -78, "u_priya", -105, -78, ""],
    ["opp_juniper_retainer", "Direct booking programme (6 months)", "c_juniper", "ct_juniper_1", "cmp_nl_linkedin", null, 63000, "Won", -52, "u_maya", -66, -52, ""],
    ["opp_volt_series", "Creator launch assets", "c_volt", "ct_volt_1", "cmp_nl_summit", null, 27500, "Won", -18, "u_priya", -38, -18, ""],
    ["opp_kestrel_winback", "Win-back social campaign", "c_kestrel", "ct_kestrel_1", null, null, 15000, "Lost", -25, "u_priya", -60, -25, "Budget frozen until next fiscal year."],
    ["opp_meridian_video", "Video testimonials", "c_meridian", "ct_meridian_2", null, null, 12500, "Lost", -40, "u_ava", -75, -40, "Chose to produce video in-house."],
  ];
  const opportunities: Opportunity[] = oppDefs.map(
    ([id, name, clientId, contactId, campaignId, leadId, value, stage, closeOff, ownerId, createdOff, closedOff, lostReason]) => ({
      id, name, clientId, contactId, campaignId, leadId, value, stage, expectedClose: d(closeOff),
      ownerId, createdAt: d(createdOff), closedAt: closedOff === null ? null : d(closedOff), lostReason,
    }),
  );

  /* -------------------------------------------------------------- Projects */
  type ProjectDef = [ID, string, ID | null, ProjectStatus, number, number, number, ID];
  const projectDefs: ProjectDef[] = [
    ["p_alder_rebrand", "Alder rebrand and website", "c_alder", "Completed", 28000, -105, -45, "u_daniel"],
    ["p_tide_creative", "Member app promo creative", "c_tidewater", "Completed", 14000, -65, -20, "u_ava"],
    ["p_solar_webinar", "Webinar series production", "c_brightwell", "Completed", 17000, -75, -30, "u_ava"],
    ["p_fernhill_catalog", "Autumn catalogue shoot", "c_fernhill", "Completed", 9000, -70, -40, "u_maya"],
    ["p_juniper_program", "Direct booking programme", "c_juniper", "Active", 45000, -50, 130, "u_maya"],
    ["p_volt_series", "Creator launch assets", "c_volt", "Active", 20000, -15, 45, "u_priya"],
    ["p_nl_site", "Northlight website refresh", null, "Active", 6000, -30, 20, "u_ava"],
  ];
  const projects: Project[] = projectDefs.map(([id, name, clientId, status, budget, s, e, ownerId]) => ({
    id, name, clientId, status, budget, startDate: d(s), endDate: d(e), ownerId,
  }));

  /* -------------------------------------------------------------- Invoices */
  type DraftInvoice = Omit<Invoice, "number">;
  const draftInvoices: DraftInvoice[] = [];
  const retainerClients: Array<{ key: string; id: ID; amount: number; net: number }> = [
    { key: "harbor", id: "c_harbor", amount: 6500, net: 14 },
    { key: "alder", id: "c_alder", amount: 8200, net: 14 },
    { key: "brightwell", id: "c_brightwell", amount: 9500, net: 14 },
    { key: "meridian", id: "c_meridian", amount: 5500, net: 14 },
    { key: "pocket", id: "c_pocket", amount: 7200, net: 14 },
    { key: "juniper", id: "c_juniper", amount: 10500, net: 30 },
  ];
  const months = ["March", "April", "May", "June"];
  for (const rc of retainerClients) {
    [-3, -2, -1, 0].forEach((i, idx) => {
      let issueOff = i * 30 - 4;
      if (i === 0 && rc.key === "brightwell") issueOff = 0; // this month's brightwell invoice is still a draft
      const dueOff = issueOff + rc.net;
      let status: InvoiceStatus = "Sent";
      let paidOff: number | null = null;
      if (i <= -2) {
        status = "Paid";
        paidOff = Math.min(-1, dueOff + between(-4, 3));
      } else if (i === -1) {
        if (rc.key === "pocket" || rc.key === "meridian") status = "Sent"; // overdue
        else {
          status = "Paid";
          paidOff = Math.min(-1, dueOff + between(-3, 2));
        }
      } else if (rc.key === "brightwell") {
        status = "Draft";
      }
      draftInvoices.push({
        id: `inv_${rc.key}_${i < 0 ? `m${-i}` : `p${i}`}`,
        clientId: rc.id, opportunityId: null, projectId: rc.key === "juniper" ? "p_juniper_program" : null,
        description: `Monthly retainer, ${months[idx]}`, amount: rc.amount,
        issueDate: d(issueOff), dueDate: d(dueOff), paidDate: paidOff === null ? null : d(paidOff), status,
      });
    });
  }
  const projectInvoice = (
    id: ID, clientId: ID, opportunityId: ID, projectId: ID | null, description: string, amount: number,
    issueOff: number, dueOff: number, paidOff: number | null,
  ): DraftInvoice => ({
    id, clientId, opportunityId, projectId, description, amount, issueDate: d(issueOff), dueDate: d(dueOff),
    paidDate: paidOff === null ? null : d(paidOff), status: paidOff === null ? "Sent" : "Paid",
  });
  draftInvoices.push(
    projectInvoice("inv_alder_dep", "c_alder", "opp_alder_rebrand", "p_alder_rebrand", "Rebrand and website, 50% deposit", 18000, -100, -86, -88),
    projectInvoice("inv_alder_fin", "c_alder", "opp_alder_rebrand", "p_alder_rebrand", "Rebrand and website, final payment", 18000, -48, -34, -36),
    projectInvoice("inv_solar_web", "c_brightwell", "opp_brightwell_webinar", "p_solar_webinar", "Webinar series production", 24000, -70, -56, -52),
    projectInvoice("inv_tide_app", "c_tidewater", "opp_tidewater_app", "p_tide_creative", "Member app promo creative", 18500, -30, -16, -14),
    projectInvoice("inv_juniper_onb", "c_juniper", "opp_juniper_retainer", "p_juniper_program", "Programme onboarding fee", 12600, -50, -36, -33),
    projectInvoice("inv_volt_dep", "c_volt", "opp_volt_series", "p_volt_series", "Creator launch assets, 50% deposit", 13750, -14, 1, null),
  );
  draftInvoices.sort((a, b) => (a.issueDate === b.issueDate ? a.id.localeCompare(b.id) : a.issueDate.localeCompare(b.issueDate)));
  const invoices = draftInvoices.map((inv, i) => ({ ...inv, number: `INV-${1040 + i}` })) as Invoice[];

  /* -------------------------------------------------------------- Expenses */
  const expenses: Expense[] = [];
  let expenseCount = 0;
  const addExpense = (
    description: string, category: ExpenseCategory, amount: number, dateISO: ISODate, vendor: string,
    campaignId: ID | null, projectId: ID | null,
  ) => {
    expenseCount += 1;
    expenses.push({ id: `exp_${expenseCount}`, description, category, amount, date: dateISO, vendor, campaignId, projectId });
  };
  const campaignVendor: Record<ExpenseCategory, string> = {
    "Media spend": "Ad network charges",
    Software: "Email platform",
    Production: "Content freelancers",
    Events: "Venue and catering",
    Freelancers: "Creator payments",
    Travel: "Travel",
    Office: "Office",
    Other: "Other",
  };
  for (const c of campaignDefs) {
    if (c.spend <= 0) continue;
    const category = CHANNEL_EXPENSE_CATEGORY[c.channel];
    const shares = c.spend > 8000 ? [0.35, 0.4, 0.25] : [0.5, 0.5];
    const end = Math.min(c.endOff, -1);
    let allocated = 0;
    shares.forEach((share, k) => {
      const isLast = k === shares.length - 1;
      const amount = isLast ? c.spend - allocated : Math.round((c.spend * share) / 10) * 10;
      allocated += amount;
      const when = c.startOff + Math.round(((k + 0.5) / shares.length) * (end - c.startOff));
      addExpense(`${campaignVendor[category]}, ${c.name}`, category, amount, d(Math.min(when, -1)), campaignVendor[category], c.id, null);
    });
  }
  for (let i = -5; i <= 0; i++) {
    addExpense("Design, analytics and project tools", "Software", 1260, d(i * 30 - 3), "Software subscriptions", null, null);
    addExpense("Coworking membership", "Office", 1450, d(i * 30 - 2), "Coworking space", null, null);
  }
  addExpense("Bookkeeping and accountancy", "Other", 620, d(-118), "Accountancy firm", null, null);
  addExpense("Bookkeeping and accountancy", "Other", 620, d(-28), "Accountancy firm", null, null);
  addExpense("Freelance designer, rebrand", "Freelancers", 6200, d(-90), "Freelance designer", null, "p_alder_rebrand");
  addExpense("Freelance developer, website build", "Freelancers", 3400, d(-60), "Freelance developer", null, "p_alder_rebrand");
  addExpense("Photography and video", "Production", 4300, d(-75), "Production studio", null, "p_alder_rebrand");
  addExpense("Webinar producer", "Freelancers", 4800, d(-55), "Freelance producer", null, "p_solar_webinar");
  addExpense("Animation freelancer", "Freelancers", 3100, d(-40), "Freelance animator", null, "p_tide_creative");
  addExpense("Photographer, catalogue shoot", "Freelancers", 2900, d(-52), "Freelance photographer", null, "p_fernhill_catalog");
  addExpense("Studio hire, catalogue shoot", "Production", 1800, d(-50), "Studio hire", null, "p_fernhill_catalog");
  addExpense("Content strategist", "Freelancers", 5500, d(-30), "Freelance strategist", null, "p_juniper_program");
  addExpense("Client workshop travel", "Travel", 880, d(-44), "Travel", null, "p_juniper_program");
  addExpense("Location filming", "Production", 3200, d(-9), "Location hire", null, "p_volt_series");
  addExpense("Video editor", "Freelancers", 3800, d(-10), "Freelance editor", null, "p_volt_series");
  addExpense("Industry conference travel", "Travel", 1240, d(-65), "Travel", null, null);
  addExpense("Website hosting and design tools", "Software", 900, d(-14), "Software subscriptions", null, "p_nl_site");
  expenses.sort((a, b) => b.date.localeCompare(a.date));

  /* ----------------------------------------------------------------- Tasks */
  const taskDefs: Array<[string, Priority, number, ID, Partial<Task>]> = [
    ["Send revised proposal to Juniper Bay", "High", 2, "u_maya", { clientId: "c_juniper", opportunityId: "opp_juniper_retreat" }],
    ["Chase overdue invoice, Pocket Atlas", "Urgent", -2, "u_tomas", { clientId: "c_pocket", invoiceId: "inv_pocket_m1" }],
    ["Chase overdue invoice, Meridian Law", "High", -1, "u_tomas", { clientId: "c_meridian", invoiceId: "inv_meridian_m1" }],
    ["Review Alder search term report", "Medium", 0, "u_daniel", { clientId: "c_alder", campaignId: "cmp_alder_search" }],
    ["Prepare Brightwell negotiation terms", "High", 1, "u_priya", { clientId: "c_brightwell", opportunityId: "opp_brightwell_expand" }],
    ["Book photographer for Fernhill holiday shoot", "Medium", 6, "u_ava", { clientId: "c_fernhill" }],
    ["Draft Q4 content calendar for Meridian", "Medium", 9, "u_ava", { clientId: "c_meridian", campaignId: "cmp_meridian_seo" }],
    ["Qualification call with Larkspur Wealth", "High", 3, "u_priya", { clientId: "c_larkspur", leadId: "l_larkspur", opportunityId: "opp_larkspur" }],
    ["Pause weak Fernhill retargeting ad sets", "Low", 4, "u_daniel", { clientId: "c_fernhill", campaignId: "cmp_fernhill_retarget" }],
    ["Send monthly report to Harbor & Pine", "Medium", 5, "u_maya", { clientId: "c_harbor", campaignId: "cmp_roast" }],
    ["Reconcile ad network charges", "Medium", 7, "u_tomas", {}],
    ["Add Tidewater results to the case study", "Low", 14, "u_ava", { clientId: "c_tidewater" }],
    ["Issue Brightwell invoice for this month", "High", 1, "u_tomas", { clientId: "c_brightwell", invoiceId: "inv_brightwell_p0" }],
    ["Follow up with Retail Growth Breakfast attendees", "Medium", -4, "u_priya", { campaignId: "cmp_nl_summit" }],
    ["Set up tracking links for Juniper winter campaign", "Medium", 8, "u_daniel", { clientId: "c_juniper", campaignId: "cmp_juniper_retreats" }],
    ["Kick-off call with Volt Cycle", "Medium", -12, "u_maya", { clientId: "c_volt", opportunityId: "opp_volt_series" }],
    ["Send Alder 30-day performance deck", "High", -7, "u_daniel", { clientId: "c_alder", campaignId: "cmp_alder_search" }],
    ["Renew coworking membership", "Low", -9, "u_tomas", {}],
  ];
  const doneTitles = new Set(["Kick-off call with Volt Cycle", "Send Alder 30-day performance deck", "Renew coworking membership"]);
  const tasks: Task[] = taskDefs.map(([title, priority, dueOff, ownerId, links], i) => ({
    id: `t_${i + 1}`, title, priority, dueDate: d(dueOff), ownerId,
    done: doneTitles.has(title), doneAt: doneTitles.has(title) ? d(dueOff) : null,
    clientId: null, campaignId: null, opportunityId: null, invoiceId: null, leadId: null,
    ...links,
  }));

  /* ----------------------------------------------------------------- Notes */
  const notes: Note[] = [];
  const addNote = (parentType: NoteParent, parentId: ID, body: string, authorId: ID, off: number, hour = 10) => {
    notes.push({ id: `n_${notes.length + 1}`, parentType, parentId, body, authorId, createdAt: dt(off, hour, 15) });
  };
  addNote("client", "c_juniper", "Marcus wants the retreat package priced per property, not as one fee. Corporate bookings are mostly midweek, November to February.", "u_maya", -16, 11);
  addNote("client", "c_juniper", "Onboarding call went well. They want a monthly performance review with the general managers, not just Marcus.", "u_maya", -48, 15);
  addNote("client", "c_brightwell", "Nora is under pressure to show cost per qualified survey. Keep reporting focused on booked surveys, not raw leads.", "u_priya", -33, 9);
  addNote("client", "c_alder", "Second clinic opens in the autumn. Samir would like to start search ads six weeks before the doors open.", "u_daniel", -21, 14);
  addNote("client", "c_pocket", "Theo prefers a short written update on Mondays instead of a call. Invoices go to finance@pocketatlas.example.", "u_daniel", -40, 10);
  addNote("client", "c_larkspur", "Referred by Gregory Lane at Meridian. Compliance review slows down any copy changes, so build extra time into timelines.", "u_priya", -25, 16);
  addNote("campaign", "cmp_roast", "Carousel creative is beating the single-image ads by roughly 30% on cost per lead. Shift more budget there next week.", "u_daniel", -9, 11);
  addNote("campaign", "cmp_alder_search", "Brand terms are cheap but flat. Most growth is coming from emergency and cosmetic dentistry searches.", "u_daniel", -14, 10);
  addNote("campaign", "cmp_solar_webinar", "Session 3 had the best attendance. Tuesday evenings work better than lunchtime slots.", "u_ava", -12, 13);
  addNote("campaign", "cmp_fernhill_retarget", "Paused while Fernhill finalises spring stock levels. Resume once the catalogue is live.", "u_daniel", -8, 9);
  addNote("campaign", "cmp_nl_summit", "34 of 40 registered attendees turned up. Two retailers asked for proposals the same week.", "u_priya", -20, 17);
  addNote("campaign", "cmp_meridian_seo", "Contract-review explainer is now on page one for two target phrases. Next: a checklist download to capture emails.", "u_ava", -6, 12);
  addNote("opportunity", "opp_brightwell_expand", "They accepted the scope but want a 90-day opt-out clause. Priya to confirm with finance before replying.", "u_priya", -5, 10);
  addNote("opportunity", "opp_alder_multi", "Verbal yes on budget. Waiting for the practice manager to confirm the opening date.", "u_daniel", -4, 15);
  addNote("opportunity", "opp_sable", "Proposal sent with two website options. Felix is leaning towards the larger build with case study pages.", "u_priya", -8, 11);
  addNote("opportunity", "opp_kestrel_winback", "Owen was open to it but the budget is frozen. Check back in January.", "u_priya", -25, 16);
  addNote("lead", "l_larkspur", "Referral from Meridian. Wants to replace an outdated site and start local search ads.", "u_priya", -26, 10);
  addNote("lead", "l_sable", "Met at the Retail Growth Breakfast. Needs a new website and enquiry form before the spring project season.", "u_priya", -33, 12);
  addNote("lead", "l_out_2", "Not ready until the practice changes hands next quarter. Re-engage in September.", "u_maya", -40, 14);
  addNote("contact", "ct_juniper_1", "Prefers email over calls and replies in the evening.", "u_maya", -44, 9);
  addNote("contact", "ct_brightwell_1", "Reports to the CEO monthly. Always send the summary page first.", "u_priya", -30, 10);
  addNote("invoice", "inv_pocket_m1", "Reminder sent. Theo says finance will pay in the next run.", "u_tomas", -12, 9);

  /* ------------------------------------------------------------ Activities */
  const activities: Activity[] = [];
  const addActivity = (
    kind: ActivityKind, summary: string, off: number, hour: number, actorId: ID,
    links: Partial<Pick<Activity, "clientId" | "campaignId" | "leadId" | "opportunityId" | "invoiceId">> = {},
  ) => {
    activities.push({
      id: `a_${activities.length + 1}`, kind, summary, at: dt(off, hour, (activities.length * 7) % 60), actorId,
      clientId: null, campaignId: null, leadId: null, opportunityId: null, invoiceId: null, ...links,
    });
  };
  addActivity("call", "Call with Marcus Albright about the corporate retreat package", -16, 11, "u_maya", { clientId: "c_juniper", opportunityId: "opp_juniper_retreat" });
  addActivity("stage", "Moved \"Corporate retreat campaign package\" to Proposal", -8, 14, "u_maya", { clientId: "c_juniper", opportunityId: "opp_juniper_retreat" });
  addActivity("stage", "Moved \"Commercial solar lead-gen expansion\" to Negotiation", -6, 10, "u_priya", { clientId: "c_brightwell", opportunityId: "opp_brightwell_expand" });
  addActivity("email", "Sent the draft scope to Nora Whitfield", -5, 9, "u_priya", { clientId: "c_brightwell", opportunityId: "opp_brightwell_expand" });
  addActivity("meeting", "Quarterly review with Alder Dental leadership", -21, 14, "u_daniel", { clientId: "c_alder" });
  addActivity("stage", "Moved \"Second location launch\" to Negotiation", -7, 16, "u_daniel", { clientId: "c_alder", opportunityId: "opp_alder_multi" });
  addActivity("campaign", "Paused the Spring Retargeting campaign", -8, 9, "u_daniel", { clientId: "c_fernhill", campaignId: "cmp_fernhill_retarget" });
  addActivity("campaign", "Launched Creator Rides Collab", -30, 9, "u_maya", { clientId: "c_volt", campaignId: "cmp_volt_creator" });
  addActivity("invoice", "Sent invoice for Juniper Bay's monthly retainer", -4, 9, "u_tomas", { clientId: "c_juniper" });
  addActivity("invoice", "Sent a payment reminder to Pocket Atlas", -12, 9, "u_tomas", { clientId: "c_pocket", invoiceId: "inv_pocket_m1" });
  addActivity("invoice", "Sent a payment reminder to Meridian Law", -9, 9, "u_tomas", { clientId: "c_meridian", invoiceId: "inv_meridian_m1" });
  addActivity("invoice", "Received payment for Tidewater's member app creative", -14, 11, "u_tomas", { clientId: "c_tidewater" });
  addActivity("lead", "Qualified lead Victoria Chandler (Larkspur Wealth Advisors)", -20, 15, "u_priya", { clientId: null, leadId: "l_larkspur" });
  addActivity("lead", "New website enquiry from Priscilla Odum", -1, 16, "u_priya", { leadId: "l_web_2" });
  addActivity("lead", "New website enquiry from Kenji Watanabe", -2, 12, "u_ava", { leadId: "l_web_1" });
  addActivity("stage", "Won \"Creator launch assets\" for Volt Cycle", -18, 15, "u_priya", { clientId: "c_volt", opportunityId: "opp_volt_series" });
  addActivity("stage", "Won \"Member app promo creative\" for Tidewater", -34, 12, "u_priya", { clientId: "c_tidewater", opportunityId: "opp_tidewater_app" });
  addActivity("stage", "Lost \"Win-back social campaign\" with Kestrel Outdoor Gear", -25, 16, "u_priya", { clientId: "c_kestrel", opportunityId: "opp_kestrel_winback" });
  addActivity("stage", "Won \"Direct booking programme (6 months)\" for Juniper Bay", -52, 13, "u_maya", { clientId: "c_juniper", opportunityId: "opp_juniper_retainer" });
  addActivity("meeting", "Retail Growth Breakfast with 34 attendees", -30, 8, "u_priya", { campaignId: "cmp_nl_summit" });
  addActivity("email", "Sent the 30-day performance deck to Alder Dental", -7, 17, "u_daniel", { clientId: "c_alder", campaignId: "cmp_alder_search" });
  addActivity("task", "Completed \"Kick-off call with Volt Cycle\"", -12, 16, "u_maya", { clientId: "c_volt" });
  addActivity("client", "Added Orchard Lane Bakery Group as a prospect", -9, 10, "u_ava", { clientId: "c_orchard" });
  addActivity("client", "Added Sable & Stone Architects as a prospect", -33, 12, "u_priya", { clientId: "c_sable" });
  addActivity("expense", "Logged AED 3,200 location filming for Volt Cycle", -9, 18, "u_tomas", { clientId: "c_volt" });
  addActivity("call", "Intro call with Larkspur Wealth Advisors", -24, 11, "u_priya", { clientId: "c_larkspur", leadId: "l_larkspur" });
  addActivity("note", "Added a note on Spring Roast Launch", -9, 11, "u_daniel", { clientId: "c_harbor", campaignId: "cmp_roast" });
  addActivity("meeting", "Workshop with Harbor & Pine on the subscription journey", -18, 13, "u_maya", { clientId: "c_harbor" });
  activities.sort((a, b) => b.at.localeCompare(a.at));

  return {
    team, clients, contacts, campaigns, leads, opportunities, projects, invoices, expenses, tasks, notes, activities,
  };
}

export function emptyData(): CRMData {
  return {
    team: [], clients: [], contacts: [], campaigns: [], leads: [], opportunities: [], projects: [],
    invoices: [], expenses: [], tasks: [], notes: [], activities: [],
  };
}
