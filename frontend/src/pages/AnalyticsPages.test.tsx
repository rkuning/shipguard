import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EdaPage } from "@/pages/EdaPage";
import { EvaluationPage } from "@/pages/EvaluationPage";
import { renderWithProviders } from "@/test/test-utils";
import type { EdaSummaryResponse, ModelEvaluationResponse } from "@/types/api";

const MOCK_EDA: EdaSummaryResponse = {
  schema_version: "1.0.0",
  generated_at: "2027-01-01T09:30:34Z",
  dataset: {
    name: "E-Commerce Shipping Data",
    source: "Kaggle (prachi13/customer-analytics)",
    sha256: "abc123",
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
    { column: "ID", scale: "Nominal", role: "ID (Dihapus)", description: "Nomor urut" },
    { column: "Discount_offered", scale: "Rasio", role: "Fitur", description: "Diskon (%)" },
  ],
  numeric_summary: [
    {
      feature: "Discount_offered",
      unit: "%",
      min: 1,
      q1: 4,
      median: 7,
      q3: 10,
      max: 65,
      mean: 13.37,
      std: 16.21,
      iqr: 6,
      outlier_count_iqr: 2209,
    },
  ],
  breakdowns: {
    by_mode_of_shipment: [
      { category: "Flight", total: 1777, delayed: 1069, on_time: 708, delay_rate_pct: 60.16 },
      { category: "Ship", total: 7462, delayed: 4459, on_time: 3003, delay_rate_pct: 59.76 },
    ],
    by_warehouse_block: [
      { category: "F", total: 3666, delayed: 2194, on_time: 1472, delay_rate_pct: 59.85 },
    ],
    by_product_importance: [
      { category: "high", total: 948, delayed: 616, on_time: 332, delay_rate_pct: 64.98 },
    ],
    by_customer_care_calls: [
      { category: "4", total: 3557, delayed: 2126, on_time: 1431, delay_rate_pct: 59.77 },
    ],
    by_discount_bin: [
      { bin: "1-5%", total: 4082, delayed: 1933, on_time: 2149, delay_rate_pct: 47.35 },
      { bin: ">20%", total: 2209, delayed: 2209, on_time: 0, delay_rate_pct: 100.0 },
    ],
    by_weight_bin: [
      { bin: "2000-3999g", total: 1790, delayed: 1788, on_time: 2, delay_rate_pct: 99.89 },
      { bin: "4000-5999g", total: 5517, delayed: 2378, on_time: 3139, delay_rate_pct: 43.1 },
    ],
  },
  correlations: {
    columns: ["Discount_offered", "Reached.on.Time_Y.N"],
    matrix: [
      [1, 0.3971],
      [0.3971, 1],
    ],
    target_correlations: [
      {
        feature: "Discount_offered",
        pearson_r: 0.3971,
        p_value: 0.0,
        significant_alpha_0_05: true,
      },
    ],
    causality_note: "Korelasi Pearson bukan bukti sebab-akibat tunggal.",
  },
  key_findings: [
    "Diskon > 10% mencatat keterlambatan 100.00%.",
    "Berat 2.000-3.999 gram mencatat keterlambatan 99.89%.",
    "Blok gudang dan moda kirim merata di sekitar 59%.",
    "Prioritas high lebih berisiko (64.98%).",
  ],
};

const MOCK_EVAL: ModelEvaluationResponse = {
  schema_version: "1.0.0",
  generated_at: "2027-01-01T09:30:34Z",
  split: {
    strategy: "Stratified Train-Test Split 80:20",
    train_rows: 8799,
    test_rows: 2200,
    cv_folds: 5,
    random_state: 42,
    scaler_policy: "Fit StandardScaler on train split only.",
  },
  recommended_model: "random_forest",
  selection_rationale:
    "Random Forest mencapai keseimbangan terbaik F1-Score (0.6614) dan ROC-AUC (0.7517).",
  models: [
    {
      key: "random_forest",
      name: "Random Forest",
      family: "Ensemble",
      uses_scaler: false,
      edge_enabled: true,
      edge_note: "Aktif di Cloudflare Workers (< 1 ms).",
      best_params: { n_estimators: 25, max_depth: 6 },
      cv_scores: { accuracy_mean: 0.684, f1_mean: 0.662, roc_auc_mean: 0.749 },
      test_metrics: {
        accuracy: 0.6855,
        precision: 0.9248,
        recall: 0.5149,
        f1_score: 0.6614,
        roc_auc: 0.7517,
      },
      confusion_matrix: { tn: 832, fp: 55, fn: 637, tp: 676 },
      roc_curve: { fpr: [0, 0.2, 1], tpr: [0, 0.6, 1] },
    },
    {
      key: "knn",
      name: "K-Nearest Neighbor (KNN)",
      family: "Instance-Based",
      uses_scaler: true,
      edge_enabled: false,
      edge_note: "Evaluasi Colab saja karena pemindaian 8.799 titik latih berisiko melampaui 10 ms CPU.",
      best_params: { n_neighbors: 15 },
      cv_scores: { accuracy_mean: 0.641, f1_mean: 0.671, roc_auc_mean: 0.706 },
      test_metrics: {
        accuracy: 0.6382,
        precision: 0.7344,
        recall: 0.6169,
        f1_score: 0.6705,
        roc_auc: 0.707,
      },
      confusion_matrix: { tn: 594, fp: 293, fn: 503, tp: 810 },
      roc_curve: { fpr: [0, 0.3, 1], tpr: [0, 0.62, 1] },
    },
  ],
  feature_importance: {
    random_forest: [
      { feature: "Discount_offered", importance: 0.541 },
      { feature: "Weight_in_gms", importance: 0.268 },
    ],
    decision_tree: [{ feature: "Discount_offered", importance: 0.837 }],
  },
  decision_tree_rules_summary: ["|--- Discount_offered >  10.50", "|   |--- class: 1"],
  parity_report: {
    samples_tested: 2200,
    label_mismatches: 0,
    max_prob_diff: 2.77e-15,
    single_latency_ms_avg: 0.2913,
    batch_100_latency_ms: 25.331,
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
      explanation: "Batas atas Bayes dataset setelah ID dihapus adalah 68.83%.",
    },
    oof_threshold_sweep: [
      { threshold: 0.35, accuracy: 0.5969, precision: 0.5968, recall: 0.9998, f1_score: 0.7475 },
      { threshold: 0.5, accuracy: 0.6794, precision: 0.8823, recall: 0.5339, f1_score: 0.6652 },
      { threshold: 0.6, accuracy: 0.6864, precision: 0.9653, recall: 0.4922, f1_score: 0.6519 },
    ],
  },
};

