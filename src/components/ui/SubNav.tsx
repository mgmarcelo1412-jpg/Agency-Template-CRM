"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";

const ACTIVE_TONE = {
  sales: "border-sales-500 text-sales-700",
  fin: "border-fin-500 text-fin-700",
  mkt: "border-mkt-500 text-mkt-700",
} as const;

export function SubNav({
  label,
  tone,
  items,
}: {
  label: string;
  tone: keyof typeof ACTIVE_TONE;
  items: Array<{ href: string; label: string }>;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="-mt-2 mb-6 overflow-x-auto border-b border-line">
      <ul className="flex min-w-max gap-1">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? ACTIVE_TONE[tone] : "border-transparent text-ink-500 hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
