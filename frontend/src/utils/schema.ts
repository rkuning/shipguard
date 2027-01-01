import { z } from "zod";
import type { EdgeModelKey, ShipmentFeatures } from "@/types/api";

export const WAREHOUSE_BLOCKS = ["A", "B", "C", "D", "F"] as const;
export const SHIPMENT_MODES = ["Flight", "Road", "Ship"] as const;
export const PRODUCT_IMPORTANCES = ["low", "medium", "high"] as const;
export const GENDERS = ["F", "M"] as const;
export const EDGE_MODELS: readonly EdgeModelKey[] = [
  "random_forest",
  "decision_tree",
  "naive_bayes",
] as const;

export const REQUIRED_FEATURE_COLUMNS = [
  "Warehouse_block",
  "Mode_of_Shipment",
  "Customer_care_calls",
  "Customer_rating",
  "Cost_of_the_Product",
  "Prior_purchases",
  "Product_importance",
  "Gender",
  "Discount_offered",
  "Weight_in_gms",
] as const;

export const edgeModelSchema = z.enum(["naive_bayes", "decision_tree", "random_forest"]);

export const shipmentFeaturesSchema = z.object({
  Warehouse_block: z.enum(WAREHOUSE_BLOCKS),
  Mode_of_Shipment: z.enum(SHIPMENT_MODES),
  Customer_care_calls: z.number().finite().int().min(1).max(15),
  Customer_rating: z.number().finite().int().min(1).max(5),
  Cost_of_the_Product: z.number().finite().min(1).max(10000),
  Prior_purchases: z.number().finite().int().min(0).max(100),
  Product_importance: z.enum(PRODUCT_IMPORTANCES),
  Gender: z.enum(GENDERS),
  Discount_offered: z.number().finite().min(0).max(100),
  Weight_in_gms: z.number().finite().min(1).max(50000),
});

export interface FieldValidationIssue {
  field: keyof ShipmentFeatures | "form";
  message: string;
}

export type FeatureValidationResult =
  | { ok: true; data: ShipmentFeatures }
  | { ok: false; issues: FieldValidationIssue[] };

export function validateShipmentFeatures(raw: unknown): FeatureValidationResult {
  const parsed = shipmentFeaturesSchema.safeParse(raw);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  const issues: FieldValidationIssue[] = parsed.error.issues.map((issue) => ({
    field: (issue.path[0] as keyof ShipmentFeatures | undefined) ?? "form",
    message: issue.message,
  }));
  return { ok: false, issues };
}
