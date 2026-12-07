import type { ISODate } from "./types";

const toDate = (value: string) => new Date(value.includes("T") ? value : `${value}T12:00:00`);
export const todayISO = (): ISODate => new Date().toISOString().slice(0, 10);
export const nowISO = () => new Date().toISOString();
export const addDays = (iso: ISODate, days: number): ISODate => { const d = toDate(iso); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
export const diffDays = (a: ISODate, b: ISODate) => Math.round((toDate(a).getTime() - toDate(b).getTime()) / 86400000);
export const formatDate = (iso?: string | null) => iso ? toDate(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
export const formatShortDate = (iso?: string | null) => iso ? toDate(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—";
export const formatLongDate = formatDate;
export const formatDue = (iso: string, today = todayISO()) => { const d = diffDays(iso, today); if (d < 0) return `${Math.abs(d)}d overdue`; if (d === 0) return "Due today"; if (d === 1) return "Due tomorrow"; return `Due in ${d}d`; };
export const formatAgo = (iso: string, today = todayISO()) => { const d = diffDays(today, iso.slice(0, 10)); if (d <= 0) return "Today"; if (d === 1) return "Yesterday"; return `${d}d ago`; };
export const monthKey = (iso: string) => iso.slice(0, 7);
export const monthLabel = (key: string) => new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: "short" });
export const lastMonths = (end: ISODate, count: number) => Array.from({ length: count }, (_, i) => { const d = toDate(`${end.slice(0, 7)}-01`); d.setMonth(d.getMonth() - (count - 1 - i)); return d.toISOString().slice(0, 7); });
