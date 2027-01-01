import type { Language } from "@/i18n/types";
import type { ShipmentFeatures } from "@/types/api";

export interface ShipmentDriver {
  id: string;
  tone: "high" | "med" | "low";
  label: string;
  detail: string;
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

  if (features.Weight_in_gms >= 2000 && features.Weight_in_gms <= 3999) {
    drivers.push({
      id: "weight",
      tone: "high",
      label: lang === "en" ? `Weight ${weightFmt} g (2-4 kg band)` : `Berat ${weightFmt} g (zona 2-4 kg)`,
      detail:
        lang === "en"
          ? "Critical mid-weight band recorded a 99.89% historical delay rate."
          : "Zona berat kritis 2.000-3.999 g mencatat laju keterlambatan 99,89%.",
    });
  } else if (features.Weight_in_gms >= 4000 && features.Weight_in_gms <= 5999) {
    drivers.push({
      id: "weight",
      tone: "low",
      label: lang === "en" ? `Weight ${weightFmt} g (4-6 kg band)` : `Berat ${weightFmt} g (zona 4-6 kg)`,
      detail:
        lang === "en"
          ? "Safest historical weight segment with delay rate dropping to 43.11%."
          : "Segmen berat paling aman dengan laju keterlambatan turun ke 43,11%.",
    });
  } else {
    drivers.push({
      id: "weight",
      tone: "med",
      label: lang === "en" ? `Weight ${weightFmt} g` : `Berat ${weightFmt} g`,
      detail:
        lang === "en"
          ? "Outside the safer 4-6 kg segment; monitor courier handoff timing."
          : "Di luar zona aman 4-6 kg; pantau jadwal serah terima kurir.",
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
          ? "Matches the CART tree branch linking <= 3 prior orders under 4 kg with higher risk."
          : "Masuk cabang aturan CART yang mengaitkan <= 3 pesanan terdahulu di bawah 4 kg dengan risiko lebih tinggi.",
    });
  }

  return drivers;
}
