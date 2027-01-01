import type { HtmlTagDescriptor } from "vite";
import { getRouteSeoMetadata, INDEXABLE_ROUTES } from "./routeSeo";

export interface BuildSeoOptions {
  siteUrl: string;
  indexingEnabled: boolean;
}

const DOCUMENT_HEADER_PATHS: readonly string[] = [
  "/",
  "/index.html",
  ...INDEXABLE_ROUTES.filter((r) => r.path !== "/").map((r) => r.path),
];

export function normalizeBuildSiteUrl(raw: string | undefined): string {
  const fallback = "https://suva.web.id";
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return fallback;
    return trimmed.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function parseIndexingFlag(raw: string | undefined): boolean {
  return String(raw ?? "").trim().toLowerCase() === "true";
}

// Keep Allow: / even when noindex is active so crawlers can fetch and read X-Robots-Tag / meta noindex.
export function buildRobotsTxt({ siteUrl, indexingEnabled }: BuildSeoOptions): string {
  const lines = ["User-agent: *", "Allow: /"];
  if (indexingEnabled) {
    lines.push("", `Sitemap: ${siteUrl}/sitemap.xml`);
  }
  return `${lines.join("\n")}\n`;
}

export function buildSitemapXml({ siteUrl, indexingEnabled }: BuildSeoOptions): string {
  if (!indexingEnabled) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" />\n';
  }

  const entries = INDEXABLE_ROUTES.map(({ path, changefreq, priority }) => {
    const loc = path === "/" ? `${siteUrl}/` : `${siteUrl}${path}`;
    return [
      "  <url>",
      `    <loc>${loc}</loc>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      "  </url>",
    ].join("\n");
  }).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    "</urlset>",
    "",
  ].join("\n");
}

// Scope X-Robots-Tag strictly to HTML document routes so lazy JS/CSS/image subrequests never duplicate it.
export function buildCloudflareHeaders(baseHeaders: string, indexingEnabled: boolean): string {
  const cleanedLines = baseHeaders
    .trimEnd()
    .split("\n")
    .filter((line) => !line.trim().toLowerCase().startsWith("x-robots-tag:"));

  const blocks = [
    cleanedLines.join("\n"),
    "/assets/*\n  Cache-Control: public, max-age=31536000, immutable",
  ];

  if (!indexingEnabled) {
    for (const path of DOCUMENT_HEADER_PATHS) {
      blocks.push(`${path}\n  X-Robots-Tag: noindex, nofollow, noarchive`);
    }
  }

  return `${blocks.join("\n\n")}\n`;
}

export function buildInitialHtmlSeoTags({
  siteUrl,
  indexingEnabled,
}: BuildSeoOptions): HtmlTagDescriptor[] {
  const meta = getRouteSeoMetadata({
    pathname: "/",
    lang: "id",
    siteUrl,
    indexingEnabled,
  });

  return [
    { tag: "meta", attrs: { name: "robots", content: meta.robotsContent }, injectTo: "head" },
    { tag: "meta", attrs: { name: "googlebot", content: meta.robotsContent }, injectTo: "head" },
    { tag: "link", attrs: { rel: "canonical", href: meta.canonicalUrl }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:type", content: meta.ogType }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:site_name", content: "SuvaGuard" }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:title", content: meta.ogTitle }, injectTo: "head" },
    {
      tag: "meta",
      attrs: { property: "og:description", content: meta.description },
      injectTo: "head",
    },
    { tag: "meta", attrs: { property: "og:url", content: meta.canonicalUrl }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:locale", content: meta.locale }, injectTo: "head" },
    {
      tag: "meta",
      attrs: { property: "og:locale:alternate", content: meta.alternateLocale },
      injectTo: "head",
    },
    { tag: "meta", attrs: { property: "og:image", content: meta.imageUrl }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:image:width", content: "1200" }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:image:height", content: "630" }, injectTo: "head" },
    { tag: "meta", attrs: { property: "og:image:alt", content: meta.imageAlt }, injectTo: "head" },
    {
      tag: "meta",
      attrs: { name: "twitter:card", content: "summary_large_image" },
      injectTo: "head",
    },
    { tag: "meta", attrs: { name: "twitter:title", content: meta.ogTitle }, injectTo: "head" },
    {
      tag: "meta",
      attrs: { name: "twitter:description", content: meta.description },
      injectTo: "head",
    },
    { tag: "meta", attrs: { name: "twitter:image", content: meta.imageUrl }, injectTo: "head" },
    {
      tag: "meta",
      attrs: { name: "twitter:image:alt", content: meta.imageAlt },
      injectTo: "head",
    },
    {
      tag: "script",
      attrs: { id: "shipguard-jsonld", type: "application/ld+json" },
      children: JSON.stringify(meta.jsonLd),
      injectTo: "head",
    },
  ];
}
