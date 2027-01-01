import { describe, expect, it } from "vitest";
import { analyzeShipmentDrivers } from "@/utils/drivers";
import { SHIPMENT_PRESETS } from "@/utils/presets";

describe("analyzeShipmentDrivers", () => {
  it("flags >10% discount as high-risk driver in Indonesian and English", () => {
    const highDiscount = SHIPMENT_PRESETS[0]!.features;
    const driversId = analyzeShipmentDrivers(highDiscount, "id");
    const driversEn = analyzeShipmentDrivers(highDiscount, "en");

    expect(driversId[0]?.tone).toBe("high");
    expect(driversId[0]?.detail).toContain("100%");
    expect(driversEn[0]?.tone).toBe("high");
    expect(driversEn[0]?.detail).toContain("100%");
  });

  it("flags safe 4-6 kg weight and low discount as low-risk drivers", () => {
    const safeOrder = SHIPMENT_PRESETS[1]!.features;
    const drivers = analyzeShipmentDrivers(safeOrder, "id");

    expect(drivers.every((d) => d.tone === "low")).toBe(true);
    expect(drivers.some((d) => d.detail.includes("43,11%"))).toBe(true);
  });

  it("flags 2,000-3,999 g weight and high product importance as risk drivers", () => {
    const midWeight = SHIPMENT_PRESETS[2]!.features;
    const drivers = analyzeShipmentDrivers(midWeight, "en");

    expect(drivers.some((d) => d.tone === "high" && d.detail.includes("99.89%"))).toBe(true);
    expect(drivers.some((d) => d.tone === "med" && d.detail.includes("64.98%"))).toBe(true);
  });
});
