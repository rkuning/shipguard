import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HistoryPage } from "@/pages/HistoryPage";
import { renderWithProviders } from "@/test/test-utils";
import type { HistoryResponse } from "@/types/api";

const MOCK_HISTORY_PAGE_1: HistoryResponse = {
  items: [
    {
      record_id: "rec-hist-001",
      batch_id: "batch-hist-001",
      source_type: "single",
      model_used: "random_forest",
      row_index: 0,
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
      prediction_code: 1,
      prediction_label: "Berisiko Terlambat",
      probability: { terlambat: 0.9962, tepat_waktu: 0.0038 },
      risk_level: "Tinggi",
      recommendation: "Prioritaskan pengepakan lebih awal.",
      created_at: "2027-01-01T10:15:00Z",
    },
  ],
  summary: {
    total_records: 25,
    terlambat_count: 15,
    tepat_waktu_count: 10,
    high_risk_count: 12,
    medium_risk_count: 5,
    low_risk_count: 8,
  },
  meta: {
    total: 25,
    limit: 20,
    offset: 0,
    has_next: true,
  },
};

const EMPTY_HISTORY: HistoryResponse = {
  items: [],
  summary: {
    total_records: 0,
    terlambat_count: 0,
    tepat_waktu_count: 0,
    high_risk_count: 0,
    medium_risk_count: 0,
    low_risk_count: 0,
  },
  meta: {
    total: 0,
    limit: 20,
    offset: 0,
    has_next: false,
  },
};

describe("HistoryPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loaded records, expands 10-feature details, and paginates with offset", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(MOCK_HISTORY_PAGE_1), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<HistoryPage />, { initialRoute: "/history" });

    expect(await screen.findByText(/Block F/i)).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Penjelasan istilah: Audit Log Cloudflare D1/i }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/3NF/i);
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Level Risiko/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Peluang Terlambat/i }),
    ).toBeInTheDocument();

    // Expand 10-feature audit drawer for the row.
    await user.click(screen.getByRole("button", { name: /Lihat 10 Fitur/i }));
    expect(screen.getByText(/Customer_care_calls/i)).toBeInTheDocument();
    expect(screen.getByText(/Cost_of_the_Product/i)).toBeInTheDocument();

    // Next page requests offset=20.
    const nextButton = screen.getByRole("button", { name: /Berikutnya/i });
    expect(nextButton).toBeEnabled();
    await user.click(nextButton);

    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes("offset=20"))).toBe(true);
    });
  });

  it("applies risk filter buttons and updates query params", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(EMPTY_HISTORY), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<HistoryPage />, { initialRoute: "/history" });

    expect(await screen.findByText(/Belum ada riwayat sesuai filter/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Risiko Tinggi/i }));

    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes("risk_level=Tinggi"))).toBe(true);
    });
  });

  it("renders ErrorState on API failure and recovers when Retry is clicked", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "DB_ERROR", message: "D1 busy" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "DB_ERROR", message: "D1 busy" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_HISTORY_PAGE_1), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const user = userEvent.setup();
    renderWithProviders(<HistoryPage />, { initialRoute: "/history" });

    expect(await screen.findByRole("alert")).toHaveTextContent(/D1 busy/i);

    await user.click(screen.getByRole("button", { name: /Coba Lagi/i }));
    expect(await screen.findByText(/Block F/i)).toBeInTheDocument();
  });
});
