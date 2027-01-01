import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PredictPage } from "@/pages/PredictPage";
import { renderWithProviders } from "@/test/test-utils";
import type { PredictResponse } from "@/types/api";

const MOCK_DELAYED_RESPONSE: PredictResponse = {
  batch_id: "batch-test-001",
  record_id: "rec-test-001",
  model_used: "random_forest",
  prediction_code: 1,
  prediction_label: "Berisiko Terlambat",
  probability: { terlambat: 0.9962, tepat_waktu: 0.0038 },
  risk_level: "Tinggi",
  recommendation:
    "Prioritaskan pengepakan lebih awal, tambahkan buffer serah terima kurir, dan aktifkan pantauan SLA.",
};

describe("PredictPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fills preset values, submits prediction, renders plain bordered recommendation and technical details", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(MOCK_DELAYED_RESPONSE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<PredictPage />);

    await user.click(screen.getByRole("button", { name: /Promo Diskon Tinggi/i }));

    const discountInput = screen.getByLabelText(/Diskon Diberikan/i) as HTMLInputElement;
    expect(discountInput.value).toBe("35");

    await user.click(screen.getByRole("button", { name: /Hitung Risiko Pengiriman/i }));

    expect(await screen.findByText("Berisiko Terlambat")).toBeInTheDocument();
    expect(screen.getByText(/99[.,]62%/)).toBeInTheDocument();

    const recommendationBox = screen.getByTestId("recommendation-box");
    expect(recommendationBox).toHaveTextContent(/Prioritaskan pengepakan/i);
    expect(recommendationBox.className).not.toMatch(/border-l-[24]/);

    // Technical details stay collapsed until opened for progressive disclosure.
    expect(screen.queryByText("rec-test-001")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Detail Teknis/i }));
    expect(screen.getByText("rec-test-001")).toBeInTheDocument();
    expect(screen.getByText("batch-test-001")).toBeInTheDocument();
    expect(screen.getByText(/Reached\.on\.Time_Y\.N/i)).toBeInTheDocument();

    // Verify adaptive tooltips explain edge models, delay probability, and risk thresholds.
    await user.click(screen.getByRole("button", { name: /Penjelasan istilah: Pilihan 3 Model/i }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/Random Forest/i);
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /Penjelasan istilah: Level Risiko/i }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/70%/i);
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("button", { name: /Penjelasan istilah: Peluang Terlambat/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("drivers-box")).toHaveTextContent(/Diskon 35%/i);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(String(url)).toContain("/v1/predict");
    expect(init?.method).toBe("POST");
  });

  it("compares all 3 edge models in parallel for the same shipment inputs", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { model: PredictResponse["model_used"] };
      const probByModel: Record<PredictResponse["model_used"], number> = {
        random_forest: 0.9962,
        decision_tree: 0.985,
        naive_bayes: 0.42,
      };
      const p = probByModel[body.model];
      const delayed = p >= 0.5;
      const res: PredictResponse = {
        ...MOCK_DELAYED_RESPONSE,
        model_used: body.model,
        prediction_code: delayed ? 1 : 0,
        prediction_label: delayed ? "Berisiko Terlambat" : "Diprediksi Tepat Waktu",
        probability: { terlambat: p, tepat_waktu: Number((1 - p).toFixed(4)) },
        risk_level: p >= 0.7 ? "Tinggi" : p >= 0.5 ? "Sedang" : "Rendah",
      };
      return Promise.resolve(
        new Response(JSON.stringify(res), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    const user = userEvent.setup();
    renderWithProviders(<PredictPage />);

    await user.click(screen.getByRole("button", { name: /Bandingkan 3 Model/i }));

    const comparePanel = await screen.findByTestId("compare-models-panel");
    expect(comparePanel).toHaveTextContent(/Random Forest/i);
    expect(comparePanel).toHaveTextContent(/Decision Tree/i);
    expect(comparePanel).toHaveTextContent(/Gaussian Naive Bayes/i);
    expect(comparePanel).toHaveTextContent(/Berbeda keputusan/i);
    expect(screen.queryByTestId("recommendation-box")).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // Switching back to single prediction must clear the 3-model comparison panel.
    await user.click(screen.getByRole("button", { name: /Hitung Risiko Pengiriman/i }));
    expect(await screen.findByTestId("recommendation-box")).toBeInTheDocument();
    expect(screen.queryByTestId("compare-models-panel")).not.toBeInTheDocument();

    // Switching back to 3-model comparison must clear the single-prediction panel.
    await user.click(screen.getByRole("button", { name: /Bandingkan 3 Model/i }));
    expect(await screen.findByTestId("compare-models-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("recommendation-box")).not.toBeInTheDocument();
  });

  it("blocks invalid Discount_offered input with aria-invalid and avoids calling API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = userEvent.setup();
    renderWithProviders(<PredictPage />);

    const discountInput = screen.getByLabelText(/Diskon Diberikan/i);
    await user.clear(discountInput);
    await user.type(discountInput, "150");
    await user.click(screen.getByRole("button", { name: /Hitung Risiko Pengiriman/i }));

    expect(discountInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("never exposes knn in the edge model selector", () => {
    renderWithProviders(<PredictPage />);
    expect(screen.queryByText(/K-Nearest Neighbor/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Model Klasifikasi/i)).toBeInTheDocument();
  });

  it("shows Out-of-Distribution warning when inputs exceed Train.csv bounds", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ...MOCK_DELAYED_RESPONSE,
          prediction_code: 0,
          prediction_label: "Diprediksi Tepat Waktu",
          probability: { terlambat: 0.4591, tepat_waktu: 0.5409 },
          risk_level: "Rendah",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<PredictPage />);

    const weightInput = screen.getByLabelText(/Berat Paket/i);
    const priorInput = screen.getByLabelText(/Jumlah Transaksi Sebelumnya/i);
    await user.clear(weightInput);
    await user.type(weightInput, "8000");
    await user.clear(priorInput);
    await user.type(priorInput, "77");
    await user.click(screen.getByRole("button", { name: /Hitung Risiko Pengiriman/i }));

    const oodBox = await screen.findByTestId("ood-warning-box");
    expect(oodBox).toHaveTextContent(/Out-of-Distribution/i);
    expect(oodBox).toHaveTextContent(/8\.000 g/);
    expect(oodBox).toHaveTextContent(/2-10/);
    expect(screen.getByTestId("drivers-box")).toHaveTextContent(/Info Model/i);
  });

  it("renders accessible ErrorState on 429 rate limit and retries cleanly", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests" },
          }),
          {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "10" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(MOCK_DELAYED_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const user = userEvent.setup();
    renderWithProviders(<PredictPage />);

    await user.click(screen.getByRole("button", { name: /Hitung Risiko Pengiriman/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Batas permintaan tercapai/i);

    await user.click(screen.getByRole("button", { name: /Coba Lagi/i }));
    await waitFor(() => {
      expect(screen.getByText("Berisiko Terlambat")).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
