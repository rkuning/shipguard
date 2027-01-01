import type { Language } from "@/i18n/types";
import type {
  EdaMeasurementScale,
  EdaSummaryResponse,
  EvaluatedModelEntry,
  ModelEvaluationResponse,
} from "@/types/api";

const SCALE_EN: Record<string, string> = {
  Nominal: "Nominal",
  Ordinal: "Ordinal",
  Rasio: "Ratio",
  Interval: "Interval",
};

const ROLE_EN: Record<string, string> = {
  "ID (Dihapus)": "ID (Dropped)",
  Fitur: "Feature",
  Target: "Target",
};

const COLUMN_DESC_EN: Record<string, string> = {
  ID: "Sequential order number (1-10,999), dropped before model training",
  Warehouse_block: "Origin warehouse storage block (A, B, C, D, F)",
  Mode_of_Shipment: "Transport channel used for delivery (Flight, Road, Ship)",
  Customer_care_calls: "Number of customer inquiries logged for the shipment",
  Customer_rating: "Customer service rating score (1 to 5 scale)",
  Cost_of_the_Product: "Product price in USD",
  Prior_purchases: "Count of previous orders placed by the customer",
  Product_importance: "Handling priority assigned to the product (low, medium, high)",
  Gender: "Customer gender code (F, M)",
  Discount_offered: "Discount percentage offered on the order",
  Weight_in_gms: "Parcel weight measured in grams",
  "Reached.on.Time_Y.N": "Binary target label (1 = Delayed, 0 = On Time)",
};

const FAMILY_EN: Record<string, string> = {
  Probabilistik: "Probabilistic",
  "Pohon Keputusan": "Decision Tree",
  "Berbasis Jarak": "Instance-Based",
  "Instance-Based": "Instance-Based",
  Ensemble: "Ensemble",
};

function fmtInt(n: number): string {
  return n.toLocaleString("en-US");
}

export function localizeKeyFindings(eda: EdaSummaryResponse, lang: Language): string[] {
  if (lang === "id") return eda.key_findings;

  const discountBins = eda.breakdowns.by_discount_bin;
  const highDisc = discountBins.filter((b) => b.bin === "11-20%" || b.bin === ">20%");
  const lowDisc = discountBins.filter((b) => b.bin === "1-5%" || b.bin === "6-10%");
  const highDiscTotal = highDisc.reduce((sum, b) => sum + b.total, 0);
  const highDiscDelayed = highDisc.reduce((sum, b) => sum + b.delayed, 0);
  const lowDiscTotal = lowDisc.reduce((sum, b) => sum + b.total, 0);
  const lowDiscDelayed = lowDisc.reduce((sum, b) => sum + b.delayed, 0);
  const highDiscPct = highDiscTotal > 0 ? (highDiscDelayed / highDiscTotal) * 100 : 100;
  const lowDiscPct = lowDiscTotal > 0 ? (lowDiscDelayed / lowDiscTotal) * 100 : 0;

  const midWeight = eda.breakdowns.by_weight_bin.find((b) => b.bin === "2000-3999g");
  const heavyWeight = eda.breakdowns.by_weight_bin.find((b) => b.bin === "4000-5999g");

  const whRates = eda.breakdowns.by_warehouse_block.map((b) => b.delay_rate_pct);
  const modeRates = eda.breakdowns.by_mode_of_shipment.map((b) => b.delay_rate_pct);
  const whMin = whRates.length > 0 ? Math.min(...whRates) : 0;
  const whMax = whRates.length > 0 ? Math.max(...whRates) : 0;
  const modeMin = modeRates.length > 0 ? Math.min(...modeRates) : 0;
  const modeMax = modeRates.length > 0 ? Math.max(...modeRates) : 0;

  const prioHigh = eda.breakdowns.by_product_importance.find((b) => b.category === "high");
  const prioLow = eda.breakdowns.by_product_importance.find((b) => b.category === "low");
  const prioMed = eda.breakdowns.by_product_importance.find((b) => b.category === "medium");

  return [
    `Orders with Discount_offered > 10% (n=${fmtInt(highDiscTotal)}) record a ${highDiscPct.toFixed(2)}% delay rate, far above <= 10% discounts (${lowDiscPct.toFixed(2)}%).`,
    `Parcel weight follows a non-linear pattern: 2,000-3,999 g parcels (n=${fmtInt(midWeight?.total ?? 0)}) hit ${(midWeight?.delay_rate_pct ?? 0).toFixed(2)}% delays, whereas 4,000-5,999 g drops to ${(heavyWeight?.delay_rate_pct ?? 0).toFixed(2)}%.`,
    `Delay rates stay nearly uniform across warehouse blocks (${whMin.toFixed(2)}%-${whMax.toFixed(2)}%) and shipping modes (${modeMin.toFixed(2)}%-${modeMax.toFixed(2)}%).`,
    `High-importance products show elevated delays (${(prioHigh?.delay_rate_pct ?? 0).toFixed(2)}%) compared with low (${(prioLow?.delay_rate_pct ?? 0).toFixed(2)}%) and medium (${(prioMed?.delay_rate_pct ?? 0).toFixed(2)}%).`,
  ];
}

