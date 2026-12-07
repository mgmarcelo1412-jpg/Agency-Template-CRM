export const cn = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");
export const money = (value: number) => new Intl.NumberFormat(undefined, { style: "currency", currency: "AED", currencyDisplay: "code", maximumFractionDigits: 0 }).format(value || 0);
export const moneyCompact = (value: number) => value >= 1000000 ? `AED ${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `AED ${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : money(value);
export const num = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value || 0);
export const numCompact = (value: number) => value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : num(value);
export const pct = (value: number, digits = 1) => `${(value || 0).toFixed(digits)}%`;
export const safeDiv = (a: number, b: number) => b ? a / b : 0;
export const firstName = (name: string) => name.split(" ")[0];
