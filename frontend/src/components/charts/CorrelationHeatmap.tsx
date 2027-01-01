import { useState } from "react";
import { TermLabel } from "@/components/ui/info-tip";
import { useLanguage } from "@/i18n/LanguageContext";
import { cn } from "@/lib/cn";

interface CorrelationHeatmapProps {
  title: string;
  columns: string[];
  matrix: number[][];
}

const SHORT_LABELS: Record<string, string> = {
  Customer_care_calls: "Calls",
  Customer_rating: "Rating",
  Cost_of_the_Product: "Cost",
  Prior_purchases: "Prior",
  Discount_offered: "Discount",
  Weight_in_gms: "Weight",
  Product_importance_ord: "Priority",
  Gender_bin: "Gender",
  "Reached.on.Time_Y.N": "Delayed (1)",
};

function getCellTone(value: number, isDiagonal: boolean): string {
  if (isDiagonal) {
    return "bg-[var(--muted)] text-[var(--muted-foreground)] font-semibold";
  }
  if (value >= 0.3) {
    return "bg-[var(--risk-high-bg)] text-[var(--risk-high)] font-bold";
  }
  if (value >= 0.1) {
    return "bg-[var(--risk-med-bg)] text-[var(--risk-med)] font-semibold";
  }
  if (value <= -0.25) {
    return "bg-[var(--risk-low-bg)] text-[var(--risk-low)] font-bold";
  }
  if (value <= -0.1) {
    return "bg-[var(--muted)] text-[var(--primary)] font-semibold";
  }
  return "bg-[var(--card)] text-[var(--muted-foreground)]";
}

function describeStrength(value: number, lang: "id" | "en"): string {
  const abs = Math.abs(value);
  if (abs >= 0.999) {
    return lang === "en" ? "Self correlation" : "Korelasi diri sendiri";
  }
  const direction =
    value >= 0
      ? lang === "en"
        ? "positive"
        : "positif"
      : lang === "en"
        ? "negative"
        : "negatif";
  if (abs >= 0.3) {
    return lang === "en" ? `Moderate ${direction} link` : `Asosiasi ${direction} sedang`;
  }
  if (abs >= 0.1) {
    return lang === "en" ? `Mild ${direction} link` : `Asosiasi ${direction} lemah`;
  }
  return lang === "en" ? "Near-zero linear link" : "Hubungan linear mendekati nol";
}

function formatCellValue(value: number): string {
  if (value > 0 && value < 0.999) return `+${value.toFixed(2)}`;
  return value.toFixed(2);
}

export function CorrelationHeatmap({ title, columns, matrix }: CorrelationHeatmapProps) {
  const { lang } = useLanguage();
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);

  if (columns.length === 0 || matrix.length === 0) {
    return null;
  }

  const activeRow = selected?.row ?? 0;
  const activeCol = selected?.col ?? Math.max(0, columns.length - 1);
  const activeValue = matrix[activeRow]?.[activeCol] ?? 0;
  const rowName = columns[activeRow] ?? "";
  const colName = columns[activeCol] ?? "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--foreground)]">
          <TermLabel term="pearson_r">{title}</TermLabel>
        </h3>
        <div
          data-testid="heatmap-readout"
          aria-live="polite"
          className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground)]"
        >
          <span className="font-semibold">{rowName}</span> x{" "}
          <span className="font-semibold">{colName}</span>:{" "}
          <span className="font-bold text-[var(--primary)]">r = {activeValue.toFixed(4)}</span> (
          {describeStrength(activeValue, lang)})
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label={title}
        className="overflow-x-auto rounded-[4px] border border-[var(--border)] bg-[var(--card)]"
      >
        <table className="w-full border-collapse text-center text-[11px]">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
              <th scope="col" className="px-2 py-2 text-left font-bold text-[var(--foreground)]">
                Feature
              </th>
              {columns.map((col) => (
                <th
                  key={col}
                  scope="col"
                  title={col}
                  className="px-1.5 py-2 font-mono font-bold text-[var(--foreground)] whitespace-nowrap"
                >
                  {SHORT_LABELS[col] ?? col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {columns.map((rowLabel, rIdx) => (
              <tr key={rowLabel}>
                <th
                  scope="row"
                  title={rowLabel}
                  className="border-r border-[var(--border)] bg-[var(--muted)] px-2 py-1.5 text-left font-mono font-semibold text-[var(--foreground)] whitespace-nowrap"
                >
                  {SHORT_LABELS[rowLabel] ?? rowLabel}
                </th>
                {columns.map((colLabel, cIdx) => {
                  const val = matrix[rIdx]?.[cIdx] ?? 0;
                  const isDiag = rIdx === cIdx;
                  const isSelected = activeRow === rIdx && activeCol === cIdx;
                  return (
                    <td key={`${rowLabel}-${colLabel}`} className="p-0.5">
                      <button
                        type="button"
                        onClick={() => setSelected({ row: rIdx, col: cIdx })}
                        onFocus={() => setSelected({ row: rIdx, col: cIdx })}
                        aria-label={`${rowLabel} x ${colLabel}: r = ${val.toFixed(4)}`}
                        className={cn(
                          "w-full min-h-[30px] rounded-[2px] border px-1.5 py-1 font-mono-data transition-colors cursor-pointer",
                          getCellTone(val, isDiag),
                          isSelected
                            ? "border-[var(--border-strong)]"
                            : "border-transparent hover:border-[var(--border)]",
                        )}
                      >
                        {formatCellValue(val)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
