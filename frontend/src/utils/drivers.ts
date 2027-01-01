import type { Language } from "@/i18n/types";
import type { ShipmentFeatures } from "@/types/api";

export interface ShipmentDriver {
  id: string;
  tone: "high" | "med" | "low" | "neutral";
  label: string;
  detail: string;
}

export interface OodFeatureWarning {
  field: keyof ShipmentFeatures;
  label: string;
  valueText: string;
  rangeText: string;
}

export const TRAIN_DATA_RANGES = {
  Discount_offered: { min: 1, max: 65 },
  Weight_in_gms: { min: 1001, max: 7846 },
  Cost_of_the_Product: { min: 96, max: 310 },
  Customer_care_calls: { min: 2, max: 7 },
  Customer_rating: { min: 1, max: 5 },
  Prior_purchases: { min: 2, max: 10 },
} as const;

export function detectOutOfDistribution(
  features: ShipmentFeatures,
  lang: Language,
): OodFeatureWarning[] {
  const locale = lang === "en" ? "en-US" : "id-ID";
  const fmt = (n: number) => n.toLocaleString(locale);
  const warnings: OodFeatureWarning[] = [];

  const specs: {
    field: keyof typeof TRAIN_DATA_RANGES;
    labelId: string;
    labelEn: string;
    unit: string;
  }[] = [
    {
      field: "Discount_offered",
      labelId: "Diskon Diberikan",
      labelEn: "Discount Offered",
      unit: "%",
    },
    {
      field: "Weight_in_gms",
      labelId: "Berat Paket",
      labelEn: "Parcel Weight",
      unit: " g",
    },
    {
      field: "Cost_of_the_Product",
      labelId: "Harga Produk",
      labelEn: "Product Cost",
      unit: " USD",
    },
    {
      field: "Customer_care_calls",
      labelId: "Jumlah Panggilan CS",
      labelEn: "Customer Care Calls",
      unit: "",
    },
    {
      field: "Prior_purchases",
      labelId: "Jumlah Transaksi Sebelumnya",
      labelEn: "Prior Purchases",
      unit: "",
    },
  ];

  for (const spec of specs) {
    const val = features[spec.field];
    const bounds = TRAIN_DATA_RANGES[spec.field];
    if (val < bounds.min || val > bounds.max) {
      warnings.push({
        field: spec.field,
        label: lang === "en" ? spec.labelEn : spec.labelId,
        valueText: `${fmt(val)}${spec.unit}`,
        rangeText: `${fmt(bounds.min)}-${fmt(bounds.max)}${spec.unit}`,
      });
    }
  }

  return warnings;
}