export function localizeMeasurementScale(
  item: EdaMeasurementScale,
  lang: Language,
): EdaMeasurementScale {
  if (lang === "id") return item;
  return {
    column: item.column,
    scale: SCALE_EN[item.scale] ?? item.scale,
    role: ROLE_EN[item.role] ?? item.role,
    description: COLUMN_DESC_EN[item.column] ?? item.description,
  };
}

export function localizeCausalityNote(note: string, lang: Language): string {
  if (lang === "id") return note;
  return "Pearson correlation measures linear statistical association and does not by itself prove single-factor causality.";
}

export function localizeSelectionRationale(
  evalData: ModelEvaluationResponse,
  lang: Language,
): string {
  if (lang === "id") return evalData.selection_rationale;
  const winner = evalData.models.find((m) => m.key === evalData.recommended_model);
  if (!winner) return evalData.selection_rationale;
  return `${winner.name} is selected as the recommended edge model for achieving the strongest balance across F1-Score (${winner.test_metrics.f1_score.toFixed(4)}), Delayed Recall (${winner.test_metrics.recall.toFixed(4)}), and ROC-AUC (${winner.test_metrics.roc_auc.toFixed(4)}) on ${fmtInt(evalData.split.test_rows)} held-out test rows while staying under the 10 ms Workers CPU cap.`;
}

export function localizeBayesExplanation(
  bayes: ModelEvaluationResponse["error_analysis"]["bayes_ceiling"],
  lang: Language,
): string {
  if (lang === "id") return bayes.explanation;
  return `After dropping the leaky ID column, ${fmtInt(bayes.late_stochastic_rows)} rows (ID >= ${bayes.id_leakage_boundary}) exhibit a stochastic ${bayes.late_delay_rate_pct.toFixed(2)}% delay rate, capping the dataset Bayes ceiling at ${bayes.theoretical_max_accuracy_pct.toFixed(2)}%. The best model reaches ${bayes.best_achieved_accuracy_pct.toFixed(2)}% (${bayes.achieved_pct_of_ceiling.toFixed(2)}% of the theoretical limit).`;
}

export function localizeEdgeNote(model: EvaluatedModelEntry, lang: Language): string {
  if (lang === "id") return model.edge_note;
  if (!model.edge_enabled) {
    return "Evaluated in Google Colab only. Excluded from live edge inference because scanning 8,799 training points per request risks exceeding Cloudflare Workers 10 ms CPU limit.";
  }
  return "Active in live pure-Python edge inference under 2 ms CPU on Cloudflare Workers.";
}

export function localizeModelFamily(family: string, lang: Language): string {
  if (lang === "id") return family;
  return FAMILY_EN[family] ?? family;
}

export function localizeSplitStrategy(strategy: string, lang: Language): string {
  if (lang === "id") return strategy;
  if (strategy.includes("80:20")) {
    return "80:20 Stratified Train-Test Split";
  }
  return strategy;
}
