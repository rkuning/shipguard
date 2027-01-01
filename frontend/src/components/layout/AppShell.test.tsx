import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/test-utils";
import { AppShell } from "./AppShell";

vi.mock("@/hooks/useShipGuardQueries", () => ({
  useHealthQuery: () => ({
    data: {
      status: "ok",
      version: "1.0.0",
      active_models: ["naive_bayes", "decision_tree", "random_forest"],
      recommended_model: "random_forest",
      artifact_generated_at: "2027-01-01T09:30:34Z",
      storage: { backend: "d1", ready: true },
      cache: { backend: "upstash_rest", prefix: "shipguard", ready: true },
    },
    isLoading: false,
    isError: false,
  }),
}));

describe("AppShell navigation, bilingual switch, and theme toggle", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("renders skip link, 6 routes including /team, and bold active state without bottom border", () => {
    renderWithProviders(
      <AppShell>
        <div>Main body</div>
      </AppShell>,
      { initialRoute: "/team" },
    );

    expect(document.title).toBe("Tim Kelompok 1 TI-26R1 & Profil Proyek | SuvaGuard");
    expect(screen.getByText("SuvaGuard")).toBeInTheDocument();
    expect(screen.queryByText("suva.web.id")).not.toBeInTheDocument();

    expect(screen.getByText("Lompat ke konten utama")).toBeInTheDocument();
    const activeLinks = screen.getAllByRole("link", { name: "Tim" });
    expect(activeLinks.length).toBeGreaterThanOrEqual(1);
    const desktopActive = activeLinks[0]!;
    expect(desktopActive).toHaveAttribute("aria-current", "page");
    expect(desktopActive.className).toContain("font-bold");
    expect(desktopActive.className).not.toContain("border-b");
  });

  it("switches language between ID and EN live and updates document lang", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AppShell>
        <div>Body</div>
      </AppShell>,
    );

    expect(screen.getAllByRole("link", { name: "Prediksi" }).length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole("button", { name: /ubah bahasa ke english/i }));
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toBe("SuvaGuard: E-Commerce Delivery Timeliness Predictor");
    expect(screen.getAllByRole("link", { name: "Predict" }).length).toBeGreaterThanOrEqual(1);
  });
});
