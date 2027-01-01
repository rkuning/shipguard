import { describe, expect, it } from "vitest";
import {
  buildCloudflareHeaders,
  buildInitialHtmlSeoTags,
  buildRobotsTxt,
  buildSitemapXml,
  parseIndexingFlag,
} from "@/seo/buildArtifacts";

const BASE_HEADERS = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
`;

describe("build-time SEO artifact generators", () => {
  it("parses VITE_SEO_INDEXING conservatively with false default", () => {
    expect(parseIndexingFlag(undefined)).toBe(false);
    expect(parseIndexingFlag("false")).toBe(false);
    expect(parseIndexingFlag("true")).toBe(true);
    expect(parseIndexingFlag("TRUE")).toBe(true);
  });

  it("generates noindex-safe robots.txt, empty sitemap, and X-Robots-Tag header when disabled", () => {
    const robots = buildRobotsTxt({ siteUrl: "https://suva.web.id", indexingEnabled: false });
    expect(robots).toContain("Allow: /");
    expect(robots).not.toContain("Disallow: /");
    expect(robots).not.toContain("Sitemap:");

    const sitemap = buildSitemapXml({ siteUrl: "https://suva.web.id", indexingEnabled: false });
    expect(sitemap).not.toContain("<url>");
    expect(sitemap).toContain("http://www.sitemaps.org/schemas/sitemap/0.9");

    const headers = buildCloudflareHeaders(BASE_HEADERS, false);
    expect(headers).toContain("X-Robots-Tag: noindex, nofollow, noarchive");

    const tags = buildInitialHtmlSeoTags({
      siteUrl: "https://suva.web.id",
      indexingEnabled: false,
    });
    expect(tags.some((t) => t.tag === "meta" && t.attrs?.name === "robots" && t.attrs?.content === "noindex, nofollow")).toBe(true);
    expect(tags.some((t) => t.tag === "link" && t.attrs?.rel === "canonical")).toBe(false);
    expect(tags.some((t) => t.tag === "script" && t.attrs?.type === "application/ld+json")).toBe(true);
  });

  it("generates full 6-route sitemap, Sitemap robots directive, canonical, and clean headers when enabled", () => {
    const robots = buildRobotsTxt({ siteUrl: "https://suva.web.id", indexingEnabled: true });
    expect(robots).toContain("Sitemap: https://suva.web.id/sitemap.xml");

    const sitemap = buildSitemapXml({ siteUrl: "https://suva.web.id", indexingEnabled: true });
    expect(sitemap).toContain("<loc>https://suva.web.id/</loc>");
    expect(sitemap).toContain("<loc>https://suva.web.id/batch</loc>");
    expect(sitemap).toContain("<loc>https://suva.web.id/history</loc>");
    expect(sitemap).toContain("<loc>https://suva.web.id/eda</loc>");
    expect(sitemap).toContain("<loc>https://suva.web.id/evaluation</loc>");
    expect(sitemap).toContain("<loc>https://suva.web.id/team</loc>");

    const headers = buildCloudflareHeaders(BASE_HEADERS, true);
    expect(headers).not.toContain("X-Robots-Tag");

    const tags = buildInitialHtmlSeoTags({
      siteUrl: "https://suva.web.id",
      indexingEnabled: true,
    });
    expect(tags.some((t) => t.tag === "link" && t.attrs?.rel === "canonical" && t.attrs?.href === "https://suva.web.id/")).toBe(true);
    expect(tags.some((t) => t.tag === "meta" && t.attrs?.name === "robots" && String(t.attrs?.content).startsWith("index, follow"))).toBe(true);
  });
});
