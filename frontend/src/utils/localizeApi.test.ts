import { describe, expect, it } from "vitest";
import type { EdaSummaryResponse, ModelEvaluationResponse } from "@/types/api";
import {
  localizeBayesExplanation,
  localizeCausalityNote,
  localizeEdgeNote,
  localizeKeyFindings,
  localizeMeasurementScale,
  localizeModelFamily,
  localizeSelectionRationale,
  localizeSplitStrategy,
} from "@/utils/localizeApi";

const SAMPLE_EDA: EdaSummaryResponse = {
  schema_version: "1.0.0",
  generated_at: "2027-01-01T09:30:34Z",
  dataset: {
    name: "E-Commerce Shipping Data",
    source: "Kaggle",
    sha256: "abc",
    total_rows: 10999,
    total_columns: 12,
    predictor_count: 10,
    missing_values: 0,
    duplicate_rows_excluding_id: 0,
    target_column: "Reached.on.Time_Y.N",
    target_semantics: { "1": "Terlambat", "0": "Tepat Waktu" },
  },
  target_distribution: {
    terlambat: { code: 1, label: "Terlambat", count: 6563, pct: 59.67 },
    tepat_waktu: { code: 0, label: "Tepat Waktu", count: 4436, pct: 40.33 },
  },
  measurement_scales: [
    {
      column: "ID",
      scale: "Nominal",
      role: "ID (Dihapus)",
      description: "Nomor urut transaksi (1-10.999), dihapus sebelum pelatihan",
    },
    {
      column: "Discount_offered",
      scale: "Rasio",
      role: "Fitur",
      description: "Persentase/nilai diskon yang diberikan pada pesanan",
    },
  ],
  numeric_summary: [],
  breakdowns: {
    by_mode_of_shipment: [
      { category: "Flight", total: 1777, delayed: 1069, on_time: 708, delay_rate_pct: 60.16 },
      { category: "Road", total: 1760, delayed: 1035, on_time: 725, delay_rate_pct: 58.81 },
    ],
    by_warehouse_block: [
      { category: "A", total: 1833, delayed: 1075, on_time: 758, delay_rate_pct: 58.65 },
      { category: "B", total: 1833, delayed: 1104, on_time: 729, delay_rate_pct: 60.23 },
    ],
    by_product_importance: [
      { category: "high", total: 948, delayed: 616, on_time: 332, delay_rate_pct: 64.98 },
      { category: "low", total: 5297, delayed: 3140, on_time: 2157, delay_rate_pct: 59.28 },
      { category: "medium", total: 4754, delayed: 2807, on_time: 1947, delay_rate_pct: 59.05 },
    ],
    by_customer_care_calls: [],
    by_discount_bin: [
      { bin: "1-5%", total: 4082, delayed: 1933, on_time: 2149, delay_rate_pct: 47.35 },
      { bin: "6-10%", total: 4270, delayed: 1983, on_time: 2287, delay_rate_pct: 46.44 },
      { bin: "11-20%", total: 438, delayed: 438, on_time: 0, delay_rate_pct: 100.0 },
      { bin: ">20%", total: 2209, delayed: 2209, on_time: 0, delay_rate_pct: 100.0 },
    ],
    by_weight_bin: [
      { bin: "2000-3999g", total: 1790, delayed: 1788, on_time: 2, delay_rate_pct: 99.89 },
      { bin: "4000-5999g", total: 5517, delayed: 2378, on_time: 3139, delay_rate_pct: 43.1 },
    ],
  },
  correlations: {
    columns: [],
    matrix: [],
    target_correlations: [],
    causality_note: "Korelasi Pearson menunjukkan kekuatan asosiasi statistik linear.",
  },
  key_findings: [
    "Pesanan dengan Discount_offered > 10 mencatat tingkat keterlambatan 100.00%.",
  ],
};

