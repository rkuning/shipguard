import { describe, expect, it } from "vitest";
import { buildBatchResultCsv, generateTemplateCsv, parseShipmentCsv } from "./csv";
import { validateShipmentFeatures } from "./schema";

describe("shipment schema and BOM-safe CSV utilities", () => {
  it("strips UTF-8 BOM and ignores optional ID column when parsing CSV", () => {
    const raw =
      "\uFEFFID,Warehouse_block,Mode_of_Shipment,Customer_care_calls,Customer_rating,Cost_of_the_Product,Prior_purchases,Product_importance,Gender,Discount_offered,Weight_in_gms\n" +
      "101,F,Ship,4,2,245,3,medium,M,35,1850\n" +
      "102,A,Road,5,4,195,5,low,F,4,4800\n";

    const parsed = parseShipmentCsv(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.bomStripped).toBe(true);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.Warehouse_block).toBe("F");
    expect(parsed.rows[0]?.Discount_offered).toBe(35);
    expect(parsed.rows[1]?.Weight_in_gms).toBe(4800);
  });

  it("rejects out-of-range fields and unknown enums with structured row errors", () => {
    const bad =
      "Warehouse_block,Mode_of_Shipment,Customer_care_calls,Customer_rating,Cost_of_the_Product,Prior_purchases,Product_importance,Gender,Discount_offered,Weight_in_gms\n" +
      "Z,Drone,4,2,245,3,medium,M,150,1850\n";

    const parsed = parseShipmentCsv(bad);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.rowErrors.length).toBeGreaterThanOrEqual(3);
    expect(parsed.rowErrors.some((e) => e.field === "Discount_offered")).toBe(true);
    expect(parsed.rowErrors.some((e) => e.field === "Mode_of_Shipment")).toBe(true);
  });

  it("rejects batches exceeding 100 rows before network submission", () => {
    const header =
      "Warehouse_block,Mode_of_Shipment,Customer_care_calls,Customer_rating,Cost_of_the_Product,Prior_purchases,Product_importance,Gender,Discount_offered,Weight_in_gms";
    const row = "F,Ship,4,2,245,3,medium,M,35,1850";
    const raw = [header, ...Array.from({ length: 101 }, () => row)].join("\n");

    const parsed = parseShipmentCsv(raw);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.code).toBe("TOO_MANY_ROWS");
  });

  it("round-trips generated 5-row template CSV with zero errors", () => {
    const template = generateTemplateCsv();
    const parsed = parseShipmentCsv(template);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows).toHaveLength(5);
  });

  it("rejects non-finite and boolean values in single feature validation", () => {
    const res = validateShipmentFeatures({
      Warehouse_block: "F",
      Mode_of_Shipment: "Ship",
      Customer_care_calls: true,
      Customer_rating: 2,
      Cost_of_the_Product: Number.NaN,
      Prior_purchases: 3,
      Product_importance: "medium",
      Gender: "M",
      Discount_offered: 35,
      Weight_in_gms: 1850,
    });
    expect(res.ok).toBe(false);
  });

  it("exports labeled batch results with safe CSV escaping and preserved prediction codes", () => {
    const parsed = parseShipmentCsv(generateTemplateCsv());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const first = parsed.rows[0]!;
    const exported = buildBatchResultCsv(
      [first],
      [
        {
          row_index: 0,
          record_id: "rec-1",
          prediction_code: 1,
          prediction_label: "Berisiko Terlambat",
          probability: { terlambat: 0.9015, tepat_waktu: 0.0985 },
          risk_level: "Tinggi",
          recommendation: "Prioritaskan pengepakan, tambahkan buffer kurir.",
        },
      ],
    );
    expect(exported).toContain("prediction_code,prediction_label");
    expect(exported).toContain('"Prioritaskan pengepakan, tambahkan buffer kurir."');
    expect(exported).toContain(",1,Berisiko Terlambat,");
  });
});
