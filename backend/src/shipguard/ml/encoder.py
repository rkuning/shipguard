from __future__ import annotations

from collections.abc import Mapping
from typing import Any


def encode_features(features: Mapping[str, Any], encoding_spec: Mapping[str, Any]) -> list[float]:
    vec = [float(features[col]) for col in encoding_spec["numeric_features"]]
    vec.append(float(encoding_spec["ordinal_maps"]["Product_importance"][features["Product_importance"]]))
    vec.append(float(encoding_spec["binary_maps"]["Gender"][features["Gender"]]))
    for block in encoding_spec["onehot_categories"]["Warehouse_block"]:
        vec.append(1.0 if features["Warehouse_block"] == block else 0.0)
    for mode in encoding_spec["onehot_categories"]["Mode_of_Shipment"]:
        vec.append(1.0 if features["Mode_of_Shipment"] == mode else 0.0)
    return vec
