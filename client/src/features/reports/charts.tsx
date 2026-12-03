import { useId } from "react";
import { cn } from "@/lib/cn";

export interface ChartPoint {
  label: string;
  value: number;
  detail?: string;
}

interface LineChartProps {
  points: ChartPoint[];
  color?: string;
  height?: number;
  maxValue?: number;
  suffix?: string;
  ariaLabel: string;
  className?: string;
}

/** Lightweight SVG line chart — no chart dependency, scales with its container. */
export function LineChart({
  points,
  color = "#6366f1",
  height = 180,
  maxValue,
  suffix = "",
  ariaLabel,
  className,
}: LineChartProps) {
  const gradientId = useId().replaceAll(":", "");
  const width = 720;
  const padding = { top: 14, right: 12, bottom: 24, left: 12 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const data = points.length > 0 ? points : [{ label: "", value: 0 }];
  const ceiling = Math.max(maxValue ?? 0, ...data.map((point) => point.value), 1);
  const step = data.length <= 1 ? 0 : plotWidth / (data.length - 1);

  const coordinates = data.map((point, index) => {
    const x = padding.left + index * step;
    const y = padding.top + plotHeight - (point.value / ceiling) * plotHeight;
    return { x, y, point };
  });
  const line = coordinates.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${padding.left},${padding.top + plotHeight} ${line} ${padding.left + plotWidth},${padding.top + plotHeight}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1={padding.left}
          x2={width - padding.right}
          y1={padding.top + plotHeight * ratio}
          y2={padding.top + plotHeight * ratio}
          className="stroke-slate-200 dark:stroke-white/10"
          strokeDasharray="4 6"
          strokeWidth="1"
        />
      ))}
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coordinates.map(({ x, y, point }, index) => (
        <g key={`${point.label}-${index}`}>
          <circle cx={x} cy={y} r="3" fill={color} className="opacity-90">
            <title>{`${point.label}: ${point.value}${suffix}`}</title>
          </circle>
        </g>
      ))}
      <text
        x={padding.left}
        y={height - 6}
        className="fill-slate-400 text-[10px]"
        textAnchor="start"
      >
        {data[0]?.label}
      </text>
      <text
        x={width - padding.right}
        y={height - 6}
        className="fill-slate-400 text-[10px]"
        textAnchor="end"
      >
        {data[data.length - 1]?.label}
      </text>
    </svg>
  );
}

export interface BarSeries {
  label: string;
  segments: Array<{ value: number; color: string; name: string }>;
}

interface StackedBarsProps {
  bars: BarSeries[];
  ariaLabel: string;
  maxValue?: number;
  className?: string;
}

/** Responsive stacked bar chart built from flex columns, with native tooltips. */
export function StackedBars({ bars, ariaLabel, maxValue, className }: StackedBarsProps) {
  const ceiling = Math.max(
    maxValue ?? 0,
    ...bars.map((bar) => bar.segments.reduce((total, segment) => total + segment.value, 0)),
    1,
  );

  return (
    <div className={cn("flex h-40 items-end gap-1.5 overflow-x-auto pb-1", className)}>
      <div className="sr-only">{ariaLabel}</div>
      {bars.map((bar) => {
        return (
          <div
            key={bar.label}
            className="group flex h-full min-w-[10px] flex-1 flex-col items-center justify-end gap-1"
            title={`${bar.label}: ${bar.segments
              .map((segment) => `${segment.value} ${segment.name}`)
              .join(", ")}`}
          >
            <div className="flex w-full flex-1 flex-col justify-end gap-px">
              {bar.segments.map((segment, index) => (
                <div
                  key={`${segment.name}-${index}`}
                  className="w-full rounded-[2px] transition-opacity group-hover:opacity-80"
                  style={{
                    backgroundColor: segment.color,
                    height: `${(segment.value / ceiling) * 100}%`,
                    minHeight: segment.value > 0 ? 2 : 0,
                  }}
                />
              ))}
            </div>
            <span className="max-w-full truncate text-[9px] text-slate-400">{bar.label}</span>
          </div>
        );
      })}
      {bars.length === 0 || ceiling === 0 ? (
        <p className="self-center text-xs text-slate-400">No activity in this range.</p>
      ) : null}
    </div>
  );
}

interface MeterRowProps {
  label: string;
  value: number;
  max: number;
  hint?: string;
  tone?: "brand" | "mint" | "amber" | "rose" | "violet";
}

const meterTones: Record<NonNullable<MeterRowProps["tone"]>, string> = {
  brand: "bg-brand-500",
  mint: "bg-emerald-500",
  amber: "bg-amber-400",
  rose: "bg-rose-500",
  violet: "bg-violet-500",
};

export function MeterRow({ label, value, max, hint, tone = "brand" }: MeterRowProps) {
  const ratio = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-semibold text-slate-700 dark:text-slate-200">{label}</span>
        <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
          {hint ?? `${value}/${max}`}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
        <div
          className={cn("h-full rounded-full transition-all duration-500", meterTones[tone])}
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  );
}
