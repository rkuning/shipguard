import { describe, expect, it } from "vitest";
import { formatAuditDateTime, parseUtcTimestamp } from "@/utils/datetime";

describe("datetime utilities", () => {
  it("parses ISO UTC timestamps with fractional seconds and Z suffix", () => {
    const parsed = parseUtcTimestamp("2027-01-01T14:40:24.123456Z");
    expect(parsed).not.toBeNull();
    expect(parsed?.toISOString()).toBe("2027-01-01T14:40:24.123Z");
  });

  it("treats space-separated SQLite timestamps as UTC", () => {
    const parsed = parseUtcTimestamp("2027-01-01 14:40:24");
    expect(parsed).not.toBeNull();
    expect(parsed?.toISOString()).toBe("2027-01-01T14:40:24.000Z");
  });

  it("formats Indonesian local timestamps in Asia/Jakarta timezone", () => {
    const result = formatAuditDateTime("2027-01-01T14:40:24Z", "id", "Asia/Jakarta");
    expect(result.dateLabel).toBe("1 Jan 2027");
    expect(result.timeLabel).toContain("21");
    expect(result.timeLabel).toContain("40");
    expect(result.timeLabel).toContain("WIB");
    expect(result.utcLabel).toBe("2027-01-01 14:40:24 UTC");
  });

  it("formats English timestamps clearly in target timezone", () => {
    const result = formatAuditDateTime("2027-01-01T14:40:24Z", "en", "Asia/Jakarta");
    expect(result.dateLabel).toBe("Jan 1, 2027");
    expect(result.timeLabel).toContain("21:40:24");
    expect(result.fullLabel).toContain("Fri");
  });

  it("falls back safely when timestamp input is invalid", () => {
    const result = formatAuditDateTime("invalid-ts", "id");
    expect(result.dateLabel).toBe("invalid-ts");
    expect(result.timeLabel).toBe("");
    expect(result.utcLabel).toBe("invalid-ts");
  });
});