export function analyzeShipmentDrivers(
  features: ShipmentFeatures,
  lang: Language,
): ShipmentDriver[] {
  const drivers: ShipmentDriver[] = [];
  const weightFmt = features.Weight_in_gms.toLocaleString(lang === "en" ? "en-US" : "id-ID");

  if (features.Discount_offered > 10) {
    drivers.push({
      id: "discount",
      tone: "high",
      label:
        lang === "en"
          ? `Discount ${features.Discount_offered}% (> 10%)`
          : `Diskon ${features.Discount_offered}% (> 10%)`,
      detail:
        lang === "en"
          ? "Historical orders with > 10% discount show a 100% delay rate."
          : "Di data historis, 100% pesanan dengan diskon > 10% berakhir terlambat.",
    });
  } else {
    drivers.push({
      id: "discount",
      tone: "low",
      label:
        lang === "en"
          ? `Discount ${features.Discount_offered}% (<= 10%)`
          : `Diskon ${features.Discount_offered}% (<= 10%)`,
      detail:
        lang === "en"
          ? "Inside the normal discount band (46.89% historical delay rate)."
          : "Berada di zona diskon normal (laju keterlambatan historis 46,89%).",
    });
  }

  // Align weight bands with actual CART (<= 4,045.5 g) and Random Forest (4,000-4,100 g / 5,982.5 g) splits.
  if (features.Weight_in_gms >= 2000 && features.Weight_in_gms <= 3999) {
    drivers.push({
      id: "weight",
      tone: "high",
      label:
        lang === "en"
          ? `Weight ${weightFmt} g (2-4 kg band)`
          : `Berat ${weightFmt} g (zona 2-4 kg)`,
      detail:
        lang === "en"
          ? "Critical mid-weight band recorded a 99.89% historical delay rate."
          : "Zona berat kritis 2.000-3.999 g mencatat laju keterlambatan 99,89%.",
    });
  } else if (features.Weight_in_gms >= 4000 && features.Weight_in_gms <= 4100) {
    drivers.push({
      id: "weight",
      tone: "med",
      label:
        lang === "en"
          ? `Weight ${weightFmt} g (model threshold band)`
          : `Berat ${weightFmt} g (zona ambang model)`,
      detail:
        lang === "en"
          ? "Sits right at the tree split boundary (4,045.5 g CART / 4,000-4,100 g RF), where historical delays still average 50-54% before dropping above 4,100 g."
          : "Tepat di area ambang potong pohon (4.045,5 g CART / 4.000-4.100 g RF) dengan laju terlambat historis 50-54% sebelum benar-benar turun di atas 4.100 g.",
    });
  } else if (features.Weight_in_gms >= 4101 && features.Weight_in_gms <= 5999) {
    drivers.push({
      id: "weight",
      tone: "low",
      label:
        lang === "en"
          ? `Weight ${weightFmt} g (4.1-6 kg safe band)`
          : `Berat ${weightFmt} g (zona aman 4,1-6 kg)`,
      detail:
        lang === "en"
          ? "Safest historical weight segment with delay rate dropping to 42-44%."
          : "Segmen berat paling aman dengan laju keterlambatan turun ke 42-44%.",
    });
  } else if (features.Weight_in_gms >= 6000) {
    drivers.push({
      id: "weight",
      tone: "neutral",
      label:
        lang === "en"
          ? `Weight ${weightFmt} g (above 5,982.5 g max tree split)`
          : `Berat ${weightFmt} g (di atas split maks 5.982,5 g)`,
      detail:
        lang === "en"
          ? "Only 11 training rows exceed 6 kg (max 7,846 g); tree models map weights above 5,982.5 g into the rightmost leaf (~45.9%)."
          : "Hanya 11 baris data latih melebihi 6 kg (maks 7.846 g); model pohon memetakan berat di atas 5.982,5 g ke daun kanan terakhir (~45,9%).",
    });
  } else {
    drivers.push({
      id: "weight",
      tone: "med",
      label:
        lang === "en"
          ? `Weight ${weightFmt} g (light < 2 kg)`
          : `Berat ${weightFmt} g (ringan < 2 kg)`,
      detail:
        lang === "en"
          ? "Light parcels under 2 kg record 50.75% delays even at <= 10% discount (67.79% overall)."
          : "Paket ringan di bawah 2 kg mencatat 50,75% keterlambatan walau diskon <= 10% (67,79% keseluruhan).",
    });
  }

  if (features.Product_importance === "high") {
    drivers.push({
      id: "importance",
      tone: "med",
      label: lang === "en" ? "Product importance: high" : "Prioritas produk: high",
      detail:
        lang === "en"
          ? "High-priority items average 64.98% delays vs ~59% for low/medium."
          : "Produk prioritas tinggi mencatat laju telat 64,98% dibanding ~59% di low/medium.",
    });
  }

  if (
    features.Discount_offered <= 10 &&
    features.Weight_in_gms <= 4045 &&
    features.Prior_purchases <= 3
  ) {
    drivers.push({
      id: "prior",
      tone: "med",
      label:
        lang === "en"
          ? `Prior purchases: ${features.Prior_purchases} (<= 3)`
          : `Transaksi sebelumnya: ${features.Prior_purchases} (<= 3)`,
      detail:
        lang === "en"
          ? "Matches the CART tree branch linking <= 3 prior orders under 4,045 g with higher risk."
          : "Masuk cabang aturan CART yang mengaitkan <= 3 pesanan terdahulu di bawah 4.045 g dengan risiko lebih tinggi.",
    });
  }

  return drivers;
}
