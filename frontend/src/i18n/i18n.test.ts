import { describe, expect, it } from "vitest";
import { en } from "./en";
import { glossaryEn } from "./glossary.en";
import { glossaryId } from "./glossary.id";
import type { GlossaryTermKey } from "./glossary.types";
import { id } from "./id";

function flattenStrings(obj: unknown, prefix = ""): Array<{ key: string; value: string }> {
  if (typeof obj === "string") {
    return [{ key: prefix, value: obj }];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) => flattenStrings(item, `${prefix}[${idx}]`));
  }
  if (obj && typeof obj === "object") {
    return Object.entries(obj).flatMap(([k, v]) =>
      flattenStrings(v, prefix ? `${prefix}.${k}` : k),
    );
  }
  return [];
}

const DIRECTIONAL_METRICS: readonly GlossaryTermKey[] = [
  "accuracy",
  "precision",
  "recall",
  "f1_score",
  "roc_auc",
  "oof_threshold",
  "feature_importance",
  "delay_rate",
  "iqr_outlier",
  "pearson_r",
  "p_value",
  "delay_probability",
  "risk_level",
  "cm_fp",
  "cm_fn",
];

describe("bilingual ID and EN dictionaries", () => {
  it("keeps 100% key parity between Indonesian and English UI dictionaries", () => {
    const idKeys = flattenStrings(id).map((entry) => entry.key).sort();
    const enKeys = flattenStrings(en).map((entry) => entry.key).sort();
    expect(idKeys).toEqual(enKeys);
  });

  it("keeps 100% key parity across all 30 data mining glossary entries", () => {
    const idKeys = Object.keys(glossaryId).sort();
    const enKeys = Object.keys(glossaryEn).sort();
    expect(idKeys).toEqual(enKeys);
    expect(idKeys.length).toBe(30);

    for (const metricKey of DIRECTIONAL_METRICS) {
      expect(glossaryId[metricKey].whenHigh?.trim().length).toBeGreaterThan(10);
      expect(glossaryId[metricKey].whenLow?.trim().length).toBeGreaterThan(10);
      expect(glossaryEn[metricKey].whenHigh?.trim().length).toBeGreaterThan(10);
      expect(glossaryEn[metricKey].whenLow?.trim().length).toBeGreaterThan(10);
    }
  });

  it("contains zero em dashes, zero-width Unicode, or banned AI buzzwords across UI and glossary", () => {
    const all = [
      ...flattenStrings(id),
      ...flattenStrings(en),
      ...flattenStrings(glossaryId, "glossaryId"),
      ...flattenStrings(glossaryEn, "glossaryEn"),
    ];
    const zeroWidth = /[\u200B-\u200D\u2060\uFEFF]/;
    const buzzwords =
      /\b(ai powered|revolutionary|next generation|seamless|cutting edge|effortless)\b/i;

    for (const entry of all) {
      expect(entry.value, `em dash in ${entry.key}`).not.toContain("\u2014");
      expect(entry.value, `zero-width char in ${entry.key}`).not.toMatch(zeroWidth);
      expect(entry.value, `AI buzzword in ${entry.key}`).not.toMatch(buzzwords);
    }
  });
});
