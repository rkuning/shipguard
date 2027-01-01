import { describe, expect, it } from "vitest";
import { en } from "./en";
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

describe("bilingual ID and EN dictionaries", () => {
  it("keeps 100% key parity between Indonesian and English", () => {
    const idKeys = flattenStrings(id).map((entry) => entry.key).sort();
    const enKeys = flattenStrings(en).map((entry) => entry.key).sort();
    expect(idKeys).toEqual(enKeys);
  });

  it("contains zero em dashes, zero-width Unicode, or banned AI buzzwords", () => {
    const all = [...flattenStrings(id), ...flattenStrings(en)];
    const zeroWidth = /[\u200B-\u200D\u2060\uFEFF]/;
    const buzzwords = /\b(ai powered|revolutionary|next generation|seamless|cutting edge|effortless)\b/i;

    for (const entry of all) {
      expect(entry.value, `em dash in ${entry.key}`).not.toContain("\u2014");
      expect(entry.value, `zero-width char in ${entry.key}`).not.toMatch(zeroWidth);
      expect(entry.value, `AI buzzword in ${entry.key}`).not.toMatch(buzzwords);
    }
  });
});
