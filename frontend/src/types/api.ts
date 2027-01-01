export type EdgeModelKey = "naive_bayes" | "decision_tree" | "random_forest";
export type EvaluatedModelKey = EdgeModelKey | "knn";
export type RiskLevel = "Tinggi" | "Sedang" | "Rendah";
export type WarehouseBlock = "A" | "B" | "C" | "D" | "F";
export type ModeOfShipment = "Flight" | "Road" | "Ship";
export type ProductImportance = "low" | "medium" | "high";
export type Gender = "F" | "M";

export interface ShipmentFeatures {
  Warehouse_block: WarehouseBlock;
  Mode_of_Shipment: ModeOfShipment;
  Customer_care_calls: number;
  Customer_rating: number;
  Cost_of_the_Product: number;
  Prior_purchases: number;
  Product_importance: ProductImportance;
  Gender: Gender;
  Discount_offered: number;
  Weight_in_gms: number;
}

export interface ProbabilityPair {
  terlambat: number;
  tepat_waktu: number;
}

export interface HealthResponse {
  status: "ok";
  version: string;
  active_models: EdgeModelKey[];
  recommended_model: EdgeModelKey;
  artifact_generated_at: string;
  storage: {
    backend: string;
    ready: boolean;
  };
  cache: {
    backend: string;
    prefix: string;
    ready: boolean;
  };
}

export interface PredictRequest {
  model: EdgeModelKey;
  features: ShipmentFeatures;
}

export interface PredictResponse {
  batch_id: string;
  record_id: string;
  model_used: EdgeModelKey;
  prediction_code: 0 | 1;
  prediction_label: string;
  probability: ProbabilityPair;
  risk_level: RiskLevel;
  recommendation: string;
}

export interface BatchPredictRequest {
  model: EdgeModelKey;
  items: ShipmentFeatures[];
}

export interface BatchPredictItemResponse {
  row_index: number;
  record_id: string;
  prediction_code: 0 | 1;
  prediction_label: string;
  probability: ProbabilityPair;
  risk_level: RiskLevel;
  recommendation: string;
}

export interface BatchPredictResponse {
  batch_id: string;
  model_used: EdgeModelKey;
  summary: {
    total_items: number;
    terlambat_count: number;
    tepat_waktu_count: number;
    terlambat_pct: number;
  };
  results: BatchPredictItemResponse[];
}

export interface HistoryItem {
  record_id: string;
  batch_id: string;
  source_type: "single" | "batch_csv";
  model_used: EdgeModelKey;
  row_index: number;
  features: ShipmentFeatures;
  prediction_code: 0 | 1;
  prediction_label: string;
  probability: ProbabilityPair;
  risk_level: RiskLevel;
  recommendation: string;
  created_at: string;
}

export interface HistorySummary {
  total_records: number;
  terlambat_count: number;
  tepat_waktu_count: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
}

export interface HistoryMeta {
  total: number;
  limit: number;
  offset: number;
  has_next: boolean;
}

export interface HistoryResponse {
  items: HistoryItem[];
  summary: HistorySummary;
  meta: HistoryMeta;
}

export interface HistoryQueryParams {
  limit?: number;
  offset?: number;
  risk_level?: RiskLevel;
  model?: EdgeModelKey;
}

export interface EdaCategoryBreakdown {
  category?: string;
  bin?: string;
  total: number;
  delayed: number;
  on_time: number;
  delay_rate_pct: number;
}

export interface EdaMeasurementScale {
  column: string;
  scale: string;
  role: string;
  description: string;
}

export interface EdaNumericSummary {
  feature: string;
  unit: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  mean: number;
  std: number;
  iqr: number;
  outlier_count_iqr: number;
}

export interface EdaTargetCorrelation {
  feature: string;
  pearson_r: number;
  p_value: number;
  significant_alpha_0_05: boolean;
}

export interface EdaSummaryResponse {
  schema_version: string;
  generated_at: string;
  dataset: {
    name: string;
    source: string;
    sha256: string;
    total_rows: number;
    total_columns: number;
    predictor_count: number;
    missing_values: number;
    duplicate_rows_excluding_id: number;
    target_column: string;
    target_semantics: Record<string, string>;
  };
  target_distribution: {
    terlambat: { code: 1; label: string; count: number; pct: number };
    tepat_waktu: { code: 0; label: string; count: number; pct: number };
  };
  measurement_scales: EdaMeasurementScale[];
  numeric_summary: EdaNumericSummary[];
  breakdowns: {
    by_mode_of_shipment: EdaCategoryBreakdown[];
    by_warehouse_block: EdaCategoryBreakdown[];
    by_product_importance: EdaCategoryBreakdown[];
    by_customer_care_calls: EdaCategoryBreakdown[];
    by_discount_bin: EdaCategoryBreakdown[];
    by_weight_bin: EdaCategoryBreakdown[];
  };
  correlations: {
    columns: string[];
    matrix: number[][];
    target_correlations: EdaTargetCorrelation[];
    causality_note: string;
  };
  key_findings: string[];
}

export interface EvaluatedModelEntry {
  key: EvaluatedModelKey;
  name: string;
  family: string;
  uses_scaler: boolean;
  edge_enabled: boolean;
  edge_note: string;
  best_params: Record<string, string | number>;
  cv_scores: {
    accuracy_mean: number;
    f1_mean: number;
    roc_auc_mean: number;
  };
  test_metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    roc_auc: number;
  };
  confusion_matrix: {
    tn: number;
    fp: number;
    fn: number;
    tp: number;
  };
  roc_curve: {
    fpr: number[];
    tpr: number[];
  };
}

export interface FeatureImportanceEntry {
  feature: string;
  importance: number;
}

export interface OofThresholdEntry {
  threshold: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
}

export interface ModelEvaluationResponse {
  schema_version: string;
  generated_at: string;
  split: {
    strategy: string;
    train_rows: number;
    test_rows: number;
    cv_folds: number;
    random_state: number;
    scaler_policy: string;
  };
  recommended_model: EdgeModelKey;
  selection_rationale: string;
  models: EvaluatedModelEntry[];
  feature_importance: {
    random_forest: FeatureImportanceEntry[];
    decision_tree: FeatureImportanceEntry[];
  };
  decision_tree_rules_summary: string[];
  parity_report: {
    samples_tested: number;
    label_mismatches: number;
    max_prob_diff: number;
    single_latency_ms_avg: number;
    batch_100_latency_ms: number;
  };
  error_analysis: {
    bayes_ceiling: {
      id_leakage_boundary: number;
      early_deterministic_rows: number;
      late_stochastic_rows: number;
      late_delay_rate_pct: number;
      theoretical_max_accuracy_pct: number;
      best_achieved_accuracy_pct: number;
      achieved_pct_of_ceiling: number;
      explanation: string;
    };
    oof_threshold_sweep: OofThresholdEntry[];
  };
}

export interface ApiErrorDetail {
  field: string;
  reason: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}
