import type { BatchPredictItemResponse, ShipmentFeatures } from "@/types/api";
import { TEMPLATE_SAMPLE_ROWS } from "@/utils/presets";
import { REQUIRED_FEATURE_COLUMNS, validateShipmentFeatures } from "@/utils/schema";

export const MAX_BATCH_ROWS = 100;

export interface CsvRowError {
  rowNumber: number;
  field: string;
  message: string;
}

export type CsvParseResult =
  | {
      ok: true;
      rows: ShipmentFeatures[];
      bomStripped: boolean;
    }
  | {
      ok: false;
      code: "EMPTY_FILE" | "MISSING_COLUMNS" | "TOO_MANY_ROWS" | "INVALID_ROWS";
      missingColumns?: string[];
      rowCount?: number;
      rowErrors: CsvRowError[];
    };

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseStrictNumber(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") {
    return Number.NaN;
  }
  return Number(raw.trim());
}

export function parseShipmentCsv(rawText: string): CsvParseResult {
  // Raw Kaggle exports often start with a UTF-8 BOM before the first header.
  const bomStripped = rawText.startsWith("\uFEFF");
  const normalized = (bomStripped ? rawText.slice(1) : rawText).trim();
  if (!normalized) {
    return { ok: false, code: "EMPTY_FILE", rowErrors: [] };
  }

  const lines = normalized.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const headerLine = lines[0];
  if (!headerLine || lines.length < 2) {
    return { ok: false, code: "EMPTY_FILE", rowErrors: [] };
  }

  const headers = splitCsvLine(headerLine);
  const headerIndex = new Map<string, number>();
  headers.forEach((name, idx) => {
    headerIndex.set(name, idx);
  });

  const missingColumns = REQUIRED_FEATURE_COLUMNS.filter((col) => !headerIndex.has(col));
  if (missingColumns.length > 0) {
    return {
      ok: false,
      code: "MISSING_COLUMNS",
      missingColumns,
      rowErrors: [],
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_BATCH_ROWS) {
    return {
      ok: false,
      code: "TOO_MANY_ROWS",
      rowCount: dataLines.length,
      rowErrors: [],
    };
  }

  const rows: ShipmentFeatures[] = [];
  const rowErrors: CsvRowError[] = [];

  dataLines.forEach((line, idx) => {
    const cells = splitCsvLine(line);
    const getCell = (col: string): string | undefined => {
      const pos = headerIndex.get(col);
      return pos === undefined ? undefined : cells[pos];
    };

    const candidate = {
      Warehouse_block: getCell("Warehouse_block"),
      Mode_of_Shipment: getCell("Mode_of_Shipment"),
      Customer_care_calls: parseStrictNumber(getCell("Customer_care_calls")),
      Customer_rating: parseStrictNumber(getCell("Customer_rating")),
      Cost_of_the_Product: parseStrictNumber(getCell("Cost_of_the_Product")),
      Prior_purchases: parseStrictNumber(getCell("Prior_purchases")),
      Product_importance: getCell("Product_importance")?.toLowerCase(),
      Gender: getCell("Gender")?.toUpperCase(),
      Discount_offered: parseStrictNumber(getCell("Discount_offered")),
      Weight_in_gms: parseStrictNumber(getCell("Weight_in_gms")),
    };

    const validated = validateShipmentFeatures(candidate);
    if (validated.ok) {
      rows.push(validated.data);
    } else {
      validated.issues.forEach((issue) => {
        rowErrors.push({
          rowNumber: idx + 1,
          field: String(issue.field),
          message: issue.message,
        });
      });
    }
  });

  if (rowErrors.length > 0) {
    return { ok: false, code: "INVALID_ROWS", rowErrors };
  }

  return { ok: true, rows, bomStripped };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateTemplateCsv(): string {
  const header = REQUIRED_FEATURE_COLUMNS.join(",");
  const body = TEMPLATE_SAMPLE_ROWS.map((row) =>
    REQUIRED_FEATURE_COLUMNS.map((col) => escapeCsvCell(row[col])).join(","),
  );
  return [header, ...body].join("\n") + "\n";
}

export function buildBatchResultCsv(
  items: readonly ShipmentFeatures[],
  results: readonly BatchPredictItemResponse[],
): string {
  const header = [
    "row_index",
    ...REQUIRED_FEATURE_COLUMNS,
    "prediction_code",
    "prediction_label",
    "prob_terlambat",
    "prob_tepat_waktu",
    "risk_level",
    "recommendation",
  ].join(",");

  const lines = results.map((res) => {
    const feat = items[res.row_index];
    const featureCells = REQUIRED_FEATURE_COLUMNS.map((col) => (feat ? escapeCsvCell(feat[col]) : ""));
    return [
      res.row_index + 1,
      ...featureCells,
      res.prediction_code,
      escapeCsvCell(res.prediction_label),
      res.probability.terlambat,
      res.probability.tepat_waktu,
      escapeCsvCell(res.risk_level),
      escapeCsvCell(res.recommendation),
    ].join(",");
  });

  return [header, ...lines].join("\n") + "\n";
}
