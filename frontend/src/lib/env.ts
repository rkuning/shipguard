const DEFAULT_API_BASE_URL = "https://api.suva.web.id";

export function getApiBaseUrl(override?: string): string {
  const raw = (override ?? import.meta.env.VITE_API_BASE_URL ?? "").trim();
  if (!raw) {
    return DEFAULT_API_BASE_URL;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return DEFAULT_API_BASE_URL;
    }
    return raw.replace(/\/+$/, "");
  } catch {
    return DEFAULT_API_BASE_URL;
  }
}
