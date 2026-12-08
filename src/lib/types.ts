export type ID = string;
export type ISODate = string;
export type Department = "marketing" | "sales" | "finance";
export type AccountRole = "super_admin" | "admin" | "department_head" | "employee";
export type AvatarTone = "violet" | "blue" | "green" | "ochre" | "slate";
export type Channel = "Paid Search" | "Paid Social" | "Email" | "Content & SEO" | "Events" | "Influencer" | "Display";
export type CampaignStatus = "Planned" | "Active" | "Paused" | "Completed";
export type ClientStatus = "Prospect" | "Active" | "Past";
export type LeadStatus = "New" | "Contacted" | "Qualified" | "Nurturing" | "Unqualified" | "Converted";
export type LeadSource = "Website" | "Referral" | "Paid Search" | "Paid Social" | "Email" | "Content & SEO" | "Event" | "Outbound" | "Influencer" | "Display";
export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Priority = "Low" | "Medium" | "High" | "Urgent";
export type ExpenseCategory = "Media spend" | "Software" | "Freelancers" | "Production" | "Events" | "Travel" | "Office" | "Other";
export type InvoiceStatus = "Draft" | "Sent" | "Paid";
export type InvoiceDisplayStatus = "Draft" | "Sent" | "Overdue" | "Paid";
export type ProjectStatus = "Planned" | "Active" | "Completed";
export type ActivityKind = string;
export type NoteParent = "client" | "campaign" | "lead" | "opportunity" | "contact" | "invoice";
export type ContactStatus = "Active" | "Inactive";

export interface TeamMember { id: ID; name: string; role: string; initials: string; tone: AvatarTone; [key: string]: any }
export interface Client { id: ID; name: string; industry: string; domain?: string; website?: string; city?: string; status: ClientStatus; ownerId: ID; since: ISODate; retainer?: number; description?: string; [key: string]: any }
export interface Contact { id: ID; clientId: ID; name: string; role?: string; email?: string; phone?: string; isPrimary?: boolean; [key: string]: any }
export interface Campaign { id: ID; name: string; clientId?: ID | null; channel: Channel; budget: number; spend: number; startDate: ISODate; endDate: ISODate; status: CampaignStatus; ownerId: ID; impressions: number; clicks: number; objective?: string; [key: string]: any }
export interface Lead { id: ID; name: string; clientId?: ID | null; campaignId?: ID | null; source: LeadSource; ownerId: ID; status: LeadStatus; createdAt: ISODate; estimatedValue: number; company?: string; email?: string; notes?: string; [key: string]: any }
export interface Opportunity { id: ID; name: string; clientId: ID; campaignId?: ID | null; ownerId: ID; stage: Stage; value: number; expectedClose: ISODate; closedAt?: ISODate | null; [key: string]: any }
export interface Invoice { id: ID; number: string; clientId: ID; projectId?: ID | null; amount: number; issueDate: ISODate; dueDate: ISODate; status: InvoiceStatus; description: string; paidDate?: ISODate | null; [key: string]: any }
export interface Expense { id: ID; date: ISODate; description: string; vendor?: string; category: ExpenseCategory; amount: number; campaignId?: ID | null; projectId?: ID | null; [key: string]: any }
export interface Project { id: ID; clientId: ID | null; name: string; startDate: ISODate; endDate: ISODate; budget: number; status: ProjectStatus; [key: string]: any }
export interface Task { id: ID; title: string; dueDate: ISODate; ownerId: ID; priority: Priority; done: boolean; clientId?: ID | null; campaignId?: ID | null; opportunityId?: ID | null; [key: string]: any }
export interface Note { id: ID; body: string; createdAt: string; authorId: ID; parentType: NoteParent; parentId: ID; [key: string]: any }
export interface Activity { id: ID; kind: ActivityKind; summary: string; at: string; createdAt?: string; actorId: ID; clientId?: ID | null; campaignId?: ID | null; leadId?: ID | null; opportunityId?: ID | null; invoiceId?: ID | null; [key: string]: any }
export interface CRMData { team: TeamMember[]; clients: Client[]; contacts: Contact[]; campaigns: Campaign[]; leads: Lead[]; opportunities: Opportunity[]; invoices: Invoice[]; expenses: Expense[]; projects: Project[]; tasks: Task[]; notes: Note[]; activities: Activity[]; [key: string]: any }
