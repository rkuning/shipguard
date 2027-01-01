import { useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  CaretRight,
  Package,
  WarningCircle,
} from "@phosphor-icons/react";
import { Badge, RiskBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { InfoTip } from "@/components/ui/info-tip";
import { SelectField } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-views";
import { useHistoryQuery } from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type { TranslationDictionary } from "@/i18n/types";
import { cn } from "@/lib/cn";
import type { EdgeModelKey, HistoryItem, RiskLevel, ShipmentFeatures } from "@/types/api";
import { formatAuditDateTime } from "@/utils/datetime";
import { detectOutOfDistribution } from "@/utils/drivers";
import { formatApiError } from "@/utils/localize";
import { EDGE_MODELS, REQUIRED_FEATURE_COLUMNS } from "@/utils/schema";

const PAGE_SIZE = 20;
const RISK_LEVELS: readonly RiskLevel[] = ["Tinggi", "Sedang", "Rendah"] as const;

function parseRiskParam(raw: string | null): RiskLevel | undefined {
  return RISK_LEVELS.find((lvl) => lvl === raw);
}

function parseModelParam(raw: string | null): EdgeModelKey | undefined {
  return EDGE_MODELS.find((m) => m === raw);
}

function parseOffsetParam(raw: string | null): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

function formatFeatureValue(
  col: keyof ShipmentFeatures,
  features: ShipmentFeatures,
  formatNumber: (value: number, maxFractionDigits?: number) => string,
  t: TranslationDictionary,
): string {
  switch (col) {
    case "Warehouse_block":
      return `Block ${features.Warehouse_block}`;
    case "Discount_offered":
      return `${formatNumber(features.Discount_offered, 0)}%`;
    case "Weight_in_gms":
      return `${formatNumber(features.Weight_in_gms, 0)} g`;
    case "Cost_of_the_Product":
      return `${formatNumber(features.Cost_of_the_Product, 0)} USD`;
    case "Product_importance":
      return t.predict.importanceOptions[features.Product_importance];
    case "Gender":
      return t.predict.genderOptions[features.Gender];
    case "Customer_rating":
      return `${features.Customer_rating} / 5`;
    case "Customer_care_calls":
    case "Prior_purchases":
      return formatNumber(features[col], 0);
    default:
      return String(features[col]);
  }
}

export function HistoryPage() {
  const {
    lang,
    t,
    formatNumber,
    formatPercent,
    localizeRecommendation,
    localizeRiskLevel,
    localizeVerdict,
  } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const modalTitleId = useId();

  const riskFilter = parseRiskParam(searchParams.get("risk_level"));
  const modelFilter = parseModelParam(searchParams.get("model"));
  const offset = parseOffsetParam(searchParams.get("offset"));
  const hasActiveFilters = Boolean(riskFilter || modelFilter);

  const query = useHistoryQuery({
    limit: PAGE_SIZE,
    offset,
    risk_level: riskFilter,
    model: modelFilter,
  });

  const updateParams = (updates: {
    risk_level?: RiskLevel | null;
    model?: EdgeModelKey | null;
    offset?: number;
  }) => {
    const next = new URLSearchParams(searchParams);
    if (updates.risk_level !== undefined) {
      if (updates.risk_level) {
        next.set("risk_level", updates.risk_level);
      } else {
        next.delete("risk_level");
      }
    }
    if (updates.model !== undefined) {
      if (updates.model) {
        next.set("model", updates.model);
      } else {
        next.delete("model");
      }
    }
    if (updates.offset !== undefined) {
      if (updates.offset > 0) {
        next.set("offset", String(updates.offset));
      } else {
        next.delete("offset");
      }
    }
    setSearchParams(next);
  };

  const columns = useMemo<ColumnDef<HistoryItem, unknown>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: t.history.tableCols.time,
        cell: ({ row }) => {
          const formatted = formatAuditDateTime(row.original.created_at, lang);
          return (
            <time
              dateTime={formatted.iso}
              title={formatted.fullLabel}
              className="flex flex-col leading-tight whitespace-nowrap"
            >
              <span className="text-xs font-semibold text-[var(--foreground)]">
                {formatted.dateLabel}
              </span>
              {formatted.timeLabel ? (
                <span className="font-mono-data text-[11px] text-[var(--muted-foreground)]">
                  {formatted.timeLabel}
                </span>
              ) : null}
            </time>
          );
        },
      },
      {
        accessorKey: "model_used",
        header: t.history.tableCols.model,
        cell: ({ row }) => (
          <span className="text-xs font-semibold whitespace-nowrap">
            {t.common.modelShort[row.original.model_used]}
          </span>
        ),
      },
      {
        accessorKey: "source_type",
        header: t.history.tableCols.source,
        cell: ({ row }) => (
          <Badge tone="neutral">
            {row.original.source_type === "batch_csv"
              ? t.history.sourceBatch
              : t.history.sourceSingle}
          </Badge>
        ),
      },
      {
        id: "parcel",
        header: t.history.tableCols.parcel,
        enableSorting: false,
        cell: ({ row }) => {
          const f = row.original.features;
          return (
            <span className="text-xs whitespace-nowrap">
              Block {f.Warehouse_block} | {f.Mode_of_Shipment} | {f.Discount_offered}% |{" "}
              {formatNumber(f.Weight_in_gms, 0)} g
            </span>
          );
        },
      },
      {
        accessorKey: "risk_level",
        header: t.history.tableCols.risk,
        meta: { helpTerm: "risk_level" },
        cell: ({ row }) => (
          <RiskBadge
            risk={row.original.risk_level}
            label={localizeRiskLevel(row.original.risk_level)}
          />
        ),
      },
      {
        accessorFn: (row) => row.probability.terlambat,
        id: "probDelayed",
        header: t.history.tableCols.probDelayed,
        meta: { helpTerm: "delay_probability" },
        cell: ({ row }) => (
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-data font-bold">
              {formatPercent(row.original.probability.terlambat)}
            </span>
            <CaretRight
              size={14}
              weight="bold"
              aria-hidden="true"
              className="shrink-0 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]"
            />
          </div>
        ),
      },
    ],
    [lang, t, formatNumber, formatPercent, localizeRiskLevel],
  );

  const modelFilterOptions = [
    { value: "all", label: t.common.all },
    ...EDGE_MODELS.map((key) => ({ value: key, label: t.common.models[key] })),
  ];

  const data = query.data;
  const rangeStart = data && data.meta.total > 0 ? data.meta.offset + 1 : 0;
  const rangeEnd = data ? Math.min(data.meta.offset + data.items.length, data.meta.total) : 0;

  const selectedTime = selectedItem ? formatAuditDateTime(selectedItem.created_at, lang) : null;
  const selectedOod = selectedItem ? detectOutOfDistribution(selectedItem.features, lang) : [];

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
            {t.history.title}
          </h1>
          <InfoTip term="d1_history_3nf" />
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.history.subtitle}
        </p>
      </header>

      {data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-[4px] border border-[var(--border)] bg-[var(--border)]">
          <div className="bg-[var(--card)] px-4 py-3.5">
            <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryTotal}</p>
            <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--foreground)]">
              {formatNumber(data.summary.total_records, 0)}
            </p>
          </div>
          <div className="bg-[var(--card)] px-4 py-3.5">
            <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryDelayed}</p>
            <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-high)]">
              {formatNumber(data.summary.terlambat_count, 0)}
            </p>
          </div>
          <div className="bg-[var(--card)] px-4 py-3.5">
            <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryOnTime}</p>
            <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-low)]">
              {formatNumber(data.summary.tepat_waktu_count, 0)}
            </p>
          </div>
          <div className="bg-[var(--card)] px-4 py-3.5">
            <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryHighRisk}</p>
            <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--primary)]">
              {formatNumber(data.summary.high_risk_count, 0)}
            </p>
          </div>
        </div>
      ) : null}

      <div
        data-testid="history-filter-toolbar"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
      >
        <div
          role="group"
          aria-label={t.history.filterRiskLabel}
          className="grid grid-cols-2 sm:inline-flex sm:w-auto w-full items-center gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-1"
        >
          <button
            type="button"
            aria-pressed={riskFilter === undefined}
            onClick={() => updateParams({ risk_level: null, offset: 0 })}
            className={cn(
              "inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-[3px] px-3 text-xs font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer",
              riskFilter === undefined
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--card)]/70 hover:text-[var(--foreground)]",
            )}
          >
            {t.common.all}
          </button>
          {RISK_LEVELS.map((lvl) => {
            const active = riskFilter === lvl;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={active}
                onClick={() => updateParams({ risk_level: lvl, offset: 0 })}
                className={cn(
                  "inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-[3px] px-3 text-xs font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--card)]/70 hover:text-[var(--foreground)]",
                )}
              >
                {localizeRiskLevel(lvl)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <div className="flex flex-1 sm:flex-none items-center gap-2 min-w-0">
            <label
              htmlFor="history-model-filter"
              className="text-xs font-semibold text-[var(--muted-foreground)] whitespace-nowrap"
            >
              {t.history.filterModelLabel}
            </label>
            <SelectField
              id="history-model-filter"
              value={modelFilter ?? "all"}
              onValueChange={(v) =>
                updateParams({ model: v === "all" ? null : (v as EdgeModelKey), offset: 0 })
              }
              options={modelFilterOptions}
              ariaLabel={t.history.filterModelLabel}
              className="w-full sm:w-52 border-[var(--border)] hover:border-[var(--border-strong)]"
            />
          </div>

          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => updateParams({ risk_level: null, model: null, offset: 0 })}
              leftIcon={<ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />}
              className="min-h-[44px] shrink-0"
            >
              {t.history.clearFilters}
            </Button>
          ) : null}
        </div>
      </div>

      {query.isPending ? <LoadingState message={t.common.loading} /> : null}

      {query.isError ? (
        <ErrorState
          title={t.common.networkErrorTitle}
          message={formatApiError(query.error, t)}
          retryLabel={t.common.retry}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {data ? (
        data.items.length === 0 ? (
          <EmptyState
            title={t.history.emptyTitle}
            description={t.history.emptyBody}
            action={
              <Button asChild size="sm">
                <Link to="/" className="inline-flex items-center justify-center gap-2 no-underline">
                  <Package size={15} weight="bold" aria-hidden="true" />
                  <span>{t.history.emptyCta}</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            <DataTable
              columns={columns}
              data={data.items}
              ariaLabel={t.history.title}
              onRowClick={(item) => setSelectedItem(item)}
              getRowAriaLabel={(item) => {
                const time = formatAuditDateTime(item.created_at, lang);
                return `${t.history.rowOpenPrefix}: ${t.common.modelShort[item.model_used]}, ${time.dateLabel} ${time.timeLabel}, ${localizeRiskLevel(item.risk_level)}`;
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
                <span className="font-mono-data">
                  {t.history.showingRange} {rangeStart}-{rangeEnd} / {data.meta.total}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-[var(--border-strong)]">
                  |
                </span>
                <span>{t.history.clickRowHint}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={offset === 0}
                  onClick={() => updateParams({ offset: Math.max(0, offset - PAGE_SIZE) })}
                  leftIcon={<ArrowLeft size={14} weight="bold" aria-hidden="true" />}
                >
                  {t.common.previous}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!data.meta.has_next}
                  onClick={() => updateParams({ offset: offset + PAGE_SIZE })}
                  rightIcon={<ArrowRight size={14} weight="bold" aria-hidden="true" />}
                >
                  {t.common.next}
                </Button>
              </div>
            </div>
          </div>
        )
      ) : null}

      <Dialog
        open={selectedItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedItem(null);
          }
        }}
        titleId={modalTitleId}
        closeLabel={t.common.close}
        subtitle={
          selectedItem && selectedTime ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-y-0.5 sm:gap-x-2">
              <span className="inline-flex items-center gap-2">
                <span className="font-semibold text-[var(--foreground)]">
                  {t.common.models[selectedItem.model_used]}
                </span>
                <span aria-hidden="true">|</span>
                <span>
                  {selectedItem.source_type === "batch_csv"
                    ? t.history.sourceBatch
                    : t.history.sourceSingle}
                </span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                |
              </span>
              <time dateTime={selectedTime.iso}>{selectedTime.fullLabel}</time>
            </div>
          ) : null
        }
        title={
          selectedItem ? (
            <span className="flex flex-wrap items-center gap-2.5">
              <span>{localizeVerdict(selectedItem.prediction_code)}</span>
              <RiskBadge
                risk={selectedItem.risk_level}
                label={localizeRiskLevel(selectedItem.risk_level)}
              />
            </span>
          ) : null
        }
        footer={(requestClose) =>
          selectedItem && selectedTime ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-data text-[11px] text-[var(--muted-foreground)]">
                <span>
                  {t.history.modalRecordIdLabel}: {selectedItem.record_id}
                </span>
                {selectedItem.source_type === "batch_csv" && selectedItem.batch_id ? (
                  <span>
                    {t.history.modalBatchIdLabel}: {selectedItem.batch_id}
                  </span>
                ) : null}
                <span>
                  {t.history.modalUtcLabel}: {selectedTime.utcLabel}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={requestClose}
                className="w-full sm:w-auto shrink-0"
              >
                {t.common.close}
              </Button>
            </div>
          ) : null
        }
      >
        {selectedItem ? (
          <div data-testid="history-detail-modal-body" className="space-y-5">
            <div className="space-y-3 rounded-[4px] border border-[var(--border)] bg-[var(--background)] p-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--foreground)]">
                    {t.predict.probDelayedLabel}
                  </span>
                  <span className="font-mono-data text-sm font-bold text-[var(--risk-high)]">
                    {formatPercent(selectedItem.probability.terlambat)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
                  <div
                    className="h-full bg-[var(--risk-high)] transition-[width] duration-300 ease-[var(--ease-out)]"
                    style={{ width: `${Math.round(selectedItem.probability.terlambat * 100)}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--foreground)]">
                    {t.predict.probOnTimeLabel}
                  </span>
                  <span className="font-mono-data text-sm font-bold text-[var(--risk-low)]">
                    {formatPercent(selectedItem.probability.tepat_waktu)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
                  <div
                    className="h-full bg-[var(--risk-low)] transition-[width] duration-300 ease-[var(--ease-out)]"
                    style={{ width: `${Math.round(selectedItem.probability.tepat_waktu * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3.5 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--foreground)]">
                {t.predict.recommendationTitle}
              </p>
              <p className="text-xs leading-relaxed text-[var(--foreground)]">
                {localizeRecommendation(
                  selectedItem.prediction_code,
                  selectedItem.features.Discount_offered,
                  selectedItem.features.Weight_in_gms,
                  selectedItem.recommendation,
                )}
              </p>
            </div>

            {selectedOod.length > 0 ? (
              <div
                role="status"
                className="rounded-[4px] border border-[var(--border-strong)] bg-[var(--risk-med-bg)] p-3.5 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--risk-med)]">
                  <WarningCircle size={15} weight="bold" aria-hidden="true" />
                  <span>{t.predict.oodHeading}</span>
                </div>
                <ul className="space-y-1 text-xs text-[var(--foreground)]">
                  {selectedOod.map((item) => (
                    <li key={item.field} className="flex flex-wrap items-baseline gap-1.5">
                      <span className="font-semibold">{item.label}:</span>
                      <span className="font-mono-data font-bold text-[var(--risk-med)]">
                        {item.valueText}
                      </span>
                      <span className="text-[var(--muted-foreground)]">
                        ({t.predict.oodTrainRangeLabel} {item.rangeText})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                {t.history.modalFeaturesHeading}
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {REQUIRED_FEATURE_COLUMNS.map((col) => (
                  <div
                    key={col}
                    className="flex items-baseline justify-between gap-3 rounded-[4px] border border-[var(--border)] bg-[var(--card)] px-3 py-2.5"
                  >
                    <dt className="min-w-0 space-y-0.5">
                      <span className="block text-xs font-semibold text-[var(--foreground)]">
                        {t.predict.fields[col].label}
                      </span>
                      <span className="block font-mono text-[11px] text-[var(--muted-foreground)]">
                        {col}
                      </span>
                    </dt>
                    <dd className="shrink-0 font-mono-data text-xs sm:text-sm font-bold text-[var(--foreground)]">
                      {formatFeatureValue(col, selectedItem.features, formatNumber, t)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
