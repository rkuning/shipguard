import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiRequest } from "./client";
import { getEda, getHealth, getHistory, getModelEvaluation, predictBatch, predictSingle } from "./endpoints";
import { SHIPMENT_PRESETS } from "@/utils/presets";

describe("typed API client and endpoints", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls exact /health and /v1/* paths", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getHealth();
    await getEda();
    await getModelEvaluation();
    await getHistory({ limit: 10, offset: 20, risk_level: "Tinggi", model: "random_forest" });
    await predictSingle({ model: "random_forest", features: SHIPMENT_PRESETS[0]!.features });
    await predictBatch({ model: "decision_tree", items: [SHIPMENT_PRESETS[0]!.features] });

    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls[0]).toMatch(/\/health$/);
    expect(calledUrls[1]).toMatch(/\/v1\/eda$/);
    expect(calledUrls[2]).toMatch(/\/v1\/models\/evaluation$/);
    expect(calledUrls[3]).toContain("/v1/predictions/history?limit=10&offset=20&risk_level=Tinggi&model=random_forest");
    expect(calledUrls[4]).toMatch(/\/v1\/predict$/);
    expect(calledUrls[5]).toMatch(/\/v1\/predict\/batch$/);
  });

  it("parses structured API error envelopes and Retry-After on 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: "RATE_LIMIT_EXCEEDED",
              message: "Rate limit exceeded.",
            },
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": "19",
            },
          },
        ),
      ),
    );

    await expect(apiRequest("/v1/predict", { method: "POST" })).rejects.toMatchObject({
      name: "ApiClientError",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      retryAfter: 19,
    });
  });

  it("wraps network errors into ApiClientError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(apiRequest("/health")).rejects.toBeInstanceOf(ApiClientError);
  });
});
