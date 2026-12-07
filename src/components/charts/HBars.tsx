import { safeDiv } from "@/lib/format";

export interface HBarItem {
  label: string;
  value: number;
  color: string;
  /** Text shown at the right of the row. */
  display: string;
  hint?: string;
}

/** Horizontal bars as plain HTML. Labels and values are always visible text. */
export function HBars({ items, emptyText = "Nothing to show yet", onSelect, selectedLabel }: { items: HBarItem[]; emptyText?: string; onSelect?: (label: string) => void; selectedLabel?: string | null }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (items.length === 0 || max === 0) {
    return <p className="py-6 text-center text-sm text-ink-500">{emptyText}</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li
          key={item.label}
          className={selectedLabel && selectedLabel !== item.label ? "opacity-35" : undefined}
          onClick={() => onSelect?.(item.label)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") onSelect?.(item.label);
          }}
          role={onSelect ? "button" : undefined}
          tabIndex={onSelect ? 0 : undefined}
          style={{ cursor: onSelect ? "pointer" : undefined }}
        >
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink-700">
              {item.label}
              {item.hint && <span className="ml-1.5 text-xs text-ink-400">{item.hint}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink">{item.display}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(2, safeDiv(item.value, max) * 100)}%`, backgroundColor: item.color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
