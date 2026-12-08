import Link from "next/link";
import { useEffect, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import type { Tone } from "@/lib/constants";
import type { AvatarTone, ID } from "@/lib/types";
import { cn } from "@/lib/format";
import { Icon, type IconName } from "./icons";
import { useCRM } from "@/lib/store";

/* ------------------------------------------------------------------- Buttons */

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-700",
  secondary: "border border-line bg-white text-ink hover:bg-ink-50",
  ghost: "text-ink-600 hover:bg-ink-50 hover:text-ink",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
};
const BUTTON_SIZE: Record<Size, string> = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3.5 py-2 text-sm",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra?: string): string {
  return cn(BUTTON_BASE, BUTTON_VARIANT[variant], BUTTON_SIZE[size], extra);
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function IconButton({
  label,
  icon,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: IconName }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}

/* --------------------------------------------------------------------- Badge */

const BADGE_TONE: Record<Tone, string> = {
  neutral: "bg-ink-50 text-ink-600 ring-ink-200",
  slate: "bg-ink-100 text-ink-700 ring-ink-200",
  violet: "bg-mkt-50 text-mkt-700 ring-mkt-200",
  blue: "bg-sales-50 text-sales-700 ring-sales-200",
  green: "bg-fin-50 text-fin-700 ring-fin-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        BADGE_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------------- Card */

export function Card({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-line bg-white", className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-ink-500">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------- Avatar */

const AVATAR_TONE: Record<AvatarTone, string> = {
  violet: "bg-mkt-100 text-mkt-700",
  blue: "bg-sales-100 text-sales-700",
  green: "bg-fin-100 text-fin-700",
  ochre: "bg-ochre-100 text-ochre-700",
  slate: "bg-ink-100 text-ink-700",
};

export function Avatar({ initials, tone, className }: { initials: string; tone: AvatarTone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        AVATAR_TONE[tone],
        className,
      )}
    >
      {initials}
    </span>
  );
}

/** Avatar plus first name for a team member id. */
export function Owner({ id, full = false }: { id: ID | null | undefined; full?: boolean }) {
  const { userById } = useCRM();
  const user = id ? userById.get(id) : undefined;
  if (!user) return <span className="text-ink-400">Unassigned</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Avatar initials={user.initials} tone={user.tone} />
      <span>{full ? user.name : user.name.split(" ")[0]}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ Progress */

export function ProgressBar({
  value,
  max,
  color = "#5A3DD1",
  label,
}: {
  value: number;
  max: number;
  color?: string;
  label: string;
}) {
  const ratio = max > 0 ? value / max : 0;
  const width = Math.min(100, Math.max(0, ratio * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100"
    >
      <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: ratio > 1 ? "#C0392B" : color }} />
    </div>
  );
}

/* --------------------------------------------------------------- Empty state */

export function EmptyState({
  icon = "tag",
  title,
  description,
  action,
  compact = false,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "px-4 py-8" : "px-6 py-14")}>
      <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink-50 text-ink-500">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* --------------------------------------------------------------------- Stats */

export function Stat({ label, value, sub, valueClassName }: { label: string; value: ReactNode; sub?: ReactNode; valueClassName?: string }) {
  const text = typeof value === "string" || typeof value === "number" ? String(value) : "";
  const match = text.match(/^([^\d−-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);
  const target = match ? Number(match[2].replaceAll(",", "")) : null;
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (target === null || !Number.isFinite(target)) { setShown(text); return; }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setShown(text); return; }
    const start = performance.now();
    const duration = 550;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const valueNow = target * eased;
      const decimals = match?.[2].includes(".") ? match[2].split(".")[1].length : 0;
      const formatted = new Intl.NumberFormat(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(valueNow);
      setShown(`${match?.[1] ?? ""}${formatted}${match?.[3] ?? ""}`);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, target]);
  return <div className="min-w-0"><p className="text-xs font-medium text-ink-500">{label}</p><p className={cn("mt-1 truncate text-2xl font-semibold tabular-nums text-ink", valueClassName)}>{target === null ? value : shown}</p>{sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}</div>;
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

\n