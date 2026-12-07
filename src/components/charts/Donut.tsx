import { num, pct } from "@/lib/format";

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/** Ring chart with a legend that lists every value, so nothing depends on colour alone. */
export function Donut({
  slices,
  centerValue,
  centerLabel,
  format = num,
  emptyText = "No data yet",
  onSelect,
  selectedLabel,
}: {
  slices: DonutSlice[];
  centerValue?: string;
  centerLabel?: string;
  format?: (n: number) => string;
  emptyText?: string;
  onSelect?: (label: string) => void;
  selectedLabel?: string | null;
}) {
  const visible = slices.filter((s) => s.value > 0);
  const total = visible.reduce((sum, s) => sum + s.value, 0);
  const size = 140;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  if (total === 0) {
    return <p className="py-8 text-center text-sm text-ink-500">{emptyText}</p>;
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg className="chart-reveal" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {visible.map((s) => {
              const len = (s.value / total) * c;
              const circle = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  className={selectedLabel && selectedLabel !== s.label ? "opacity-35" : undefined}
                  onClick={() => onSelect?.(s.label)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") onSelect?.(s.label);
                  }}
                  role={onSelect ? "button" : undefined}
                  tabIndex={onSelect ? 0 : undefined}
                  style={{ cursor: onSelect ? "pointer" : undefined }}
                />
              );
              offset += len;
              return circle;
            })}
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-semibold tabular-nums text-ink">{centerValue ?? format(total)}</span>
          {centerLabel && <span className="text-xs text-ink-500">{centerLabel}</span>}
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5 text-sm">
        {visible.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <button
              type="button"
              className="inline-flex min-w-0 items-center gap-2 text-ink-700 hover:text-ink focus-visible:outline-2"
              onClick={() => onSelect?.(s.label)}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
              <span className="truncate">{s.label}</span>
            </button>
            <span className="shrink-0 tabular-nums text-ink-600">
              {format(s.value)} <span className="text-ink-400">({pct(s.value / total, 0)})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
