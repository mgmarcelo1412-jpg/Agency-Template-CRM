"use client";

import { COLORS } from "@/lib/constants";
import { moneyCompact } from "@/lib/format";
import { niceRange, useElementWidth } from "./useElementWidth";

export interface BarSeries {
  name: string;
  color: string;
}
export interface BarDatum {
  label: string;
  values: number[];
}

/** Grouped vertical bars. Every bar has a tooltip and the data is repeated in a hidden table. */
export function BarChart({
  data,
  series,
  height = 240,
  formatValue = moneyCompact,
  ariaLabel,
  onSelect,
  selectedLabel,
}: {
  data: BarDatum[];
  series: BarSeries[];
  height?: number;
  formatValue?: (n: number) => string;
  ariaLabel: string;
  onSelect?: (label: string) => void;
  selectedLabel?: string | null;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const padL = 46;
  const padR = 8;
  const padT = 10;
  const padB = 24;
  const all = data.flatMap((d) => d.values);
  const [lo, hi] = niceRange(Math.min(0, ...all), Math.max(0, ...all));
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const y = (v: number) => padT + innerH - ((v - lo) / (hi - lo)) * innerH;
  const groupW = data.length > 0 ? innerW / data.length : 0;
  const gap = 3;
  const barW = Math.max(4, Math.min(26, (groupW * 0.72 - gap * (series.length - 1)) / series.length));
  const ticks = [0, 1, 2, 3, 4].map((i) => lo + ((hi - lo) * i) / 4);

  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg className="chart-reveal" width={width} height={height} role="img" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke={COLORS.grid} strokeWidth={1} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={COLORS.axis}>
                {formatValue(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const groupX = padL + i * groupW + (groupW - (barW * series.length + gap * (series.length - 1))) / 2;
            return (
              <g
                key={d.label}
                className={selectedLabel && selectedLabel !== d.label ? "opacity-35" : undefined}
                onClick={() => onSelect?.(d.label)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") onSelect?.(d.label);
                }}
                role={onSelect ? "button" : undefined}
                tabIndex={onSelect ? 0 : undefined}
                style={{ cursor: onSelect ? "pointer" : undefined }}
              >
                {d.values.map((v, s) => {
                  const top = y(Math.max(v, 0));
                  const bottom = y(Math.min(v, 0));
                  return (
                    <rect
                      key={series[s].name}
                      x={groupX + s * (barW + gap)}
                      y={top}
                      width={barW}
                      height={Math.max(0, bottom - top)}
                      rx={2}
                      fill={series[s].color}
                    >
                      <title>{`${d.label}, ${series[s].name}: ${formatValue(v)}`}</title>
                    </rect>
                  );
                })}
                <text x={padL + i * groupW + groupW / 2} y={height - 6} textAnchor="middle" fontSize={11} fill={COLORS.axis}>
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
        {series.map((s) => (
          <li key={s.name} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
            {s.name}
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              {d.values.map((v, i) => (
                <td key={series[i].name}>{formatValue(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
