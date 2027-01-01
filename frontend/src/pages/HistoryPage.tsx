import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CaretUp,
  Package,
  X,
} from "@phosphor-icons/react";
import { Badge, RiskBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { InfoTip } from "@/components/ui/info-tip";
import { SelectField } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-views";
import { useHistoryQuery } from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type { EdgeModelKey, HistoryItem, RiskLevel } from "@/types/api";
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

export function HistoryPage() {
  const {
    t,
    formatNumber,
    formatPercent,
    localizeRecommendation,
    localizeRiskLevel,
    localizeVerdict,
  } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const riskFilter = parseRiskParam(searchParams.get("risk_level"));
  const modelFilter = parseModelParam(searchParams.get("model"));
  const offset = parseOffsetParam(searchParams.get("offset"));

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

  const expandedItem = useMemo(
    () => query.data?.items.find((item) => item.record_id === expandedId) ?? null,
    [query.data, expandedId],
  );

  const columns = useMemo<ColumnDef<HistoryItem, unknown>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: t.history.tableCols.time,
        cell: ({ row }) => (
          <span className="font-mono-data text-xs whitespace-nowrap">
            {row.original.created_at.replace("T", " ").slice(0, 19)}
          </span>
        ),
      },
      {
        accessorKey: "model_used",
        header: t.history.tableCols.model,
        cell: ({ row }) => (
          <span className="text-xs font-semibold">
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
          <span className="font-mono-data font-bold">
            {formatPercent(row.original.probability.terlambat)}
          </span>
        ),
      },
      {
        id: "details",
        header: t.history.tableCols.details,
        enableSorting: false,
        cell: ({ row }) => {
          const isOpen = expandedId === row.original.record_id;
          return (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExpandedId(isOpen ? null : row.original.record_id)}
              rightIcon={
                isOpen ? (
                  <CaretUp size={13} weight="bold" aria-hidden="true" />
                ) : (
                  <CaretDown size={13} weight="bold" aria-hidden="true" />
                )
              }
            >
              {isOpen ? t.history.collapseDetails : t.history.expandDetails}
            </Button>
          );
        },
      },
    ],
    [t, expandedId, formatNumber, formatPercent, localizeRiskLevel],
  );

  const modelFilterOptions = [
    { value: "all", label: t.common.all },
    ...EDGE_MODELS.map((key) => ({ value: key, label: t.common.models[key] })),
  ];

  const data = query.data;
  const rangeStart = data && data.meta.total > 0 ? data.meta.offset + 1 : 0;
  const rangeEnd = data ? Math.min(data.meta.offset + data.items.length, data.meta.total) : 0;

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

      <Card>
        <CardContent className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[var(--foreground)]">
              {t.history.filterRiskLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={riskFilter === undefined ? "primary" : "outline"}
                size="sm"
                onClick={() => updateParams({ risk_level: null, offset: 0 })}
              >
                {t.common.all}
              </Button>
              {RISK_LEVELS.map((lvl) => (
                <Button
                  key={lvl}
                  variant={riskFilter === lvl ? "primary" : "outline"}
                  size="sm"
                  onClick={() => updateParams({ risk_level: lvl, offset: 0 })}
                >
                  {localizeRiskLevel(lvl)}
                </Button>
              ))}
            </div>
          </div>

          <div className="w-full md:w-64 space-y-1">
            <label
              htmlFor="history-model-filter"
              className="block text-xs font-bold text-[var(--foreground)]"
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
            />
          </div>
        </CardContent>
      </Card>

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
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryTotal}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold">
                {formatNumber(data.summary.total_records, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryDelayed}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-high)]">
                {formatNumber(data.summary.terlambat_count, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryOnTime}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-low)]">
                {formatNumber(data.summary.tepat_waktu_count, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.history.summaryHighRisk}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--primary)]">
                {formatNumber(data.summary.high_risk_count, 0)}
              </p>
            </Card>
          </div>

          {data.items.length === 0 ? (
            <EmptyState
              title={t.history.emptyTitle}
              description={t.history.emptyBody}
              action={
                <Button asChild size="sm">
                  <Link to="/" className="inline-flex items-center justify-center gap-2">
                    <Package size={15} weight="bold" aria-hidden="true" />
                    <span>{t.history.emptyCta}</span>
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <DataTable columns={columns} data={data.items} ariaLabel={t.history.title} />

              {expandedItem ? (
                <Card variant="framed">
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-mono">
                        {expandedItem.record_id} | {localizeVerdict(expandedItem.prediction_code)}
                      </CardTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedId(null)}
                      leftIcon={<X size={14} weight="bold" aria-hidden="true" />}
                    >
                      {t.common.close}
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {REQUIRED_FEATURE_COLUMNS.map((col) => (
                        <div
                          key={col}
                          className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-2.5"
                        >
                          <dt className="text-[11px] font-mono text-[var(--muted-foreground)] truncate">
                            {col}
                          </dt>
                          <dd className="mt-0.5 text-sm font-bold font-mono-data text-[var(--foreground)]">
                            {String(expandedItem.features[col])}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3 text-xs leading-relaxed text-[var(--foreground)]">
                      {localizeRecommendation(
                        expandedItem.prediction_code,
                        expandedItem.features.Discount_offered,
                        expandedItem.features.Weight_in_gms,
                        expandedItem.recommendation,
                      )}
                    </p>
                  </CardContent>
                </Card>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-mono-data text-xs text-[var(--muted-foreground)]">
                  {t.history.showingRange} {rangeStart}-{rangeEnd} / {data.meta.total}
                </p>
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
          )}
        </>
      ) : null}
    </div>
  );
}
