import { useMemo, useState } from "react";
import { CheckCircle, Info, Lightbulb } from "@phosphor-icons/react";
import { CorrelationHeatmap } from "@/components/charts/CorrelationHeatmap";
import { DelayRateBarChart, type DelayRateDatum } from "@/components/charts/DelayRateBarChart";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoTip, TermLabel } from "@/components/ui/info-tip";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEdaQuery } from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type { EdaCategoryBreakdown } from "@/types/api";
import { formatApiError } from "@/utils/localize";
import {
  localizeCausalityNote,
  localizeKeyFindings,
  localizeMeasurementScale,
} from "@/utils/localizeApi";

type BreakdownTab = "mode" | "warehouse" | "priority" | "calls";

function toChartData(items: EdaCategoryBreakdown[]): DelayRateDatum[] {
  return items.map((entry) => ({
    label: entry.bin ?? entry.category ?? "-",
    rate: entry.delay_rate_pct,
    total: entry.total,
    delayed: entry.delayed,
    onTime: entry.on_time,
  }));
}

export function EdaPage() {
  const { lang, t, formatNumber, formatPercent } = useLanguage();
  const query = useEdaQuery();
  const [activeTab, setActiveTab] = useState<BreakdownTab>("mode");

  const tooltipLabels = useMemo(
    () => ({
      total: t.eda.tooltipTotal,
      delayed: t.eda.tooltipDelayed,
      onTime: t.eda.tooltipOnTime,
      rate: t.eda.tooltipRate,
    }),
    [t],
  );

  const pageHeader = (
    <div className="space-y-2">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
        {t.eda.title}
      </h1>
      <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
        {t.eda.subtitle}
      </p>
    </div>
  );

  if (query.isPending) {
    return (
      <div className="space-y-6">
        {pageHeader}
        <LoadingState message={t.eda.loadingMessage} />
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

  const eda = query.data;
  const localizedFindings = localizeKeyFindings(eda, lang);
  const localizedScales = eda.measurement_scales.map((item) => localizeMeasurementScale(item, lang));
  const localizedCausality = localizeCausalityNote(eda.correlations.causality_note, lang);
  const tabBreakdownMap: Record<BreakdownTab, DelayRateDatum[]> = {
    mode: toChartData(eda.breakdowns.by_mode_of_shipment),
    warehouse: toChartData(eda.breakdowns.by_warehouse_block),
    priority: toChartData(eda.breakdowns.by_product_importance),
    calls: toChartData(eda.breakdowns.by_customer_care_calls),
  };

  return (
    <div className="space-y-6">
      {pageHeader}

      <section aria-label={t.eda.datasetStripTitle} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">{t.eda.totalRowsLabel}</p>
          <p className="font-mono-data mt-1 text-2xl font-bold">
            {formatNumber(eda.dataset.total_rows, 0)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">{t.eda.predictorsLabel}</p>
          <p className="font-mono-data mt-1 text-2xl font-bold">
            {formatNumber(eda.dataset.predictor_count, 0)}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
            <span>{t.eda.missingLabel}</span>
            <InfoTip term="data_quality" />
          </div>
          <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-low)]">
            {formatNumber(eda.dataset.missing_values, 0)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">{t.eda.duplicatesLabel}</p>
          <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-low)]">
            {formatNumber(eda.dataset.duplicate_rows_excluding_id, 0)}
          </p>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <TermLabel term="inverted_target">{t.eda.targetBarTitle}</TermLabel>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className="text-[var(--risk-high)]">
              {t.common.delayed} (1): {formatNumber(eda.target_distribution.terlambat.count, 0)} (
              {formatPercent(eda.target_distribution.terlambat.pct, true)})
            </span>
            <span className="text-[var(--risk-low)]">
              {t.common.onTime} (0): {formatNumber(eda.target_distribution.tepat_waktu.count, 0)} (
              {formatPercent(eda.target_distribution.tepat_waktu.pct, true)})
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
            <div
              className="h-full bg-[var(--risk-high)]"
              style={{ width: `${eda.target_distribution.terlambat.pct}%` }}
            />
            <div
              className="h-full bg-[var(--risk-low)]"
              style={{ width: `${eda.target_distribution.tepat_waktu.pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--foreground)]">{t.eda.findingsHeading}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {localizedFindings.map((finding, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
            >
              <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--muted)] text-[var(--primary)]">
                <Lightbulb size={14} weight="bold" aria-hidden="true" />
              </span>
              <p className="text-xs leading-relaxed text-[var(--foreground)]">{finding}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <DelayRateBarChart
          title={t.eda.chartDiscountTitle}
          data={toChartData(eda.breakdowns.by_discount_bin)}
          highThreshold={80}
          tooltipLabels={tooltipLabels}
          helpTerm="delay_rate"
        />
        <DelayRateBarChart
          title={t.eda.chartWeightTitle}
          data={toChartData(eda.breakdowns.by_weight_bin)}
          highThreshold={80}
          tooltipLabels={tooltipLabels}
          helpTerm="delay_rate"
        />
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle>{t.eda.chartBreakdownTitle}</CardTitle>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as BreakdownTab)}>
            <TabsList>
              <TabsTrigger value="mode">{t.eda.breakdownTabs.mode}</TabsTrigger>
              <TabsTrigger value="warehouse">{t.eda.breakdownTabs.warehouse}</TabsTrigger>
              <TabsTrigger value="priority">{t.eda.breakdownTabs.priority}</TabsTrigger>
              <TabsTrigger value="calls">{t.eda.breakdownTabs.calls}</TabsTrigger>
            </TabsList>
            {(["mode", "warehouse", "priority", "calls"] as const).map((tabKey) => (
              <TabsContent key={tabKey} value={tabKey}>
                <DelayRateBarChart
                  title={t.eda.breakdownTabs[tabKey]}
                  data={tabBreakdownMap[tabKey]}
                  highThreshold={64}
                  tooltipLabels={tooltipLabels}
                  height={240}
                />
              </TabsContent>
            ))}
          </Tabs>
        </CardHeader>
      </Card>

      <Accordion type="single" collapsible>
        <AccordionItem value="academic-stats">
          <AccordionTrigger headingLevel={2}>{t.eda.technicalAccordionTitle}</AccordionTrigger>
          <AccordionContent className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                <TermLabel term="measurement_scale">{t.eda.scalesHeading}</TermLabel>
              </h3>
              <div
                tabIndex={0}
                role="region"
                aria-label={t.eda.scalesHeading}
                className="overflow-x-auto rounded-[4px] border border-[var(--border)]"
              >
                <Table>
                  <TableHeader>
                    <tr>
                      <TableHead>Column</TableHead>
                      <TableHead>Scale</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Description</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {localizedScales.map((item) => (
                      <TableRow key={item.column}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {item.column}
                        </TableCell>
                        <TableCell className="text-xs">{item.scale}</TableCell>
                        <TableCell>
                          <Badge tone="neutral">{item.role}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--muted-foreground)]">
                          {item.description}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--foreground)]">{t.eda.numericHeading}</h3>
              <div
                tabIndex={0}
                role="region"
                aria-label={t.eda.numericHeading}
                className="overflow-x-auto rounded-[4px] border border-[var(--border)]"
              >
                <Table>
                  <TableHeader>
                    <tr>
                      <TableHead>Feature</TableHead>
                      <TableHead>Min</TableHead>
                      <TableHead>Q1</TableHead>
                      <TableHead>Median</TableHead>
                      <TableHead>Q3</TableHead>
                      <TableHead>Max</TableHead>
                      <TableHead>Mean</TableHead>
                      <TableHead>
                        <TermLabel term="iqr_outlier">IQR Outliers</TermLabel>
                      </TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {eda.numeric_summary.map((row) => (
                      <TableRow key={row.feature}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {row.feature}
                        </TableCell>
                        <TableCell className="font-mono-data text-xs">{row.min}</TableCell>
                        <TableCell className="font-mono-data text-xs">{row.q1}</TableCell>
                        <TableCell className="font-mono-data text-xs">{row.median}</TableCell>
                        <TableCell className="font-mono-data text-xs">{row.q3}</TableCell>
                        <TableCell className="font-mono-data text-xs">{row.max}</TableCell>
                        <TableCell className="font-mono-data text-xs">{row.mean}</TableCell>
                        <TableCell className="font-mono-data text-xs font-bold">
                          {formatNumber(row.outlier_count_iqr, 0)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[var(--foreground)]">{t.eda.corrHeading}</h3>
              <div
                tabIndex={0}
                role="region"
                aria-label={t.eda.corrHeading}
                className="overflow-x-auto rounded-[4px] border border-[var(--border)]"
              >
                <Table>
                  <TableHeader>
                    <tr>
                      <TableHead>Feature</TableHead>
                      <TableHead>
                        <TermLabel term="pearson_r">Pearson r</TermLabel>
                      </TableHead>
                      <TableHead>
                        <TermLabel term="p_value">p-value</TermLabel>
                      </TableHead>
                      <TableHead>Status</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {eda.correlations.target_correlations.map((corr) => (
                      <TableRow key={corr.feature}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {corr.feature}
                        </TableCell>
                        <TableCell className="font-mono-data text-xs font-bold">
                          {corr.pearson_r.toFixed(4)}
                        </TableCell>
                        <TableCell className="font-mono-data text-xs">
                          {corr.p_value.toExponential(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            tone={corr.significant_alpha_0_05 ? "low" : "neutral"}
                            icon={
                              corr.significant_alpha_0_05 ? (
                                <CheckCircle size={13} weight="bold" aria-hidden="true" />
                              ) : undefined
                            }
                          >
                            {corr.significant_alpha_0_05
                              ? t.eda.corrSignificantYes
                              : t.eda.corrSignificantNo}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-start gap-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3.5 text-xs text-[var(--foreground)]">
                <Info size={16} weight="bold" className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                <p className="leading-relaxed">{localizedCausality}</p>
              </div>
            </div>

            <CorrelationHeatmap
              title={t.eda.heatmapHeading}
              columns={eda.correlations.columns}
              matrix={eda.correlations.matrix}
            />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
