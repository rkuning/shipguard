const DEFAULT_API_BASE_URL = "https://api.suva.web.id";
const DEFAULT_SITE_URL = "https://suva.web.id";

function normalizeOriginUrl(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return fallback;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function getApiBaseUrl(override?: string): string {
  return normalizeOriginUrl(override ?? import.meta.env.VITE_API_BASE_URL, DEFAULT_API_BASE_URL);
}

export function getSiteUrl(override?: string): string {
  return normalizeOriginUrl(override ?? import.meta.env.VITE_SITE_URL, DEFAULT_SITE_URL);
}

// Defaults strictly to false so staging/academic deployments stay noindex until explicitly opted in.
export function isSeoIndexingEnabled(override?: string): boolean {
  const raw = override !== undefined ? override : import.meta.env.VITE_SEO_INDEXING;
  return String(raw ?? "").trim().toLowerCase() === "true";
}
