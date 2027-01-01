import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BatchPage } from "@/pages/BatchPage";
import { renderWithProviders } from "@/test/test-utils";
import type { BatchPredictResponse } from "@/types/api";
import { generateTemplateCsv } from "@/utils/csv";

const MOCK_BATCH_RESPONSE: BatchPredictResponse = {
  batch_id: "batch-csv-001",
  model_used: "random_forest",
  summary: {
    total_items: 2,
    terlambat_count: 1,
    tepat_waktu_count: 1,
    terlambat_pct: 50.0,
  },
  results: [
    {
      row_index: 0,
      record_id: "rec-b1",
      prediction_code: 1,
      prediction_label: "Berisiko Terlambat",
      probability: { terlambat: 0.994, tepat_waktu: 0.006 },
      risk_level: "Tinggi",
      recommendation: "Prioritaskan pengepakan lebih awal.",
    },
    {
      row_index: 1,
      record_id: "rec-b2",
      prediction_code: 0,
      prediction_label: "Diprediksi Tepat Waktu",
      probability: { terlambat: 0.341, tepat_waktu: 0.659 },
      risk_level: "Rendah",
      recommendation: "Lanjutkan alur standar.",
    },
  ],
};

const VALID_TWO_ROW_BOM_CSV =
  "\uFEFFID,Warehouse_block,Mode_of_Shipment,Customer_care_calls,Customer_rating,Cost_of_the_Product,Prior_purchases,Product_importance,Gender,Discount_offered,Weight_in_gms\n" +
  "1,F,Ship,4,2,245,3,medium,M,35,1850\n" +
  "2,A,Road,5,4,195,5,low,F,4,4800\n";

describe("BatchPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows empty state initially with template download and sample load controls", () => {
    renderWithProviders(<BatchPage />);
    expect(screen.getByText(/Belum ada file CSV dimuat/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unduh Template CSV/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Muat 5 Baris Contoh/i })).toBeInTheDocument();
  });

  it("parses BOM CSV, submits batch prediction, renders summary and DataTable, and enables CSV export", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(MOCK_BATCH_RESPONSE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<BatchPage />);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const csvFile = new File([VALID_TWO_ROW_BOM_CSV], "orders.csv", { type: "text/csv" });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    expect(await screen.findByText(/UTF-8 BOM terdeteksi/i)).toBeInTheDocument();
    expect(screen.getByText(/2 baris siap kirim/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Jalankan Skrining Batch/i }));

    expect((await screen.findAllByText("Berisiko Terlambat")).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Diprediksi Tepat Waktu").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("button", { name: /Ekspor Hasil CSV/i })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /Penjelasan istilah: Aturan CSV/i }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/100 baris/i);
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Level Risiko/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Peluang Terlambat/i }),
    ).toBeInTheDocument();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(String(url)).toContain("/v1/predict/batch");
    expect(init?.method).toBe("POST");
  });

  it("rejects CSV exceeding 100 rows without calling backend API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderWithProviders(<BatchPage />);

    const lines = generateTemplateCsv().trim().split("\n");
    const header = lines[0]!;
    const row = lines[1]!;
    const oversizedCsv = [header, ...Array.from({ length: 101 }, () => row)].join("\n");

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const csvFile = new File([oversizedCsv], "too-many.csv", { type: "text/csv" });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/melebihi batas 100 baris/i);
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
