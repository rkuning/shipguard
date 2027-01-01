import { screen, waitFor, within } from "@testing-library/react";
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

  it("renders readable dates, opens detail modal on row click, and paginates with offset", async () => {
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

    // Human-readable date renders instead of raw YYYY-MM-DD HH:MM:SS string, and Detail button column is gone.
    expect(screen.getByText(/1 Jan 2027/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Lihat 10 Fitur/i })).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Penjelasan istilah: Audit Log Cloudflare D1/i }),
    );
    expect(await screen.findByRole("dialog")).toHaveTextContent(/3NF/i);
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Level Risiko/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Peluang Terlambat/i }),
    ).toBeInTheDocument();

    // Click the table row directly to open the native modal with all 10 features.
    const row = screen.getByText(/Block F/i).closest("tr");
    expect(row).not.toBeNull();
    await user.click(row!);

    const modalBody = await screen.findByTestId("history-detail-modal-body");
    expect(within(modalBody).getByText("Customer_care_calls")).toBeInTheDocument();
    expect(within(modalBody).getByText("Cost_of_the_Product")).toBeInTheDocument();
    expect(within(modalBody).getByText("1.850 g")).toBeInTheDocument();
    expect(within(modalBody).getByText("35%")).toBeInTheDocument();

    // Close modal via the Close button.
    const closeButtons = screen.getAllByRole("button", { name: /^Tutup$/i });
    const footerCloseBtn = closeButtons[closeButtons.length - 1];
    expect(footerCloseBtn).toBeDefined();
    await user.click(footerCloseBtn!);
    expect(screen.queryByTestId("history-detail-modal-body")).not.toBeInTheDocument();

    // Keyboard Enter on a focused row opens the modal as well.
    row!.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByTestId("history-detail-modal-body")).toBeInTheDocument();
    const closeBtnAfterKey = screen.getAllByRole("button", { name: /^Tutup$/i })[0];
    expect(closeBtnAfterKey).toBeDefined();
    await user.click(closeBtnAfterKey!);
    expect(screen.queryByTestId("history-detail-modal-body")).not.toBeInTheDocument();

    // Next page requests offset=20.
    const nextButton = screen.getByRole("button", { name: /Berikutnya/i });
    expect(nextButton).toBeEnabled();
    await user.click(nextButton);

    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes("offset=20"))).toBe(true);
    });
  });

  it("applies segmented risk filter, updates query params, and supports filter reset", async () => {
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
    expect(screen.queryByRole("button", { name: /Atur Ulang/i })).not.toBeInTheDocument();

    const highRiskBtn = screen.getByRole("button", { name: /Risiko Tinggi/i });
    await user.click(highRiskBtn);

    expect(highRiskBtn).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([u]) => String(u));
      expect(urls.some((u) => u.includes("risk_level=Tinggi"))).toBe(true);
    });

    const resetBtn = screen.getByRole("button", { name: /Atur Ulang/i });
    await user.click(resetBtn);
    expect(screen.getByRole("button", { name: /^Semua$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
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
