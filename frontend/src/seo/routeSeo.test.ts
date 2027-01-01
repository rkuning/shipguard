import { describe, expect, it } from "vitest";
import { getRouteSeoMetadata, INDEXABLE_ROUTES } from "@/seo/routeSeo";

describe("routeSeo metadata and Schema.org JSON-LD", () => {
  it("defaults to noindex and omits canonical when indexingEnabled is false", () => {
    const meta = getRouteSeoMetadata({
      pathname: "/",
      lang: "id",
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    });

    expect(meta.documentTitle).toBe("Prediksi | ShipGuard");
    expect(meta.robotsContent).toBe("noindex, nofollow");
    expect(meta.includeCanonical).toBe(false);
    expect(meta.imageUrl).toBe("https://suva.web.id/og-card.png");
  });

  it("enables index, follow and emits canonical when indexingEnabled is true", () => {
    const meta = getRouteSeoMetadata({
      pathname: "/evaluation",
      lang: "en",
      siteUrl: "https://suva.web.id",
      indexingEnabled: true,
    });

    expect(meta.documentTitle).toBe("Models | ShipGuard");
    expect(meta.robotsContent).toContain("index, follow");
    expect(meta.includeCanonical).toBe(true);
    expect(meta.canonicalUrl).toBe("https://suva.web.id/evaluation");
    expect(meta.ogType).toBe("article");
  });

  it("covers all 6 routes with unique bilingual titles, descriptions, and valid @graph nodes", () => {
    for (const lang of ["id", "en"] as const) {
      const seenTitles = new Set<string>();
      const seenDescs = new Set<string>();

      for (const { path } of INDEXABLE_ROUTES) {
        const meta = getRouteSeoMetadata({
          pathname: path,
          lang,
          siteUrl: "https://suva.web.id",
          indexingEnabled: true,
        });

        expect(seenTitles.has(meta.documentTitle)).toBe(false);
        expect(seenDescs.has(meta.description)).toBe(false);
        seenTitles.add(meta.documentTitle);
        seenDescs.add(meta.description);

        expect(meta.description.length).toBeGreaterThanOrEqual(90);
        expect(meta.description.length).toBeLessThanOrEqual(190);

        const graph = meta.jsonLd["@graph"] as Record<string, unknown>[];
        expect(meta.jsonLd["@context"]).toBe("https://schema.org");
        expect(Array.isArray(graph)).toBe(true);
        expect(graph.some((n) => n["@type"] === "Organization")).toBe(true);
        expect(graph.some((n) => n["@type"] === "WebSite")).toBe(true);
        expect(graph.some((n) => n["@type"] === "BreadcrumbList")).toBe(true);
      }
    }
  });

  it("includes specialized Dataset, TechArticle, AboutPage, and WebApplication schemas", () => {
    const homeGraph = getRouteSeoMetadata({
      pathname: "/",
      lang: "id",
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    }).jsonLd["@graph"] as Record<string, unknown>[];
    expect(homeGraph.some((n) => n["@type"] === "WebApplication")).toBe(true);

    const edaGraph = getRouteSeoMetadata({
      pathname: "/eda",
      lang: "id",
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    }).jsonLd["@graph"] as Record<string, unknown>[];
    const dataset = edaGraph.find((n) => n["@type"] === "Dataset");
    expect(dataset).toBeDefined();
    expect(dataset?.sameAs).toBe("https://www.kaggle.com/datasets/prachi13/customer-analytics");

    const evalGraph = getRouteSeoMetadata({
      pathname: "/evaluation",
      lang: "id",
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    }).jsonLd["@graph"] as Record<string, unknown>[];
    expect(evalGraph.some((n) => n["@type"] === "TechArticle")).toBe(true);

    const teamGraph = getRouteSeoMetadata({
      pathname: "/team",
      lang: "id",
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    }).jsonLd["@graph"] as Record<string, unknown>[];
    expect(teamGraph.some((n) => n["@type"] === "AboutPage")).toBe(true);
    const org = teamGraph.find((n) => n["@type"] === "Organization");
    expect(Array.isArray(org?.member)).toBe(true);
    expect((org?.member as unknown[]).length).toBe(3);
  });
});
