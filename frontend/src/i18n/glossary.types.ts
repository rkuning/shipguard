export type GlossaryTermKey =
  | "accuracy"
  | "precision"
  | "recall"
  | "f1_score"
  | "roc_auc"
  | "edge_vs_colab"
  | "stratified_cv"
  | "bayes_ceiling"
  | "cm_overview"
  | "cm_tn"
  | "cm_fp"
  | "cm_fn"
  | "cm_tp"
  | "roc_curve"
  | "oof_threshold"
  | "feature_importance"
  | "cart_rules"
  | "parity_audit"
  | "inverted_target"
  | "data_quality"
  | "delay_rate"
  | "measurement_scale"
  | "iqr_outlier"
  | "pearson_r"
  | "p_value"
  | "edge_models"
  | "delay_probability"
  | "risk_level"
  | "csv_bom_batch"
  | "d1_history_3nf";

export interface GlossaryEntry {
  title: string;
  summary: string;
  whenHigh?: string;
  whenLow?: string;
  technical: string;
}

export type GlossaryDictionary = Record<GlossaryTermKey, GlossaryEntry>;

export interface GlossaryLabels {
  triggerPrefix: string;
  highLabel: string;
  lowLabel: string;
  technicalLabel: string;
  closeLabel: string;
}
