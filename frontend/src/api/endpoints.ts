import { apiRequest } from "@/api/client";
import type {
  BatchPredictRequest,
  BatchPredictResponse,
  EdaSummaryResponse,
  HealthResponse,
  HistoryQueryParams,
  HistoryResponse,
  ModelEvaluationResponse,
  PredictRequest,
  PredictResponse,
} from "@/types/api";

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health", { method: "GET", signal });
}

export function getEda(signal?: AbortSignal): Promise<EdaSummaryResponse> {
  return apiRequest<EdaSummaryResponse>("/v1/eda", { method: "GET", signal });
}

export function getModelEvaluation(signal?: AbortSignal): Promise<ModelEvaluationResponse> {
  return apiRequest<ModelEvaluationResponse>("/v1/models/evaluation", { method: "GET", signal });
}

export function predictSingle(payload: PredictRequest): Promise<PredictResponse> {
  return apiRequest<PredictResponse>("/v1/predict", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function predictBatch(payload: BatchPredictRequest): Promise<BatchPredictResponse> {
  return apiRequest<BatchPredictResponse>("/v1/predict/batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getHistory(
  params: HistoryQueryParams = {},
  signal?: AbortSignal,
): Promise<HistoryResponse> {
  const query = new URLSearchParams();
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  if (params.offset !== undefined) query.set("offset", String(params.offset));
  if (params.risk_level) query.set("risk_level", params.risk_level);
  if (params.model) query.set("model", params.model);
  const qs = query.toString();
  return apiRequest<HistoryResponse>(`/v1/predictions/history${qs ? `?${qs}` : ""}`, {
    method: "GET",
    signal,
  });
}
