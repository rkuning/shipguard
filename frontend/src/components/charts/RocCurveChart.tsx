import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { InfoTip } from "@/components/ui/info-tip";
import type { GlossaryTermKey } from "@/i18n/glossary.types";
import type { EvaluatedModelEntry } from "@/types/api";

interface RocCurveChartProps {
  title: string;
  subtitle: string;
  models: EvaluatedModelEntry[];
  helpTerm?: GlossaryTermKey;
}

function interpolateTpr(fprArr: number[], tprArr: number[], targetFpr: number): number {
  if (fprArr.length === 0 || tprArr.length === 0) return targetFpr;
  for (let i = 1; i < fprArr.length; i += 1) {
    const x0 = fprArr[i - 1] ?? 0;
    const x1 = fprArr[i] ?? 1;
    const y0 = tprArr[i - 1] ?? 0;
    const y1 = tprArr[i] ?? 1;
    if (targetFpr <= x1) {
      if (x1 === x0) return y1;
      const ratio = (targetFpr - x0) / (x1 - x0);
      return Number((y0 + ratio * (y1 - y0)).toFixed(4));
    }
  }
  return 1;
}

const MODEL_COLORS: Record<string, string> = {
  random_forest: "var(--chart-1)",
  decision_tree: "var(--chart-2)",
  naive_bayes: "var(--chart-3)",
  knn: "var(--chart-4)",
};

export function RocCurveChart({ title, subtitle, models, helpTerm }: RocCurveChartProps) {
  // Resample curves onto a shared FPR grid so Recharts tooltips align cleanly across all 4 models.
  const grid = Array.from({ length: 21 }, (_, idx) => Number((idx * 0.05).toFixed(2)));
  const data = grid.map((fpr) => {
    const point: Record<string, number> = { fpr };
    for (const model of models) {
      point[model.key] = interpolateTpr(model.roc_curve.fpr, model.roc_curve.tpr, fpr);
    }
    return point;
  });

  return (
    <ChartContainer
      title={title}
      titleAddon={helpTerm ? <InfoTip term={helpTerm} /> : undefined}
      subtitle={subtitle}
      height={290}
    >
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis
          dataKey="fpr"
          type="number"
          domain={[0, 1]}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={{ stroke: "var(--border-strong)" }}
          tickLine={false}
          label={{ value: "FPR", position: "insideBottomRight", offset: -4, fontSize: 11 }}
        />
        <YAxis
          domain={[0, 1]}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={42}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "var(--card)",
            borderColor: "var(--border-strong)",
            borderRadius: "4px",
            color: "var(--foreground)",
            fontSize: "12px",
          }}
        />
        <Legend wrapperStyle={{ fontSize: "12px" }} />
        <ReferenceLine
          segment={[
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ]}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
        />
        {models.map((m) => (
          <Line
            key={m.key}
            type="monotone"
            dataKey={m.key}
            name={`${m.name} (${m.test_metrics.roc_auc.toFixed(4)})`}
            stroke={MODEL_COLORS[m.key] ?? "var(--primary)"}
            strokeWidth={m.key === "random_forest" ? 2.5 : 1.75}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
