import { ApiClientError } from "@/api/client";
import type { TranslationDictionary } from "@/i18n/types";

export function formatApiError(error: unknown, t: TranslationDictionary): string {
  if (error instanceof ApiClientError) {
    if (error.status === 429) {
      return t.common.rateLimitMessage;
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return t.common.networkErrorTitle;
}
