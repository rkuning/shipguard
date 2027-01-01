import { describe, expect, it } from "vitest";
import { cn } from "./cn";
import { getApiBaseUrl, getSiteUrl, isSeoIndexingEnabled } from "./env";

describe("env and class helpers", () => {
  it("normalizes trailing slashes from API and site URLs", () => {
    expect(getApiBaseUrl("https://api.suva.web.id///")).toBe("https://api.suva.web.id");
    expect(getApiBaseUrl("http://127.0.0.1:5000/")).toBe("http://127.0.0.1:5000");
    expect(getSiteUrl("https://suva.web.id///")).toBe("https://suva.web.id");
  });

  it("falls back to production hosts when empty or invalid", () => {
    expect(getApiBaseUrl("")).toBe("https://api.suva.web.id");
    expect(getApiBaseUrl("javascript:alert(1)")).toBe("https://api.suva.web.id");
    expect(getSiteUrl("")).toBe("https://suva.web.id");
    expect(getSiteUrl("javascript:alert(1)")).toBe("https://suva.web.id");
  });

  it("defaults SEO indexing to false unless explicitly set to true", () => {
    expect(isSeoIndexingEnabled(undefined)).toBe(false);
    expect(isSeoIndexingEnabled("")).toBe(false);
    expect(isSeoIndexingEnabled("false")).toBe(false);
    expect(isSeoIndexingEnabled("1")).toBe(false);
    expect(isSeoIndexingEnabled("true")).toBe(true);
    expect(isSeoIndexingEnabled("  TRUE ")).toBe(true);
  });

  it("merges conflicting tailwind classes cleanly", () => {
    expect(cn("px-2 py-2", "px-4")).toBe("py-2 px-4");
  });
});
