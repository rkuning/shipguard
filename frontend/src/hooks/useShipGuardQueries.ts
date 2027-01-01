import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getEda,
  getHealth,
  getHistory,
  getModelEvaluation,
  predictBatch,
  predictSingle,
} from "@/api/endpoints";
import type { BatchPredictRequest, HistoryQueryParams, PredictRequest } from "@/types/api";

export const queryKeys = {
  health: ["health"] as const,
  eda: ["eda"] as const,
  evaluation: ["evaluation"] as const,
  history: (params: HistoryQueryParams) => ["history", params] as const,
};

export function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => getHealth(signal),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useEdaQuery() {
  return useQuery({
    queryKey: queryKeys.eda,
    queryFn: ({ signal }) => getEda(signal),
    staleTime: 15 * 60_000,
    retry: 1,
  });
}

export function useModelEvaluationQuery() {
  return useQuery({
    queryKey: queryKeys.evaluation,
    queryFn: ({ signal }) => getModelEvaluation(signal),
    staleTime: 15 * 60_000,
    retry: 1,
  });
}

export function useHistoryQuery(params: HistoryQueryParams) {
  return useQuery({
    queryKey: queryKeys.history(params),
    queryFn: ({ signal }) => getHistory(params, signal),
    staleTime: 20_000,
    retry: 1,
  });
}

export function usePredictSingleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PredictRequest) => predictSingle(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });
}

export function usePredictBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BatchPredictRequest) => predictBatch(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });
}
