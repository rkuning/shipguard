import { describe, expect, it } from "vitest";
import { cn } from "./cn";
import { getApiBaseUrl } from "./env";

describe("env and class helpers", () => {
  it("normalizes trailing slashes from API base URL", () => {
    expect(getApiBaseUrl("https://api.suva.web.id///")).toBe("https://api.suva.web.id");
    expect(getApiBaseUrl("http://127.0.0.1:5000/")).toBe("http://127.0.0.1:5000");
  });

  it("falls back to production API host when empty or invalid", () => {
    expect(getApiBaseUrl("")).toBe("https://api.suva.web.id");
    expect(getApiBaseUrl("javascript:alert(1)")).toBe("https://api.suva.web.id");
  });

  it("merges conflicting tailwind classes cleanly", () => {
    expect(cn("px-2 py-2", "px-4")).toBe("py-2 px-4");
  });
});
