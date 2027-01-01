import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle,
  DownloadSimple,
  FileCsv,
  Play,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { Badge, RiskBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { InfoTip } from "@/components/ui/info-tip";
import { FormField } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-views";
import { usePredictBatchMutation } from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type { BatchPredictItemResponse, EdgeModelKey, ShipmentFeatures } from "@/types/api";
import {
  buildBatchResultCsv,
  generateTemplateCsv,
  parseShipmentCsv,
  type CsvParseResult,
} from "@/utils/csv";
import { formatApiError } from "@/utils/localize";
import { EDGE_MODELS } from "@/utils/schema";

interface BatchResultRow {
  rowNumber: number;
  features: ShipmentFeatures;
  result: BatchPredictItemResponse;
}

interface BatchPreviewRow {
  rowNumber: number;
  features: ShipmentFeatures;
}

async function readFileAsText(file: File): Promise<string> {
  // Preserve leading UTF-8 BOM bytes so parseShipmentCsv can detect and report BOM cleanup.
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  if (typeof file.arrayBuffer === "function") {
    return decoder.decode(await file.arrayBuffer());
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(decoder.decode(reader.result));
      } else {
        resolve(String(reader.result ?? ""));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

function triggerCsvDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function BatchPage() {
  const { t, formatNumber, formatPercent, localizeRiskLevel, localizeVerdict } = useLanguage();
  const mutation = usePredictBatchMutation();

  const [model, setModel] = useState<EdgeModelKey>("random_forest");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ShipmentFeatures[]>([]);
  const [bomStripped, setBomStripped] = useState(false);
  const [parseError, setParseError] = useState<Extract<CsvParseResult, { ok: false }> | null>(null);

  const loadCsvText = (text: string, sourceLabel: string) => {
    mutation.reset();
    const parsed = parseShipmentCsv(text);
    setFileName(sourceLabel);
    if (!parsed.ok) {
      setParsedRows([]);
      setBomStripped(false);
      setParseError(parsed);
      return;
    }
    setParseError(null);
    setParsedRows(parsed.rows);
    setBomStripped(parsed.bomStripped);
  };

  const handleFileAccepted = (file: File) => {
    void readFileAsText(file).then((text) => loadCsvText(text, file.name));
  };

  const handleLoadSample = () => {
    loadCsvText(generateTemplateCsv(), "shipguard_sample_5rows.csv");
  };

  const handleDownloadTemplate = () => {
    triggerCsvDownload(generateTemplateCsv(), "shipguard_batch_template.csv");
  };

  const handleClear = () => {
    setFileName(null);
    setParsedRows([]);
    setBomStripped(false);
    setParseError(null);
    mutation.reset();
  };

  const handleRunBatch = () => {
    if (parsedRows.length === 0) return;
    mutation.mutate({ model, items: parsedRows });
  };

  const handleExportResults = () => {
    if (!mutation.data) return;
    const csv = buildBatchResultCsv(parsedRows, mutation.data.results);
    triggerCsvDownload(csv, `shipguard_results_${mutation.data.batch_id}.csv`);
  };

  const modelOptions = EDGE_MODELS.map((key) => ({
    value: key,
    label:
      key === "random_forest"
        ? `${t.common.models[key]} (${t.common.recommendedTag})`
        : t.common.models[key],
  }));

  const previewData = useMemo<BatchPreviewRow[]>(
    () => parsedRows.map((features, index) => ({ rowNumber: index + 1, features })),
    [parsedRows],
  );

  const resultData = useMemo<BatchResultRow[]>(() => {
    if (!mutation.data) return [];
    return mutation.data.results
      .map((result) => {
        const features = parsedRows[result.row_index];
        return features ? { rowNumber: result.row_index + 1, features, result } : null;
      })
      .filter((entry): entry is BatchResultRow => entry !== null);
  }, [mutation.data, parsedRows]);

  const previewColumns = useMemo<ColumnDef<BatchPreviewRow, unknown>[]>(
    () => [
      {
        accessorKey: "rowNumber",
        header: t.batch.tableCols.row,
        cell: ({ row }) => <span className="font-mono-data">#{row.original.rowNumber}</span>,
      },
      {
        id: "route",
        header: t.batch.tableCols.route,
        enableSorting: false,
        cell: ({ row }) => (
          <span>
            Block {row.original.features.Warehouse_block} / {row.original.features.Mode_of_Shipment}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.features.Discount_offered,
        id: "discount",
        header: t.batch.tableCols.discount,
        cell: ({ row }) => (
          <span className="font-mono-data">{row.original.features.Discount_offered}%</span>
        ),
      },
      {
        accessorFn: (row) => row.features.Weight_in_gms,
        id: "weight",
        header: t.batch.tableCols.weight,
        cell: ({ row }) => (
          <span className="font-mono-data">
            {formatNumber(row.original.features.Weight_in_gms, 0)} g
          </span>
        ),
      },
      {
        accessorFn: (row) => row.features.Product_importance,
        id: "priority",
        header: t.batch.tableCols.priority,
        cell: ({ row }) => (
          <Badge tone="neutral">
            {t.predict.importanceOptions[row.original.features.Product_importance]}
          </Badge>
        ),
      },
    ],
    [t, formatNumber],
  );

  const resultColumns = useMemo<ColumnDef<BatchResultRow, unknown>[]>(
    () => [
      {
        accessorKey: "rowNumber",
        header: t.batch.tableCols.row,
        cell: ({ row }) => <span className="font-mono-data">#{row.original.rowNumber}</span>,
      },
      {
        id: "route",
        header: t.batch.tableCols.route,
        enableSorting: false,
        cell: ({ row }) => (
          <span>
            Block {row.original.features.Warehouse_block} / {row.original.features.Mode_of_Shipment}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.features.Discount_offered,
        id: "discount",
        header: t.batch.tableCols.discount,
        cell: ({ row }) => (
          <span className="font-mono-data">{row.original.features.Discount_offered}%</span>
        ),
      },
      {
        accessorFn: (row) => row.features.Weight_in_gms,
        id: "weight",
        header: t.batch.tableCols.weight,
        cell: ({ row }) => (
          <span className="font-mono-data">
            {formatNumber(row.original.features.Weight_in_gms, 0)} g
          </span>
        ),
      },
      {
        accessorFn: (row) => row.result.prediction_code,
        id: "verdict",
        header: t.batch.tableCols.verdict,
        cell: ({ row }) => (
          <span className="font-semibold">
            {localizeVerdict(row.original.result.prediction_code)}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.result.probability.terlambat,
        id: "probDelayed",
        header: t.batch.tableCols.probDelayed,
        meta: { helpTerm: "delay_probability" },
        cell: ({ row }) => (
          <span className="font-mono-data font-bold">
            {formatPercent(row.original.result.probability.terlambat)}
          </span>
        ),
      },
      {
        accessorFn: (row) => row.result.risk_level,
        id: "risk",
        header: t.batch.tableCols.risk,
        meta: { helpTerm: "risk_level" },
        cell: ({ row }) => (
          <RiskBadge
            risk={row.original.result.risk_level}
            label={localizeRiskLevel(row.original.result.risk_level)}
          />
        ),
      },
    ],
    [t, formatNumber, formatPercent, localizeRiskLevel, localizeVerdict],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              {t.batch.title}
            </h1>
            <InfoTip term="csv_bom_batch" />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.batch.subtitle}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap sm:flex-nowrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            leftIcon={<DownloadSimple size={15} weight="bold" aria-hidden="true" />}
            className="whitespace-nowrap"
          >
            {t.batch.downloadTemplate}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleLoadSample}
            leftIcon={<FileCsv size={15} weight="bold" aria-hidden="true" />}
            className="whitespace-nowrap"
          >
            {t.batch.loadSample}
          </Button>
        </div>
      </header>

      <Card>
        <CardContent className="space-y-5">
          <div className="max-w-sm">
            <FormField
              id="batch-model"
              label={t.batch.modelLabel}
              labelAddon={<InfoTip term="edge_models" />}
            >
              <SelectField
                value={model}
                onValueChange={(v) => setModel(v as EdgeModelKey)}
                options={modelOptions}
                ariaLabel={t.batch.modelLabel}
              />
            </FormField>
          </div>

          <FileDropzone
            idleText={t.batch.dropzoneIdle}
            activeText={t.batch.dropzoneActive}
            hintText={t.batch.dropzoneHint}
            browseLabel={t.batch.browseButton}
            invalidTypeMessage={t.batch.errors.notCsv}
            onFileAccepted={handleFileAccepted}
            disabled={mutation.isPending}
          />

          {parseError ? (
            <div
              role="alert"
              className="space-y-2 rounded-[4px] border border-[var(--risk-high)] bg-[var(--risk-high-bg)] p-4 text-xs text-[var(--risk-high)]"
            >
              <div className="flex items-center gap-2 font-bold">
                <WarningCircle size={16} weight="bold" className="shrink-0" aria-hidden="true" />
                <span>
                  {parseError.code === "EMPTY_FILE"
                    ? t.batch.errors.emptyFile
                    : parseError.code === "MISSING_COLUMNS"
                      ? t.batch.errors.missingColumns
                      : parseError.code === "TOO_MANY_ROWS"
                        ? `${t.batch.errors.tooManyRows} (${parseError.rowCount ?? 0})`
                        : t.batch.errors.invalidRows}
                </span>
              </div>
              {parseError.missingColumns && parseError.missingColumns.length > 0 ? (
                <p className="font-mono">{parseError.missingColumns.join(", ")}</p>
              ) : null}
              {parseError.rowErrors.length > 0 ? (
                <ul className="list-disc pl-5 space-y-0.5 font-mono">
                  {parseError.rowErrors.slice(0, 8).map((err, idx) => (
                    <li key={`${err.rowNumber}-${err.field}-${idx}`}>
                      Row {err.rowNumber} ({err.field}): {err.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {parsedRows.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[var(--foreground)]">{fileName}</span>
                <Badge tone="brand">
                  {parsedRows.length} {t.batch.validRowsBadge}
                </Badge>
                {bomStripped ? (
                  <Badge
                    tone="low"
                    icon={<CheckCircle size={13} weight="bold" aria-hidden="true" />}
                  >
                    {t.batch.bomNotice}
                  </Badge>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleRunBatch}
                  disabled={mutation.isPending}
                  leftIcon={<Play size={14} weight="bold" aria-hidden="true" />}
                >
                  {mutation.isPending ? t.batch.runningBatch : t.batch.runBatch}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClear}
                  disabled={mutation.isPending}
                  leftIcon={<Trash size={14} weight="bold" aria-hidden="true" />}
                >
                  {t.batch.clearFile}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {mutation.isPending ? <LoadingState message={t.batch.runningBatch} /> : null}

      {mutation.isError ? (
        <ErrorState
          title={t.common.networkErrorTitle}
          message={formatApiError(mutation.error, t)}
          retryLabel={t.common.retry}
          onRetry={handleRunBatch}
        />
      ) : null}

      {!mutation.isPending && parsedRows.length === 0 && !parseError ? (
        <EmptyState title={t.batch.emptyTitle} description={t.batch.emptyBody} />
      ) : null}

      {mutation.data ? (
        <section className="space-y-4" aria-live="polite">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.batch.summaryTotal}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold">
                {formatNumber(mutation.data.summary.total_items, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.batch.summaryDelayed}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-high)]">
                {formatNumber(mutation.data.summary.terlambat_count, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.batch.summaryOnTime}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--risk-low)]">
                {formatNumber(mutation.data.summary.tepat_waktu_count, 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--muted-foreground)]">{t.batch.summaryDelayRate}</p>
              <p className="font-mono-data mt-1 text-2xl font-bold text-[var(--primary)]">
                {formatPercent(mutation.data.summary.terlambat_pct, true)}
              </p>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportResults}
              leftIcon={<DownloadSimple size={15} weight="bold" aria-hidden="true" />}
            >
              {t.batch.exportResults}
            </Button>
          </div>

          <DataTable
            columns={resultColumns}
            data={resultData}
            ariaLabel={t.batch.title}
            initialSorting={[{ id: "probDelayed", desc: true }]}
          />
        </section>
      ) : parsedRows.length > 0 && !mutation.isPending ? (
        <DataTable columns={previewColumns} data={previewData} ariaLabel={t.batch.title} />
      ) : null}
    </div>
  );
}
