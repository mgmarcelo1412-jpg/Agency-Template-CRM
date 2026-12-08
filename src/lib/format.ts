export const cn = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
let currencyCode = "AED";
export function setCurrencyCode(value: string) {
  if (/^[A-Z]{3}$/.test(value)) currencyCode = value;
}
export const money = (value: number) => `${currencyCode} ${numberFormat.format(value || 0)}`;
export const moneyCompact = (value: number) => value >= 1000000 ? `${currencyCode} ${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${currencyCode} ${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : money(value);
export const num = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value || 0);
export const numCompact = (value: number) => value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : num(value);
export const pct = (value: number, digits = 1) => `${(value || 0).toFixed(digits)}%`;
export const safeDiv = (a: number, b: number) => b ? a / b : 0;
export const firstName = (name: string) => name.split(" ")[0];