describe("EdaPage and EvaluationPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders EDA metrics, findings, breakdown tabs, and collapsible academic statistics", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(MOCK_EDA), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<EdaPage />, { initialRoute: "/eda" });

    expect((await screen.findAllByText(/10[.,]999/)).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Diskon > 10% mencatat keterlambatan 100\.00%/i)).toBeInTheDocument();

    // Switch Radix tab from Shipping Mode to Warehouse Block.
    await user.click(screen.getByRole("tab", { name: /Blok Gudang/i }));
    expect(screen.getByRole("tab", { name: /Blok Gudang/i })).toHaveAttribute(
      "data-state",
      "active",
    );

    // Expand academic technical statistics accordion.
    await user.click(screen.getByRole("button", { name: /Statistik Deskriptif/i }));
    expect(screen.getByText(/Korelasi Pearson bukan bukti sebab-akibat/i)).toBeInTheDocument();

    // Open Pearson r tooltip inside the academic statistics table and confirm heatmap renders.
    const pearsonTips = screen.getAllByRole("button", {
      name: /Penjelasan istilah: Korelasi Pearson/i,
    });
    expect(pearsonTips.length).toBeGreaterThanOrEqual(2);
    await user.click(pearsonTips[0]!);
    expect(await screen.findByRole("dialog")).toHaveTextContent(/Diskon \+0,3971/i);
    expect(screen.getByTestId("heatmap-readout")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Penjelasan istilah: Target Biner Terbalik/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Penjelasan istilah: Statistik Kuartil/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Penjelasan istilah: p-value/i })).toBeInTheDocument();
  });

  it("renders EvaluationPage Bayes panel without left stripe, KNN Colab-only badge, interactive CM, and OOF slider", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(MOCK_EVAL), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<EvaluationPage />, { initialRoute: "/evaluation" });

    expect((await screen.findAllByText(/Evaluasi Colab Saja/i)).length).toBeGreaterThanOrEqual(1);

    const bayesPanel = screen.getByTestId("bayes-panel");
    expect(bayesPanel).toHaveTextContent(/68[.,]83%/);
    expect(bayesPanel.className).not.toMatch(/border-l-[24]/);

    // Switch Confusion Matrix to KNN and confirm TP count updates from 676 to 810.
    expect(screen.getByText("676")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /K-Nearest Neighbor \(KNN\)/i }));
    expect(screen.getByText("810")).toBeInTheDocument();

    // Adjust OOF threshold slider to index 0 (threshold 0.35 -> recall 99.98%).
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "0" } });
    expect(screen.getByText(/99[.,]98%/)).toBeInTheDocument();

    // Expand IF-THEN rules & parity audit accordion.
    await user.click(screen.getByRole("button", { name: /Aturan IF-THEN/i }));
    expect(screen.getByText(/Discount_offered >\s+10\.50/)).toBeInTheDocument();
    expect(screen.getByTestId("parity-panel")).toHaveTextContent(/2[.,]200/);

    // Verify Precision and F1-Score tooltips explain high vs low values cleanly.
    const precisionTips = screen.getAllByRole("button", { name: /Penjelasan istilah: Precision/i });
    await user.click(precisionTips[0]!);
    const precisionDialog = await screen.findByRole("dialog");
    expect(precisionDialog).toHaveTextContent(/Alarm jarang palsu/i);
    expect(precisionDialog).toHaveTextContent(/TP \/ \(TP \+ FP\)/i);
    await user.keyboard("{Escape}");

    const f1Tips = screen.getAllByRole("button", { name: /Penjelasan istilah: F1-Score/i });
    await user.click(f1Tips[0]!);
    expect(await screen.findByRole("dialog")).toHaveTextContent(/menyeimbangkan ketepatan alarm/i);
    await user.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: /Penjelasan istilah: Batas Teoretis Bayes/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Penjelasan istilah: Ambang Probabilitas OOF/i })).toBeInTheDocument();
  });

  it("renders ErrorState when EDA API fails", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { code: "ARTIFACT_ERR", message: "EDA offline" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderWithProviders(<EdaPage />, { initialRoute: "/eda" });
    expect(await screen.findByRole("alert")).toHaveTextContent(/EDA offline/i);
  });
});
