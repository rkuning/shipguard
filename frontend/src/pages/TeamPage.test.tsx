import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/test-utils";
import { TeamPage } from "./TeamPage";

describe("TeamPage", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("renders Group 1 members, NIMs, academic dossier, 3 pillars, and 6 CRISP-DM stages in Indonesian", () => {
    renderWithProviders(<TeamPage />, { initialRoute: "/team" });

    expect(
      screen.getByRole("heading", { name: /Tim Kelompok 1 & Gambaran Proyek ShipGuard/i }),
    ).toBeInTheDocument();

    const dossier = screen.getByTestId("academic-dossier");
    expect(dossier).toHaveTextContent("Dwi Hartanti, M.Kom");
    expect(dossier).toHaveTextContent("TI-26R1");
    expect(dossier.className).not.toContain("border-l-");

    const roster = screen.getByTestId("members-roster");
    expect(roster).toHaveTextContent("Gatot Irianto");
    expect(roster).toHaveTextContent("260103128");
    expect(roster).toHaveTextContent("Danang Ipul Basrin");
    expect(roster).toHaveTextContent("260103125");
    expect(roster).toHaveTextContent("Agung Sugiono");
    expect(roster).toHaveTextContent("260103120");

    expect(screen.getByRole("link", { name: "Buka Simulasi Prediksi" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "Lihat Evaluasi 4 Model" })).toHaveAttribute(
      "href",
      "/evaluation",
    );
    expect(screen.getByRole("link", { name: "Lihat Kontrak OpenAPI (/docs)" })).toHaveAttribute(
      "href",
      "https://api.suva.web.id/docs",
    );
    expect(screen.queryByRole("link", { name: "Buka Halaman Evaluasi" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Buka Dokumentasi Swagger API" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Coba Skrining Batch CSV" })).not.toBeInTheDocument();

    expect(screen.getByText("Pemodelan Data")).toBeInTheDocument();
    expect(screen.getByText("Layanan API & Basis Data")).toBeInTheDocument();
    expect(screen.getByText("Antarmuka Pengguna")).toBeInTheDocument();
    expect(screen.queryByText("ml-notebooks/")).not.toBeInTheDocument();

    expect(screen.getByText("Business Understanding")).toBeInTheDocument();
    expect(screen.getByText("Deployment")).toBeInTheDocument();
  });

  it("renders complete English copy when language preference is en", () => {
    localStorage.setItem("shipguard-lang", "en");
    renderWithProviders(<TeamPage />, { initialRoute: "/team" });

    expect(
      screen.getByRole("heading", { name: /Group 1 Team & ShipGuard Project Overview/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Group 1 Members" })).toBeInTheDocument();
    expect(screen.getByText("CRISP-DM Lifecycle Mapping")).toBeInTheDocument();
    expect(screen.getByText("Gatot Irianto")).toBeInTheDocument();
    expect(screen.getByText("Danang Ipul Basrin")).toBeInTheDocument();
    expect(screen.getByText("Agung Sugiono")).toBeInTheDocument();
  });
});
