import { describe, expect, it } from "vitest";
import { analyzeShipmentDrivers, detectOutOfDistribution } from "@/utils/drivers";
import { SHIPMENT_PRESETS } from "@/utils/presets";

describe("analyzeShipmentDrivers and detectOutOfDistribution", () => {
  it("flags >10% discount as high-risk driver in Indonesian and English", () => {
    const highDiscount = SHIPMENT_PRESETS[0]!.features;
    const driversId = analyzeShipmentDrivers(highDiscount, "id");
    const driversEn = analyzeShipmentDrivers(highDiscount, "en");

    expect(driversId[0]?.tone).toBe("high");
    expect(driversId[0]?.detail).toContain("100%");
    expect(driversEn[0]?.tone).toBe("high");
    expect(driversEn[0]?.detail).toContain("100%");
    expect(detectOutOfDistribution(highDiscount, "id")).toEqual([]);
  });

  it("flags safe 4.1-6 kg weight and low discount as low-risk drivers with zero OOD warnings", () => {
    const safeOrder = SHIPMENT_PRESETS[1]!.features;
    const drivers = analyzeShipmentDrivers(safeOrder, "id");

    expect(drivers.every((d) => d.tone === "low")).toBe(true);
    expect(drivers.some((d) => d.detail.includes("42-44%"))).toBe(true);
    expect(detectOutOfDistribution(safeOrder, "id")).toEqual([]);
  });

  it("flags 4,000 g as medium model-threshold transition band instead of low risk", () => {
    const boundaryOrder = {
      ...SHIPMENT_PRESETS[1]!.features,
      Discount_offered: 1,
      Weight_in_gms: 4000,
    };
    const drivers = analyzeShipmentDrivers(boundaryOrder, "id");
    const weightDriver = drivers.find((d) => d.id === "weight");

    expect(weightDriver?.tone).toBe("med");
    expect(weightDriver?.detail).toContain("4.045,5");
  });

  it("flags 2,000-3,999 g weight and high product importance as risk drivers", () => {
    const midWeight = SHIPMENT_PRESETS[2]!.features;
    const drivers = analyzeShipmentDrivers(midWeight, "en");

    expect(drivers.some((d) => d.tone === "high" && d.detail.includes("99.89%"))).toBe(true);
    expect(drivers.some((d) => d.tone === "med" && d.detail.includes("64.98%"))).toBe(true);
  });

  it("detects out-of-distribution inputs and labels >6 kg weight as neutral tree-boundary info", () => {
    const extremeOrder = {
      ...SHIPMENT_PRESETS[1]!.features,
      Discount_offered: 1,
      Weight_in_gms: 8000,
      Prior_purchases: 77,
    };
    const ood = detectOutOfDistribution(extremeOrder, "id");
    const drivers = analyzeShipmentDrivers(extremeOrder, "id");
    const weightDriver = drivers.find((d) => d.id === "weight");

    expect(ood.map((item) => item.field)).toEqual(["Weight_in_gms", "Prior_purchases"]);
    expect(ood[0]?.rangeText).toContain("1.001-7.846");
    expect(ood[1]?.rangeText).toContain("2-10");
    expect(weightDriver?.tone).toBe("neutral");
    expect(weightDriver?.detail).toContain("5.982,5");
  });
});
