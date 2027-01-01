import { useEffect } from "react";
import type { Language } from "@/i18n/types";
import { getSiteUrl, isSeoIndexingEnabled } from "@/lib/env";
import { getRouteSeoMetadata } from "@/seo/routeSeo";

const JSON_LD_ELEMENT_ID = "shipguard-jsonld";

function upsertMetaTag(
  attrName: "name" | "property",
  attrValue: string,
  content: string,
): void {
  const selector = `meta[${attrName}="${attrValue}"]`;
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function syncCanonicalLink(href: string | null): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.createElement("link");
  link.setAttribute("rel", "canonical");
  link.setAttribute("href", href);
  if (!existing) {
    document.head.appendChild(link);
  }
}

function syncJsonLd(payload: Record<string, unknown>): void {
  let script = document.getElementById(JSON_LD_ELEMENT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement("script");
    script.id = JSON_LD_ELEMENT_ID;
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function useRouteSeo(pathname: string, lang: Language): void {
  useEffect(() => {
    const siteUrl = getSiteUrl();
    const indexingEnabled = isSeoIndexingEnabled();
    const meta = getRouteSeoMetadata({ pathname, lang, siteUrl, indexingEnabled });

    document.title = meta.documentTitle;
    document.documentElement.lang = lang;

    upsertMetaTag("name", "description", meta.description);
    upsertMetaTag("name", "robots", meta.robotsContent);
    upsertMetaTag("name", "googlebot", meta.robotsContent);

    syncCanonicalLink(meta.includeCanonical ? meta.canonicalUrl : null);

    upsertMetaTag("property", "og:type", meta.ogType);
    upsertMetaTag("property", "og:site_name", "SuvaGuard");
    upsertMetaTag("property", "og:title", meta.ogTitle);
    upsertMetaTag("property", "og:description", meta.description);
    upsertMetaTag("property", "og:url", meta.canonicalUrl);
    upsertMetaTag("property", "og:locale", meta.locale);
    upsertMetaTag("property", "og:locale:alternate", meta.alternateLocale);
    upsertMetaTag("property", "og:image", meta.imageUrl);
    upsertMetaTag("property", "og:image:width", "1200");
    upsertMetaTag("property", "og:image:height", "630");
    upsertMetaTag("property", "og:image:alt", meta.imageAlt);

    upsertMetaTag("name", "twitter:card", "summary_large_image");
    upsertMetaTag("name", "twitter:title", meta.ogTitle);
    upsertMetaTag("name", "twitter:description", meta.description);
    upsertMetaTag("name", "twitter:image", meta.imageUrl);
    upsertMetaTag("name", "twitter:image:alt", meta.imageAlt);

    syncJsonLd(meta.jsonLd);
  }, [pathname, lang]);
}
