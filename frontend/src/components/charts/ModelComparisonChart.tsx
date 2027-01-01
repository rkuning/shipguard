import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { InfoTip } from "@/components/ui/info-tip";
import type { GlossaryTermKey } from "@/i18n/glossary.types";
import type { EvaluatedModelEntry } from "@/types/api";

interface ModelComparisonChartProps {
  title: string;
  models: EvaluatedModelEntry[];
  helpTerm?: GlossaryTermKey;
}

export function ModelComparisonChart({ title, models, helpTerm }: ModelComparisonChartProps) {
  const rows = models.map((m) => ({
    name: m.name.replace(" (CART)", "").replace("Gaussian ", "").replace("K-Nearest Neighbor (KNN)", "KNN"),
    Accuracy: Number((m.test_metrics.accuracy * 100).toFixed(2)),
    Precision: Number((m.test_metrics.precision * 100).toFixed(2)),
    Recall: Number((m.test_metrics.recall * 100).toFixed(2)),
    F1: Number((m.test_metrics.f1_score * 100).toFixed(2)),
    "ROC-AUC": Number((m.test_metrics.roc_auc * 100).toFixed(2)),
  }));

  return (
    <ChartContainer
      title={title}
      titleAddon={helpTerm ? <InfoTip term={helpTerm} /> : undefined}
      height={290}
    >
      <BarChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={{ stroke: "var(--border-strong)" }}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          unit="%"
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={46}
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
        <Bar dataKey="Accuracy" fill="var(--chart-1)" radius={[2, 2, 0, 0]} />
        <Bar dataKey="Precision" fill="var(--chart-2)" radius={[2, 2, 0, 0]} />
        <Bar dataKey="Recall" fill="var(--chart-4)" radius={[2, 2, 0, 0]} />
        <Bar dataKey="F1" fill="var(--chart-3)" radius={[2, 2, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
