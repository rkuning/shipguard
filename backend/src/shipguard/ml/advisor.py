from __future__ import annotations

from collections.abc import Mapping
from typing import Any

HIGH_RISK_THRESHOLD = 0.70
MEDIUM_RISK_THRESHOLD = 0.50


def classify_risk_level(prob_terlambat: float) -> str:
    if prob_terlambat >= HIGH_RISK_THRESHOLD:
        return "Tinggi"
    if prob_terlambat >= MEDIUM_RISK_THRESHOLD:
        return "Sedang"
    return "Rendah"


def build_recommendation(features: Mapping[str, Any], prediction_code: int, prob_terlambat: float) -> str:
    discount = float(features["Discount_offered"])
    weight = float(features["Weight_in_gms"])
    importance = str(features["Product_importance"])

    if prediction_code == 1:
        reasons: list[str] = []
        if discount > 10.0:
            reasons.append("diskon tinggi (> 10%)")
        if 2000.0 <= weight < 4000.0 or weight >= 6000.0:
            reasons.append("rentang berat paket berisiko tinggi")
        if importance == "high":
            reasons.append("produk prioritas tinggi")

        driver_text = ", ".join(reasons) if reasons else "kombinasi profil pengiriman"
        return (
            f"Terdeteksi risiko keterlambatan ({driver_text}). Prioritaskan pengepakan lebih awal, "
            "tambahkan buffer serah terima kurir, dan aktifkan pemantauan SLA proaktif."
        )

    if prob_terlambat >= 0.45:
        return (
            "Diprediksi tepat waktu dengan margin tipis. Proses sesuai jadwal reguler sambil "
            "memastikan serah terima ke kurir tidak melewati batas potong harian."
        )

    return "Diprediksi tepat waktu. Lanjutkan pemrosesan gudang sesuai prosedur standar reguler."
