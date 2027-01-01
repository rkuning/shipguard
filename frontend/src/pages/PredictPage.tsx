import { useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowCounterClockwise,
  CheckCircle,
  Package,
  PaperPlaneTilt,
  Scales,
  Tag,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge, RiskBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoTip, TermLabel } from "@/components/ui/info-tip";
import { FormField, Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-views";
import {
  useCompareModelsMutation,
  usePredictSingleMutation,
} from "@/hooks/useShipGuardQueries";
import { useLanguage } from "@/i18n/LanguageContext";
import type {
  EdgeModelKey,
  Gender,
  ModeOfShipment,
  PredictRequest,
  ProductImportance,
  ShipmentFeatures,
  WarehouseBlock,
} from "@/types/api";
import { analyzeShipmentDrivers, detectOutOfDistribution } from "@/utils/drivers";
import { formatApiError } from "@/utils/localize";
import { SHIPMENT_PRESETS } from "@/utils/presets";
import type { ShipmentPreset } from "@/utils/presets";
import {
  EDGE_MODELS,
  GENDERS,
  PRODUCT_IMPORTANCES,
  SHIPMENT_MODES,
  WAREHOUSE_BLOCKS,
  shipmentFeaturesSchema,
  validateShipmentFeatures,
} from "@/utils/schema";

interface FormDraft {
  Warehouse_block: WarehouseBlock;
  Mode_of_Shipment: ModeOfShipment;
  Customer_care_calls: string;
  Customer_rating: string;
  Cost_of_the_Product: string;
  Prior_purchases: string;
  Product_importance: ProductImportance;
  Gender: Gender;
  Discount_offered: string;
  Weight_in_gms: string;
}

type FieldErrors = Partial<Record<keyof ShipmentFeatures, string>>;

function featuresToDraft(f: ShipmentFeatures): FormDraft {
  return {
    Warehouse_block: f.Warehouse_block,
    Mode_of_Shipment: f.Mode_of_Shipment,
    Customer_care_calls: String(f.Customer_care_calls),
    Customer_rating: String(f.Customer_rating),
    Cost_of_the_Product: String(f.Cost_of_the_Product),
    Prior_purchases: String(f.Prior_purchases),
    Product_importance: f.Product_importance,
    Gender: f.Gender,
    Discount_offered: String(f.Discount_offered),
    Weight_in_gms: String(f.Weight_in_gms),
  };
}

function parseDraftNumber(raw: string): number {
  if (raw.trim() === "") return Number.NaN;
  return Number(raw);
}

function draftToRawPayload(draft: FormDraft) {
  return {
    Warehouse_block: draft.Warehouse_block,
    Mode_of_Shipment: draft.Mode_of_Shipment,
    Customer_care_calls: parseDraftNumber(draft.Customer_care_calls),
    Customer_rating: parseDraftNumber(draft.Customer_rating),
    Cost_of_the_Product: parseDraftNumber(draft.Cost_of_the_Product),
    Prior_purchases: parseDraftNumber(draft.Prior_purchases),
    Product_importance: draft.Product_importance,
    Gender: draft.Gender,
    Discount_offered: parseDraftNumber(draft.Discount_offered),
    Weight_in_gms: parseDraftNumber(draft.Weight_in_gms),
  };
}

const DEFAULT_PRESET = SHIPMENT_PRESETS[0]!;

const PRESET_ICONS: Record<ShipmentPreset["id"], typeof Tag> = {
  high_discount: Tag,
  standard_safe: CheckCircle,
  mid_weight: Package,
};

export function PredictPage() {
  const { lang, t, formatPercent, localizeRecommendation, localizeRiskLevel, localizeVerdict } =
    useLanguage();
  const mutation = usePredictSingleMutation();
  const compareMutation = useCompareModelsMutation();

  const [model, setModel] = useState<EdgeModelKey>("random_forest");
  const [activePreset, setActivePreset] = useState<ShipmentPreset["id"] | null>(DEFAULT_PRESET.id);
  const [draft, setDraft] = useState<FormDraft>(() => featuresToDraft(DEFAULT_PRESET.features));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [submittedFeatures, setSubmittedFeatures] = useState<ShipmentFeatures | null>(null);
  const lastSubmittedRef = useRef<PredictRequest | null>(null);

  const runPrediction = (payload: PredictRequest) => {
    compareMutation.reset();
    lastSubmittedRef.current = payload;
    setSubmittedFeatures(payload.features);
    const started = performance.now();
    mutation.mutate(payload, {
      onSettled: () => {
        setLatencyMs(Math.max(1, Math.round(performance.now() - started)));
      },
    });
  };

  const validateCurrentDraft = (): ShipmentFeatures | null => {
    const validation = validateShipmentFeatures(draftToRawPayload(draft));
    if (!validation.ok) {
      const nextErrors: FieldErrors = {};
      for (const issue of validation.issues) {
        if (issue.field !== "form" && !nextErrors[issue.field]) {
          nextErrors[issue.field] = issue.message;
        }
      }
      setErrors(nextErrors);
      return null;
    }
    setErrors({});
    return validation.data;
  };

  const handleCompareModels = () => {
    const valid = validateCurrentDraft();
    if (!valid) return;
    mutation.reset();
    setLatencyMs(null);
    setSubmittedFeatures(valid);
    compareMutation.mutate(valid);
  };

  const applyPreset = (preset: ShipmentPreset) => {
    setActivePreset(preset.id);
    setModel(preset.model);
    setDraft(featuresToDraft(preset.features));
    setErrors({});
  };

  const handleReset = () => {
    setActivePreset(DEFAULT_PRESET.id);
    setModel("random_forest");
    setDraft(featuresToDraft(DEFAULT_PRESET.features));
    setErrors({});
    setLatencyMs(null);
    setSubmittedFeatures(null);
    mutation.reset();
    compareMutation.reset();
  };

  const updateField = <K extends keyof FormDraft>(field: K, value: FormDraft[K]) => {
    setActivePreset(null);
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validateNumericField = (field: keyof ShipmentFeatures) => {
    const raw = draftToRawPayload(draft);
    const fieldSchema = shipmentFeaturesSchema.shape[field];
    const parsed = fieldSchema.safeParse(raw[field]);
    setErrors((prev) => {
      const next = { ...prev };
      if (parsed.success) {
        delete next[field];
      } else {
        next[field] = parsed.error.issues[0]?.message ?? t.predict.validationSummary;
      }
      return next;
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const valid = validateCurrentDraft();
    if (!valid) return;
    runPrediction({ model, features: valid });
  };

  const modelOptions = EDGE_MODELS.map((key) => ({
    value: key,
    label:
      key === "random_forest"
        ? `${t.common.models[key]} (${t.common.recommendedTag})`
        : t.common.models[key],
  }));

  const hasErrors = Object.keys(errors).length > 0;
  const result = mutation.data;
  const isDelayed = result?.prediction_code === 1;
  const drivers = submittedFeatures ? analyzeShipmentDrivers(submittedFeatures, lang) : [];
  const oodWarnings = submittedFeatures ? detectOutOfDistribution(submittedFeatures, lang) : [];
  const compareResults = compareMutation.data;
  const compareUnanimous =
    compareResults && compareResults.length > 0
      ? compareResults.every((item) => item.prediction_code === compareResults[0]?.prediction_code)
      : true;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
          {t.predict.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.predict.subtitle}
        </p>
      </header>

      <section aria-label={t.predict.presetsHeading} className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
          {t.predict.presetsHeading}
        </p>
        <div className="flex flex-wrap gap-2">
          {SHIPMENT_PRESETS.map((preset) => {
            const Icon = PRESET_ICONS[preset.id];
            const isSelected = activePreset === preset.id;
            return (
              <Button
                key={preset.id}
                variant={isSelected ? "primary" : "outline"}
                size="sm"
                onClick={() => applyPreset(preset)}
                leftIcon={<Icon size={15} weight={isSelected ? "bold" : "regular"} aria-hidden="true" />}
              >
                {t.predict.presetNames[preset.id]}
              </Button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7">
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <FormField
                id="predict-model"
                label={t.predict.modelLabel}
                labelAddon={<InfoTip term="edge_models" />}
                hint={t.predict.modelHint}
              >
                <SelectField
                  value={model}
                  onValueChange={(v) => setModel(v as EdgeModelKey)}
                  options={modelOptions}
                  ariaLabel={t.predict.modelLabel}
                />
              </FormField>

              {hasErrors ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-[4px] border border-[var(--risk-high)] bg-[var(--risk-high-bg)] px-3 py-2.5 text-xs font-semibold text-[var(--risk-high)]"
                >
                  <WarningCircle size={16} weight="bold" className="shrink-0" aria-hidden="true" />
                  <span>{t.predict.validationSummary}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="field-discount"
                  label={t.predict.fields.Discount_offered.label}
                  hint={t.predict.fields.Discount_offered.hint}
                  error={errors.Discount_offered}
                >
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    value={draft.Discount_offered}
                    onChange={(e) => updateField("Discount_offered", e.target.value)}
                    onBlur={() => validateNumericField("Discount_offered")}
                  />
                </FormField>

                <FormField
                  id="field-weight"
                  label={t.predict.fields.Weight_in_gms.label}
                  hint={t.predict.fields.Weight_in_gms.hint}
                  error={errors.Weight_in_gms}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={50000}
                    value={draft.Weight_in_gms}
                    onChange={(e) => updateField("Weight_in_gms", e.target.value)}
                    onBlur={() => validateNumericField("Weight_in_gms")}
                  />
                </FormField>

                <FormField
                  id="field-cost"
                  label={t.predict.fields.Cost_of_the_Product.label}
                  hint={t.predict.fields.Cost_of_the_Product.hint}
                  error={errors.Cost_of_the_Product}
                >
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={10000}
                    value={draft.Cost_of_the_Product}
                    onChange={(e) => updateField("Cost_of_the_Product", e.target.value)}
                    onBlur={() => validateNumericField("Cost_of_the_Product")}
                  />
                </FormField>

                <FormField
                  id="field-importance"
                  label={t.predict.fields.Product_importance.label}
                  hint={t.predict.fields.Product_importance.hint}
                >
                  <SelectField
                    value={draft.Product_importance}
                    onValueChange={(v) => updateField("Product_importance", v as ProductImportance)}
                    options={PRODUCT_IMPORTANCES.map((v) => ({
                      value: v,
                      label: t.predict.importanceOptions[v],
                    }))}
                  />
                </FormField>

                <FormField
                  id="field-warehouse"
                  label={t.predict.fields.Warehouse_block.label}
                  hint={t.predict.fields.Warehouse_block.hint}
                >
                  <SelectField
                    value={draft.Warehouse_block}
                    onValueChange={(v) => updateField("Warehouse_block", v as WarehouseBlock)}
                    options={WAREHOUSE_BLOCKS.map((v) => ({ value: v, label: `Block ${v}` }))}
                  />
                </FormField>

                <FormField
                  id="field-mode"
                  label={t.predict.fields.Mode_of_Shipment.label}
                  hint={t.predict.fields.Mode_of_Shipment.hint}
                >
                  <SelectField
                    value={draft.Mode_of_Shipment}
                    onValueChange={(v) => updateField("Mode_of_Shipment", v as ModeOfShipment)}
                    options={SHIPMENT_MODES.map((v) => ({ value: v, label: v }))}
                  />
                </FormField>

                <FormField
                  id="field-calls"
                  label={t.predict.fields.Customer_care_calls.label}
                  hint={t.predict.fields.Customer_care_calls.hint}
                  error={errors.Customer_care_calls}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={15}
                    value={draft.Customer_care_calls}
                    onChange={(e) => updateField("Customer_care_calls", e.target.value)}
                    onBlur={() => validateNumericField("Customer_care_calls")}
                  />
                </FormField>

                <FormField
                  id="field-rating"
                  label={t.predict.fields.Customer_rating.label}
                  hint={t.predict.fields.Customer_rating.hint}
                  error={errors.Customer_rating}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={5}
                    value={draft.Customer_rating}
                    onChange={(e) => updateField("Customer_rating", e.target.value)}
                    onBlur={() => validateNumericField("Customer_rating")}
                  />
                </FormField>

                <FormField
                  id="field-prior"
                  label={t.predict.fields.Prior_purchases.label}
                  hint={t.predict.fields.Prior_purchases.hint}
                  error={errors.Prior_purchases}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={draft.Prior_purchases}
                    onChange={(e) => updateField("Prior_purchases", e.target.value)}
                    onBlur={() => validateNumericField("Prior_purchases")}
                  />
                </FormField>

                <FormField
                  id="field-gender"
                  label={t.predict.fields.Gender.label}
                  hint={t.predict.fields.Gender.hint}
                >
                  <SelectField
                    value={draft.Gender}
                    onValueChange={(v) => updateField("Gender", v as Gender)}
                    options={GENDERS.map((v) => ({ value: v, label: t.predict.genderOptions[v] }))}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border)]">
                <Button
                  type="submit"
                  disabled={mutation.isPending || compareMutation.isPending}
                  leftIcon={<PaperPlaneTilt size={16} weight="bold" aria-hidden="true" />}
                >
                  {mutation.isPending ? t.predict.submittingButton : t.predict.submitButton}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={mutation.isPending || compareMutation.isPending}
                  onClick={handleCompareModels}
                  leftIcon={<Scales size={16} weight="bold" aria-hidden="true" />}
                >
                  {compareMutation.isPending ? t.predict.comparingButton : t.predict.compareButton}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleReset}
                  leftIcon={<ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />}
                >
                  {t.common.reset}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          {mutation.isPending ? <LoadingState message={t.predict.submittingButton} /> : null}

          {mutation.isError ? (
            <ErrorState
              title={t.common.networkErrorTitle}
              message={formatApiError(mutation.error, t)}
              retryLabel={t.common.retry}
              onRetry={() => {
                if (lastSubmittedRef.current) {
                  runPrediction(lastSubmittedRef.current);
                }
              }}
            />
          ) : null}

          {!mutation.isPending &&
          !compareMutation.isPending &&
          !mutation.isError &&
          !compareMutation.isError &&
          !result &&
          !compareResults ? (
            <EmptyState title={t.predict.resultEmptyTitle} description={t.predict.resultEmptyBody} />
          ) : null}

          {compareMutation.isPending ? (
            <LoadingState message={t.predict.comparingButton} />
          ) : null}

          {compareMutation.isError ? (
            <ErrorState
              title={t.common.networkErrorTitle}
              message={formatApiError(compareMutation.error, t)}
              retryLabel={t.common.retry}
              onRetry={handleCompareModels}
            />
          ) : null}

          {(result || compareResults) && oodWarnings.length > 0 ? (
            <div
              data-testid="ood-warning-box"
              role="status"
              className="sg-panel-enter space-y-2 rounded-[4px] border border-[var(--risk-med)] bg-[var(--risk-med-bg)] p-3.5 text-xs"
            >
              <div className="flex items-start gap-2 font-bold text-[var(--risk-med)]">
                <WarningCircle
                  size={16}
                  weight="bold"
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{t.predict.oodHeading}</span>
              </div>
              <p className="leading-relaxed text-[var(--foreground)]">{t.predict.oodIntro}</p>
              <ul className="space-y-1 font-mono text-[11px] text-[var(--foreground)]">
                {oodWarnings.map((item) => (
                  <li key={item.field} className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-sans font-semibold">{item.label}</span>
                    <span>
                      {item.valueText} ({t.predict.oodTrainRangeLabel}: {item.rangeText})
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                {t.predict.oodFooterNote}
              </p>
            </div>
          ) : null}

          {result ? (
            <Card key={result.record_id} variant="framed" aria-live="polite" className="sg-panel-enter">
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                    {t.predict.verdictLabel}
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <RiskBadge
                      risk={result.risk_level}
                      label={localizeRiskLevel(result.risk_level)}
                    />
                    <InfoTip term="risk_level" />
                  </div>
                </div>
                <div>
                  <CardTitle className="text-xl sm:text-2xl">
                    {localizeVerdict(result.prediction_code)}
                  </CardTitle>
                  <CardDescription className="font-mono">
                    {t.common.models[result.model_used]}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <TermLabel term="delay_probability">{t.predict.probDelayedLabel}</TermLabel>
                      <span className="font-mono tabular-nums text-sm font-bold text-[var(--risk-high)]">
                        {formatPercent(result.probability.terlambat)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
                      <div
                        className="h-full rounded-[2px] bg-[var(--risk-high)] transition-[width] duration-300 ease-[var(--ease-out)]"
                        style={{ width: `${Math.round(result.probability.terlambat * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{t.predict.probOnTimeLabel}</span>
                      <span className="font-mono tabular-nums text-sm font-bold text-[var(--risk-low)]">
                        {formatPercent(result.probability.tepat_waktu)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--muted)]">
                      <div
                        className="h-full rounded-[2px] bg-[var(--risk-low)] transition-[width] duration-300 ease-[var(--ease-out)]"
                        style={{ width: `${Math.round(result.probability.tepat_waktu * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  data-testid="recommendation-box"
                  className="space-y-1 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-3.5"
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--foreground)]">
                    {t.predict.recommendationTitle}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--foreground)]">
                    {localizeRecommendation(
                      result.prediction_code,
                      submittedFeatures?.Discount_offered ?? 0,
                      submittedFeatures?.Weight_in_gms ?? 0,
                      result.recommendation,
                    )}
                  </p>
                </div>

                {drivers.length > 0 ? (
                  <div
                    data-testid="drivers-box"
                    className="space-y-2 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-3.5"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--foreground)]">
                      {t.predict.driversHeading}
                    </p>
                    <ul className="space-y-2">
                      {drivers.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-2.5 space-y-1 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-[var(--foreground)]">{item.label}</span>
                            <Badge tone={item.tone}>
                              {item.tone === "high"
                                ? t.common.riskLevels.Tinggi
                                : item.tone === "med"
                                  ? t.common.riskLevels.Sedang
                                  : item.tone === "low"
                                    ? t.common.riskLevels.Rendah
                                    : t.predict.driverInfoTag}
                            </Badge>
                          </div>
                          <p className="text-[11px] leading-snug text-[var(--muted-foreground)]">
                            {item.detail}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <Accordion type="single" collapsible>
                  <AccordionItem value="technical">
                    <AccordionTrigger>{t.predict.technicalTitle}</AccordionTrigger>
                    <AccordionContent className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--muted-foreground)]">
                          {t.predict.technicalCodeLabel}
                        </span>
                        <Badge tone={isDelayed ? "high" : "low"} className="font-mono">
                          {result.prediction_code} ({isDelayed ? t.common.delayed : t.common.onTime})
                        </Badge>
                      </div>
                      <div className="space-y-0.5 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] p-2.5">
                        <p className="font-bold text-[var(--foreground)]">
                          <TermLabel term="inverted_target">
                            {t.predict.technicalTargetLabel}
                          </TermLabel>
                        </p>
                        <p className="text-[var(--muted-foreground)]">
                          {t.predict.technicalTargetNote}
                        </p>
                      </div>
                      <dl className="grid grid-cols-1 gap-1.5 font-mono text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[var(--muted-foreground)]">
                            {t.predict.technicalRecordLabel}
                          </dt>
                          <dd className="truncate font-semibold text-[var(--foreground)]">
                            {result.record_id}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[var(--muted-foreground)]">
                            {t.predict.technicalBatchLabel}
                          </dt>
                          <dd className="truncate font-semibold text-[var(--foreground)]">
                            {result.batch_id}
                          </dd>
                        </div>
                        {latencyMs !== null ? (
                          <div className="flex items-center justify-between gap-2">
                            <dt className="text-[var(--muted-foreground)]">
                              {t.predict.technicalLatencyLabel}
                            </dt>
                            <dd className="font-semibold text-[var(--foreground)]">
                              {latencyMs} ms
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          ) : null}

          {compareResults ? (
            <Card
              variant="framed"
              data-testid="compare-models-panel"
              aria-live="polite"
              className="sg-panel-enter"
            >
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm">
                    <TermLabel term="edge_models">{t.predict.compareHeading}</TermLabel>
                  </CardTitle>
                  <Badge tone={compareUnanimous ? "brand" : "med"}>
                    {compareUnanimous
                      ? t.predict.compareConsensusSame
                      : t.predict.compareConsensusSplit}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  {compareResults.map((entry) => (
                    <div
                      key={entry.model_used}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--muted)] px-3 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[var(--foreground)]">
                          {t.common.models[entry.model_used]}
                        </p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          {localizeVerdict(entry.prediction_code)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-data font-bold text-[var(--foreground)]">
                          {formatPercent(entry.probability.terlambat)}
                        </span>
                        <RiskBadge
                          risk={entry.risk_level}
                          label={localizeRiskLevel(entry.risk_level)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {!compareUnanimous ? (
                  <p className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-2.5 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                    {t.predict.compareSplitHint}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
