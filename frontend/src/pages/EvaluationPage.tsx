import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckCircle, Cpu, Info, Trophy } from "@phosphor-icons/react";
import { ConfusionMatrixGrid } from "@/components/charts/ConfusionMatrixGrid";
import { ModelComparisonChart } from "@/components/charts/ModelComparisonChart";
import { RocCurveChart } from "@/components/charts/RocCurveChart";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { InfoTip, TermLabel } from "@/components/ui/info-tip";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { useModelEvaluationQuery } from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type { EvaluatedModelEntry, EvaluatedModelKey } from "@/types/api";
import { formatApiError } from "@/utils/localize";
import {
  localizeBayesExplanation,
  localizeEdgeNote,
  localizeModelFamily,
  localizeSelectionRationale,
  localizeSplitStrategy,
} from "@/utils/localizeApi";

export function EvaluationPage() {
  const { lang, t, formatNumber, formatPercent } = useLanguage();
  const query = useModelEvaluationQuery();
  const [selectedCmKey, setSelectedCmKey] = useState<EvaluatedModelKey | null>(null);
  const [oofIndex, setOofIndex] = useState<number | null>(null);

  const columns = useMemo<ColumnDef<EvaluatedModelEntry, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Model",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[var(--foreground)]">{row.original.name}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">
              {localizeModelFamily(row.original.family, lang)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "edge_enabled",
        header: "Edge Workers",
        meta: { helpTerm: "edge_vs_colab" },
        cell: ({ row }) =>
          row.original.edge_enabled ? (
            <Badge
              tone="low"
              icon={<CheckCircle size={13} weight="bold" aria-hidden="true" />}
            >
              {t.evaluation.edgeActiveBadge}
            </Badge>
          ) : (
            <Badge
              tone="med"
              icon={<Cpu size={13} weight="bold" aria-hidden="true" />}
            >
              {t.evaluation.colabOnlyBadge}
            </Badge>
          ),
      },
      {
        accessorFn: (row) => row.test_metrics.accuracy,
        id: "accuracy",
        header: "Accuracy",
        meta: { helpTerm: "accuracy" },
        cell: ({ row }) => (
          <span className="font-mono-data font-bold">
            {formatPercent(row.original.test_metrics.accuracy)}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.test_metrics.precision,
        id: "precision",
        header: "Precision (1)",
        meta: { helpTerm: "precision" },
        cell: ({ row }) => (
          <span className="font-mono-data">
            {formatPercent(row.original.test_metrics.precision)}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.test_metrics.recall,
        id: "recall",
        header: "Recall (1)",
        meta: { helpTerm: "recall" },
        cell: ({ row }) => (
          <span className="font-mono-data">{formatPercent(row.original.test_metrics.recall)}</span>
        ),
      },
      {
        accessorFn: (row) => row.test_metrics.f1_score,
        id: "f1_score",
        header: "F1-Score (1)",
        meta: { helpTerm: "f1_score" },
        cell: ({ row }) => (
          <span className="font-mono-data font-bold text-[var(--primary)]">
            {formatPercent(row.original.test_metrics.f1_score)}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.test_metrics.roc_auc,
        id: "roc_auc",
        header: "ROC-AUC",
        meta: { helpTerm: "roc_auc" },
        cell: ({ row }) => (
          <span className="font-mono-data">{row.original.test_metrics.roc_auc.toFixed(4)}</span>
        ),
      },
    ],
    [lang, t, formatPercent],
  );

  const pageHeader = (
    <div className="space-y-2">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
        {t.evaluation.title}
      </h1>
      <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
        {t.evaluation.subtitle}
      </p>
    </div>
  );

  if (query.isPending) {
    return (
      <div className="space-y-6">
        {pageHeader}
        <LoadingState message={t.evaluation.loadingMessage} />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="space-y-6">
        {pageHeader}
        <ErrorState
          title={t.common.networkErrorTitle}
          message={formatApiError(query.error, t)}
          retryLabel={t.common.retry}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const evalData = query.data;
  const activeCmModel =
    evalData.models.find((m) => m.key === (selectedCmKey ?? evalData.recommended_model)) ??
    evalData.models[0];

  const knnEntry = evalData.models.find((m) => m.key === "knn");
  const sweep = evalData.error_analysis.oof_threshold_sweep;
  const defaultOofIdx = Math.max(
    0,
    sweep.findIndex((entry) => entry.threshold === 0.5),
  );
  const currentOofIdx = oofIndex ?? defaultOofIdx;
  const activeOof = sweep[currentOofIdx] ?? sweep[0];
  const topFeatures = evalData.feature_importance.random_forest.slice(0, 8);
  const maxImportance = Math.max(...topFeatures.map((f) => f.importance), 0.01);
  const bayes = evalData.error_analysis.bayes_ceiling;

  return (
    <div className="space-y-6">
      {pageHeader}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card variant="framed">
          <CardHeader className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                {t.evaluation.winnerHeading}
              </span>
              <Badge
                tone="brand"
                icon={<Trophy size={13} weight="bold" aria-hidden="true" />}
              >
                {t.common.models[evalData.recommended_model]}
              </Badge>
            </div>
            <CardTitle>{t.common.models[evalData.recommended_model]}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="leading-relaxed text-[var(--foreground)]">
              {localizeSelectionRationale(evalData, lang)}
            </p>
            <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3 space-y-1">
              <p className="font-bold text-[var(--foreground)]">
                <TermLabel term="stratified_cv">{t.evaluation.splitSummaryLabel}</TermLabel>
              </p>
              <p className="font-mono-data text-[var(--muted-foreground)]">
                {localizeSplitStrategy(evalData.split.strategy, lang)} | Train{" "}
                {formatNumber(evalData.split.train_rows, 0)} | Test{" "}
                {formatNumber(evalData.split.test_rows, 0)} | {evalData.split.cv_folds}-Fold CV
              </p>
            </div>
          </CardContent>
        </Card>

        <div
          data-testid="bayes-panel"
          className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--foreground)]">
              <TermLabel term="bayes_ceiling">{t.evaluation.bayesHeading}</TermLabel>
            </h2>
            <Badge tone="neutral" className="font-mono-data">
              {formatPercent(bayes.achieved_pct_of_ceiling, true)}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
              <p className="text-[11px] text-[var(--muted-foreground)]">Bayes Ceiling</p>
              <p className="font-mono-data mt-0.5 text-xl font-bold text-[var(--foreground)]">
                {formatPercent(bayes.theoretical_max_accuracy_pct, true)}
              </p>
            </div>
            <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
              <p className="text-[11px] text-[var(--muted-foreground)]">
                {t.evaluation.bayesRatioLabel}
              </p>
              <p className="font-mono-data mt-0.5 text-xl font-bold text-[var(--primary)]">
                {formatPercent(bayes.best_achieved_accuracy_pct, true)}
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            {localizeBayesExplanation(bayes, lang)}
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--foreground)]">
          {t.evaluation.modelsTableHeading}
        </h2>
        <DataTable
          columns={columns}
          data={evalData.models}
          ariaLabel={t.evaluation.modelsTableHeading}
          initialSorting={[{ id: "roc_auc", desc: true }]}
        />
        {knnEntry ? (
          <div className="flex items-start gap-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3.5 text-xs text-[var(--foreground)]">
            <Info size={16} weight="bold" className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold">{t.evaluation.knnLimitHeading}</p>
              <p className="text-[var(--muted-foreground)]">{localizeEdgeNote(knnEntry, lang)}</p>
            </div>
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ModelComparisonChart
          title={t.evaluation.chartComparisonTitle}
          models={evalData.models}
          helpTerm="f1_score"
        />
        <RocCurveChart
          title={t.evaluation.rocHeading}
          subtitle={t.evaluation.rocSubtitle}
          models={evalData.models}
          helpTerm="roc_curve"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {activeCmModel ? (
          <Card>
            <CardHeader className="space-y-3">
              <div>
                <CardTitle>
                  <TermLabel term="cm_overview">{t.evaluation.cmHeading}</TermLabel>
                </CardTitle>
                <CardDescription>{t.evaluation.cmModelLabel}</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {evalData.models.map((m) => (
                  <Button
                    key={m.key}
                    variant={activeCmModel.key === m.key ? "primary" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCmKey(m.key)}
                  >
                    {m.name}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <ConfusionMatrixGrid
                matrix={activeCmModel.confusion_matrix}
                labels={t.evaluation.cmCells}
              />
            </CardContent>
          </Card>
        ) : null}

        {activeOof ? (
          <Card>
            <CardHeader>
              <CardTitle>
                <TermLabel term="oof_threshold">{t.evaluation.oofHeading}</TermLabel>
              </CardTitle>
              <CardDescription>{t.evaluation.oofSubtitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <label htmlFor="oof-threshold-slider">{t.evaluation.oofThresholdLabel}</label>
                  <span className="font-mono-data text-base text-[var(--primary)]">
                    {activeOof.threshold.toFixed(2)}
                  </span>
                </div>
                <input
                  id="oof-threshold-slider"
                  type="range"
                  min={0}
                  max={Math.max(0, sweep.length - 1)}
                  step={1}
                  value={currentOofIdx}
                  onChange={(e) => setOofIndex(Number(e.target.value))}
                  className="w-full accent-[var(--primary)] cursor-pointer"
                />
                <div className="flex justify-between font-mono-data text-[11px] text-[var(--muted-foreground)]">
                  {sweep.map((pt) => (
                    <span key={pt.threshold}>{pt.threshold.toFixed(2)}</span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                    <span>Accuracy</span>
                    <InfoTip term="accuracy" />
                  </div>
                  <p className="font-mono-data mt-1 text-xl font-bold">
                    {formatPercent(activeOof.accuracy)}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                    <span>Precision (1)</span>
                    <InfoTip term="precision" />
                  </div>
                  <p className="font-mono-data mt-1 text-xl font-bold">
                    {formatPercent(activeOof.precision)}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                    <span>Recall (1)</span>
                    <InfoTip term="recall" />
                  </div>
                  <p className="font-mono-data mt-1 text-xl font-bold text-[var(--risk-high)]">
                    {formatPercent(activeOof.recall)}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                    <span>F1-Score (1)</span>
                    <InfoTip term="f1_score" />
                  </div>
                  <p className="font-mono-data mt-1 text-xl font-bold text-[var(--primary)]">
                    {formatPercent(activeOof.f1_score)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <TermLabel term="feature_importance">{t.evaluation.importanceHeading}</TermLabel>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {topFeatures.map((item) => (
            <div key={item.feature} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  {item.feature}
                </span>
                <span className="font-mono-data font-bold text-[var(--primary)]">
                  {formatPercent(item.importance)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
                <div
                  className="h-full rounded-[2px] bg-[var(--primary)]"
                  style={{ width: `${Math.max(2, (item.importance / maxImportance) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Accordion type="single" collapsible>
        <AccordionItem value="rules-parity">
          <AccordionTrigger headingLevel={2}>{t.evaluation.rulesAccordionTitle}</AccordionTrigger>
          <AccordionContent className="space-y-5">
            <div data-testid="parity-panel" className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                <TermLabel term="parity_audit">{t.evaluation.parityHeading}</TermLabel>
              </h3>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {t.evaluation.paritySamples}
                  </p>
                  <p className="font-mono-data mt-0.5 text-lg font-bold">
                    {formatNumber(evalData.parity_report.samples_tested, 0)}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {t.evaluation.parityMismatches}
                  </p>
                  <p className="font-mono-data mt-0.5 text-lg font-bold text-[var(--risk-low)]">
                    {evalData.parity_report.label_mismatches}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {t.evaluation.parityMaxDiff}
                  </p>
                  <p className="font-mono-data mt-0.5 text-lg font-bold">
                    {evalData.parity_report.max_prob_diff.toExponential(2)}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {t.evaluation.paritySingleLatency}
                  </p>
                  <p className="font-mono-data mt-0.5 text-lg font-bold">
                    {evalData.parity_report.single_latency_ms_avg.toFixed(2)} ms
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                <TermLabel term="cart_rules">Decision Tree (CART) IF-THEN Rules</TermLabel>
              </h3>
              <pre className="overflow-x-auto rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-4 font-mono text-xs leading-relaxed text-[var(--foreground)]">
                {evalData.decision_tree_rules_summary.join("\n")}
              </pre>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
