import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export const th = "whitespace-nowrap px-4 py-2.5 text-left text-xs font-medium text-ink-500";
export const thRight = "whitespace-nowrap px-4 py-2.5 text-right text-xs font-medium text-ink-500";
export const td = "px-4 py-3 align-middle text-sm text-ink-700";
export const tdRight = "px-4 py-3 text-right align-middle text-sm tabular-nums text-ink-700";

/** Scrolls sideways on small screens. Keyboard users can focus it to scroll. */
export function TableShell({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("overflow-x-auto rounded-lg border border-line bg-white", className)}
    >
      {children}
    </div>
  );
}
