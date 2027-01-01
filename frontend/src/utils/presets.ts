import type { EdgeModelKey, ShipmentFeatures } from "@/types/api";

export interface ShipmentPreset {
  id: "high_discount" | "standard_safe" | "mid_weight";
  model: EdgeModelKey;
  features: ShipmentFeatures;
}

export const SHIPMENT_PRESETS: readonly ShipmentPreset[] = [
  {
    id: "high_discount",
    model: "random_forest",
    features: {
      Warehouse_block: "F",
      Mode_of_Shipment: "Ship",
      Customer_care_calls: 4,
      Customer_rating: 2,
      Cost_of_the_Product: 245,
      Prior_purchases: 3,
      Product_importance: "medium",
      Gender: "M",
      Discount_offered: 35,
      Weight_in_gms: 1850,
    },
  },
  {
    id: "standard_safe",
    model: "random_forest",
    features: {
      Warehouse_block: "A",
      Mode_of_Shipment: "Road",
      Customer_care_calls: 5,
      Customer_rating: 4,
      Cost_of_the_Product: 195,
      Prior_purchases: 5,
      Product_importance: "low",
      Gender: "F",
      Discount_offered: 4,
      Weight_in_gms: 4800,
    },
  },
  {
    id: "mid_weight",
    model: "random_forest",
    features: {
      Warehouse_block: "B",
      Mode_of_Shipment: "Flight",
      Customer_care_calls: 3,
      Customer_rating: 3,
      Cost_of_the_Product: 220,
      Prior_purchases: 2,
      Product_importance: "high",
      Gender: "M",
      Discount_offered: 8,
      Weight_in_gms: 2900,
    },
  },
] as const;

export const TEMPLATE_SAMPLE_ROWS: readonly ShipmentFeatures[] = [
  SHIPMENT_PRESETS[0]!.features,
  SHIPMENT_PRESETS[1]!.features,
  SHIPMENT_PRESETS[2]!.features,
  {
    Warehouse_block: "C",
    Mode_of_Shipment: "Ship",
    Customer_care_calls: 3,
    Customer_rating: 5,
    Cost_of_the_Product: 260,
    Prior_purchases: 3,
    Product_importance: "high",
    Gender: "F",
    Discount_offered: 18,
    Weight_in_gms: 3200,
  },
  {
    Warehouse_block: "D",
    Mode_of_Shipment: "Road",
    Customer_care_calls: 4,
    Customer_rating: 3,
    Cost_of_the_Product: 175,
    Prior_purchases: 4,
    Product_importance: "medium",
    Gender: "M",
    Discount_offered: 6,
    Weight_in_gms: 5200,
  },
] as const;
