import { InfoTip } from "@/components/ui/info-tip";
import type { GlossaryTermKey } from "@/i18n/glossary.types";
import { cn } from "@/lib/cn";

interface ConfusionMatrixGridProps {
  matrix: { tn: number; fp: number; fn: number; tp: number };
  labels: {
    tnTitle: string;
    tnDesc: string;
    fpTitle: string;
    fpDesc: string;
    fnTitle: string;
    fnDesc: string;
    tpTitle: string;
    tpDesc: string;
  };
}

export function ConfusionMatrixGrid({ matrix, labels }: ConfusionMatrixGridProps) {
  const total = Math.max(1, matrix.tn + matrix.fp + matrix.fn + matrix.tp);
  const pct = (value: number) => `${((value / total) * 100).toFixed(1)}%`;

  const cells: Array<{
    key: string;
    helpTerm: GlossaryTermKey;
    value: number;
    title: string;
    desc: string;
    tone: string;
  }> = [
    {
      key: "tn",
      helpTerm: "cm_tn",
      value: matrix.tn,
      title: labels.tnTitle,
      desc: labels.tnDesc,
      tone: "border-[var(--risk-low)] bg-[var(--risk-low-bg)] text-[var(--risk-low)]",
    },
    {
      key: "fp",
      helpTerm: "cm_fp",
      value: matrix.fp,
      title: labels.fpTitle,
      desc: labels.fpDesc,
      tone: "border-[var(--risk-med)] bg-[var(--risk-med-bg)] text-[var(--risk-med)]",
    },
    {
      key: "fn",
      helpTerm: "cm_fn",
      value: matrix.fn,
      title: labels.fnTitle,
      desc: labels.fnDesc,
      tone: "border-[var(--risk-high)] bg-[var(--risk-high-bg)] text-[var(--risk-high)]",
    },
    {
      key: "tp",
      helpTerm: "cm_tp",
      value: matrix.tp,
      title: labels.tpTitle,
      desc: labels.tpDesc,
      tone: "border-[var(--risk-low)] bg-[var(--risk-low-bg)] text-[var(--risk-low)]",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {cells.map((cell) => (
        <div key={cell.key} className={cn("rounded-[4px] border p-3.5 space-y-1", cell.tone)}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-data text-2xl font-bold">{cell.value.toLocaleString()}</span>
            <span className="font-mono-data text-xs font-semibold">{pct(cell.value)}</span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-bold">{cell.title}</p>
            <InfoTip term={cell.helpTerm} className="text-current opacity-85 hover:opacity-100" />
          </div>
          <p className="text-xs leading-snug opacity-90">{cell.desc}</p>
        </div>
      ))}
    </div>
  );
}
