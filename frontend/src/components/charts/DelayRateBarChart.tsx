import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { InfoTip } from "@/components/ui/info-tip";
import type { GlossaryTermKey } from "@/i18n/glossary.types";

export interface DelayRateDatum {
  label: string;
  rate: number;
  total?: number;
  delayed?: number;
  onTime?: number;
}

interface DelayRateBarChartProps {
  title: string;
  subtitle?: string;
  data: DelayRateDatum[];
  highThreshold?: number;
  valueSuffix?: string;
  maxValue?: number;
  height?: number;
  tooltipLabels: {
    total: string;
    delayed: string;
    onTime: string;
    rate: string;
  };
  helpTerm?: GlossaryTermKey;
  headerRight?: React.ReactNode;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: DelayRateDatum }>;
  valueSuffix: string;
  labels: DelayRateBarChartProps["tooltipLabels"];
}

function DelayTooltip({ active, payload, valueSuffix, labels }: CustomTooltipProps) {
  const item = active ? payload?.[0]?.payload : undefined;
  if (!item) return null;
  return (
    <div className="rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] px-3 py-2 text-xs text-[var(--foreground)]">
      <p className="font-bold">{item.label}</p>
      <p className="font-mono-data mt-1 font-semibold text-[var(--primary)]">
        {labels.rate}: {item.rate.toFixed(2)}
        {valueSuffix}
      </p>
      {item.total !== undefined ? (
        <div className="font-mono-data mt-1 space-y-0.5 text-[var(--muted-foreground)]">
          <p>
            {labels.total}: {item.total.toLocaleString()}
          </p>
          {item.delayed !== undefined && item.onTime !== undefined ? (
            <p>
              {labels.delayed}: {item.delayed.toLocaleString()} | {labels.onTime}:{" "}
              {item.onTime.toLocaleString()}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function DelayRateBarChart({
  title,
  subtitle,
  data,
  highThreshold = 80,
  valueSuffix = "%",
  maxValue = 100,
  height = 260,
  tooltipLabels,
  helpTerm,
  headerRight,
}: DelayRateBarChartProps) {
  return (
    <ChartContainer
      title={title}
      titleAddon={helpTerm ? <InfoTip term={helpTerm} /> : undefined}
      subtitle={subtitle}
      height={height}
      headerRight={headerRight}
    >
      <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={{ stroke: "var(--border-strong)" }}
          tickLine={false}
        />
        <YAxis
          domain={[0, maxValue]}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          unit={valueSuffix}
          width={48}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.45 }}
          content={<DelayTooltip valueSuffix={valueSuffix} labels={tooltipLabels} />}
        />
        {highThreshold < maxValue ? (
          <ReferenceLine
            y={59.67}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
          />
        ) : null}
        <Bar dataKey="rate" radius={[2, 2, 0, 0]} maxBarSize={44}>
          {data.map((entry) => (
            <Cell
              key={entry.label}
              fill={entry.rate >= highThreshold ? "var(--risk-high)" : "var(--primary)"}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
