"use client";

import { COLORS } from "@/lib/constants";
import { moneyCompact } from "@/lib/format";
import { niceRange, useElementWidth } from "./useElementWidth";

export interface AreaDatum {
  label: string;
  value: number;
}

/** A single line with a soft fill underneath, used for running totals such as cash flow. */
export function AreaChart({
  data,
  color = COLORS.finance,
  height = 220,
  formatValue = moneyCompact,
  ariaLabel,
  onSelect,
  selectedLabel,
}: {
  data: AreaDatum[];
  color?: string;
  height?: number;
  formatValue?: (n: number) => string;
  ariaLabel: string;
  onSelect?: (label: string) => void;
  selectedLabel?: string | null;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const padL = 46;
  const padR = 12;
  const padT = 10;
  const padB = 24;
  const values = data.map((d) => d.value);
  const [lo, hi] = niceRange(Math.min(0, ...values), Math.max(0, ...values));
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const y = (v: number) => padT + innerH - ((v - lo) / (hi - lo)) * innerH;
  const x = (i: number) => padL + (innerW * (i + 0.5)) / Math.max(1, data.length);
  const ticks = [0, 1, 2, 3, 4].map((i) => lo + ((hi - lo) * i) / 4);
  const base = y(Math.min(Math.max(0, lo), hi));
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(" ");
  const area =
    data.length > 0
      ? `${line} L${x(data.length - 1).toFixed(1)} ${base.toFixed(1)} L${x(0).toFixed(1)} ${base.toFixed(1)} Z`
      : "";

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
          {area && <path d={area} fill={color} fillOpacity={0.12} />}
          {line && <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />}
          {data.map((d, i) => (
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
              <circle cx={x(i)} cy={y(d.value)} r={3.5} fill="#fff" stroke={color} strokeWidth={2}>
                <title>{`${d.label}: ${formatValue(d.value)}`}</title>
              </circle>
              <text x={x(i)} y={height - 6} textAnchor="middle" fontSize={11} fill={COLORS.axis}>
                {d.label}
              </text>
            </g>
          ))}
        </svg>
      )}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{formatValue(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