const SAMPLE_EVAL: ModelEvaluationResponse = {
  schema_version: "1.0.0",
  generated_at: "2027-01-01T09:30:34Z",
  split: {
    strategy: "Stratified Train-Test Split 80:20",
    train_rows: 8799,
    test_rows: 2200,
    cv_folds: 5,
    random_state: 42,
    scaler_policy: "Fit on train only.",
  },
  recommended_model: "random_forest",
  selection_rationale: "Random Forest dipilih sebagai model rekomendasi edge.",
  models: [
    {
      key: "random_forest",
      name: "Random Forest",
      family: "Ensemble",
      uses_scaler: false,
      edge_enabled: true,
      edge_note: "Aktif pada inferensi edge.",
      best_params: {},
      cv_scores: { accuracy_mean: 0.684, f1_mean: 0.662, roc_auc_mean: 0.749 },
      test_metrics: {
        accuracy: 0.6855,
        precision: 0.9248,
        recall: 0.5149,
        f1_score: 0.6614,
        roc_auc: 0.7517,
      },
      confusion_matrix: { tn: 832, fp: 55, fn: 637, tp: 676 },
      roc_curve: { fpr: [0, 1], tpr: [0, 1] },
    },
    {
      key: "knn",
      name: "K-Nearest Neighbor (KNN)",
      family: "Berbasis Jarak",
      uses_scaler: true,
      edge_enabled: false,
      edge_note: "Evaluasi Colab saja.",
      best_params: {},
      cv_scores: { accuracy_mean: 0.641, f1_mean: 0.671, roc_auc_mean: 0.706 },
      test_metrics: {
        accuracy: 0.6382,
        precision: 0.7344,
        recall: 0.6169,
        f1_score: 0.6705,
        roc_auc: 0.707,
      },
      confusion_matrix: { tn: 594, fp: 293, fn: 503, tp: 810 },
      roc_curve: { fpr: [0, 1], tpr: [0, 1] },
    },
  ],
  feature_importance: { random_forest: [], decision_tree: [] },
  decision_tree_rules_summary: [],
  parity_report: {
    samples_tested: 2200,
    label_mismatches: 0,
    max_prob_diff: 0,
    single_latency_ms_avg: 0.29,
    batch_100_latency_ms: 25.3,
  },
  error_analysis: {
    bayes_ceiling: {
      id_leakage_boundary: 3136,
      early_deterministic_rows: 3135,
      late_stochastic_rows: 7864,
      late_delay_rate_pct: 43.59,
      theoretical_max_accuracy_pct: 68.83,
      best_achieved_accuracy_pct: 68.55,
      achieved_pct_of_ceiling: 99.59,
      explanation: "Batas atas Bayes dataset adalah 68.83%.",
    },
    oof_threshold_sweep: [],
  },
};

describe("localizeApi dynamic content mapper", () => {
  it("preserves backend Indonesian prose when lang is id", () => {
    expect(localizeKeyFindings(SAMPLE_EDA, "id")).toEqual(SAMPLE_EDA.key_findings);
    expect(localizeCausalityNote(SAMPLE_EDA.correlations.causality_note, "id")).toBe(
      SAMPLE_EDA.correlations.causality_note,
    );
    expect(localizeSelectionRationale(SAMPLE_EVAL, "id")).toBe(SAMPLE_EVAL.selection_rationale);
    expect(localizeBayesExplanation(SAMPLE_EVAL.error_analysis.bayes_ceiling, "id")).toBe(
      SAMPLE_EVAL.error_analysis.bayes_ceiling.explanation,
    );
  });

  it("renders grounded English prose using live API metrics when lang is en", () => {
    const findingsEn = localizeKeyFindings(SAMPLE_EDA, "en");
    expect(findingsEn).toHaveLength(4);
    expect(findingsEn[0]).toContain("100.00%");
    expect(findingsEn[1]).toContain("99.89%");
    expect(findingsEn[3]).toContain("64.98%");

    const scale = localizeMeasurementScale(SAMPLE_EDA.measurement_scales[1]!, "en");
    expect(scale.scale).toBe("Ratio");
    expect(scale.role).toBe("Feature");
    expect(scale.description).toMatch(/discount/i);

    expect(localizeCausalityNote(SAMPLE_EDA.correlations.causality_note, "en")).toMatch(
      /linear statistical association/i,
    );
    expect(localizeSelectionRationale(SAMPLE_EVAL, "en")).toContain("0.6614");
    expect(localizeSelectionRationale(SAMPLE_EVAL, "en")).toContain("0.7517");
    expect(localizeBayesExplanation(SAMPLE_EVAL.error_analysis.bayes_ceiling, "en")).toContain(
      "68.83%",
    );
    expect(localizeBayesExplanation(SAMPLE_EVAL.error_analysis.bayes_ceiling, "en")).toContain(
      "99.59%",
    );
    expect(localizeEdgeNote(SAMPLE_EVAL.models[1]!, "en")).toMatch(/10 ms CPU/i);
    expect(localizeModelFamily("Berbasis Jarak", "en")).toBe("Instance-Based");
    expect(localizeSplitStrategy(SAMPLE_EVAL.split.strategy, "en")).toBe(
      "80:20 Stratified Train-Test Split",
    );
  });
});
