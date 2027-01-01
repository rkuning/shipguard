import type { Language } from "@/i18n/types";

export type AppRoutePath = "/" | "/batch" | "/history" | "/eda" | "/evaluation" | "/team";

export const INDEXABLE_ROUTES: readonly {
  path: AppRoutePath;
  changefreq: "weekly" | "monthly";
  priority: string;
}[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/batch", changefreq: "monthly", priority: "0.8" },
  { path: "/history", changefreq: "weekly", priority: "0.7" },
  { path: "/eda", changefreq: "monthly", priority: "0.9" },
  { path: "/evaluation", changefreq: "monthly", priority: "0.9" },
  { path: "/team", changefreq: "monthly", priority: "0.8" },
] as const;

export interface RouteSeoMetadata {
  route: AppRoutePath;
  documentTitle: string;
  ogTitle: string;
  description: string;
  ogType: "website" | "article";
  canonicalUrl: string;
  robotsContent: string;
  includeCanonical: boolean;
  locale: "id_ID" | "en_US";
  alternateLocale: "id_ID" | "en_US";
  imageUrl: string;
  imageAlt: string;
  jsonLd: Record<string, unknown>;
}

interface LocalizedRouteCopy {
  documentTitle: string;
  description: string;
  breadcrumbName: string;
  ogType: "website" | "article";
}

// Keep all titles within 45-58 chars and descriptions within 125-155 chars for SERP compliance.
const ROUTE_COPY: Record<AppRoutePath, Record<Language, LocalizedRouteCopy>> = {
  "/": {
    id: {
      documentTitle: "SuvaGuard: Prediksi Ketepatan Waktu Pengiriman Paket",
      description:
        "Prediksi risiko keterlambatan paket e-commerce secara langsung memakai Random Forest, Decision Tree, dan Naive Bayes dari 10.999 data historis.",
      breadcrumbName: "Prediksi",
      ogType: "website",
    },
    en: {
      documentTitle: "SuvaGuard: E-Commerce Delivery Timeliness Predictor",
      description:
        "Predict e-commerce parcel delay risk live using pure-Python Random Forest, Decision Tree, and Naive Bayes models trained on 10,999 shipments.",
      breadcrumbName: "Predict",
      ogType: "website",
    },
  },
  "/batch": {
    id: {
      documentTitle: "Skrining Massal Batch CSV 100 Pesanan | SuvaGuard",
      description:
        "Unggah file CSV hingga 100 pesanan dengan pembersihan UTF-8 BOM otomatis untuk menyaring risiko keterlambatan paket massal dan ekspor hasil.",
      breadcrumbName: "Batch CSV",
      ogType: "website",
    },
    en: {
      documentTitle: "Batch CSV Order Delay Screening Tool | SuvaGuard",
      description:
        "Upload up to 100 shipment rows in CSV format with automatic UTF-8 BOM cleanup to screen delivery delay risk in one batch and export results.",
      breadcrumbName: "Batch CSV",
      ogType: "website",
    },
  },
  "/history": {
    id: {
      documentTitle: "Riwayat Audit Prediksi Pengiriman D1 | SuvaGuard",
      description:
        "Telusuri riwayat audit skrining pengiriman tunggal dan batch CSV di Cloudflare D1 3NF dengan filter risiko, pilihan model, dan detail 10 fitur.",
      breadcrumbName: "Riwayat",
      ogType: "website",
    },
    en: {
      documentTitle: "Shipment Prediction Audit History D1 | SuvaGuard",
      description:
        "Review stored single and batch shipment classification logs in Cloudflare D1 3NF with risk filters, model filters, local time, and 10 features.",
      breadcrumbName: "History",
      ogType: "website",
    },
  },
  "/eda": {
    id: {
      documentTitle: "Eksplorasi 10.999 Data Pengiriman (EDA) | SuvaGuard",
      description:
        "Eksplorasi 10.999 transaksi pengiriman Kaggle: proporsi target terbalik 59,67% terlambat, lonjakan diskon di atas 10%, berat 2-4 kg, dan korelasi.",
      breadcrumbName: "Eksplorasi",
      ogType: "website",
    },
    en: {
      documentTitle: "Exploratory Analysis 10,999 Shipments | SuvaGuard",
      description:
        "Explore 10,999 Kaggle e-commerce shipping rows: 59.67% inverted delay rate, > 10% discount impact, 2-4 kg risk band, and Pearson correlations.",
      breadcrumbName: "Data EDA",
      ogType: "website",
    },
  },
  "/evaluation": {
    id: {
      documentTitle: "Evaluasi 4 Model Klasifikasi & Bayes | SuvaGuard",
      description:
        "Benchmark Random Forest, Decision Tree, KNN, dan Naive Bayes pada 2.200 data uji dengan ROC-AUC 0,7517, batas Bayes 68,83%, dan paritas 100%.",
      breadcrumbName: "Evaluasi",
      ogType: "article",
    },
    en: {
      documentTitle: "4-Model Classification & Bayes Benchmark | SuvaGuard",
      description:
        "Compare Random Forest, Decision Tree, KNN, and Naive Bayes on 2,200 test rows with 0.7517 ROC-AUC, 68.83% Bayes ceiling, and 100% parity.",
      breadcrumbName: "Models",
      ogType: "article",
    },
  },
  "/team": {
    id: {
      documentTitle: "Tim Kelompok 1 TI-26R1 & Profil Proyek | SuvaGuard",
      description:
        "Profil Kelompok 1 S1 Teknik Informatika TI-26R1 UDB Surakarta, 3 pilar arsitektur sistem, dan 6 tahap CRISP-DM proyek UAS Data Mining SuvaGuard.",
      breadcrumbName: "Tim",
      ogType: "website",
    },
    en: {
      documentTitle: "Group 1 TI-26R1 Team & Project Profile | SuvaGuard",
      description:
        "Meet Group 1 Informatics Engineering students at UDB Surakarta and explore the three engineering pillars and six CRISP-DM stages of SuvaGuard.",
      breadcrumbName: "Team",
      ogType: "website",
    },
  },
};

const ARTIFACT_RELEASE_DATE = "2027-01-01";

export function normalizeRoutePath(pathname: string): AppRoutePath {
  const cleaned = pathname.replace(/\/+$/, "") || "/";
  if (
    cleaned === "/" ||
    cleaned === "/batch" ||
    cleaned === "/history" ||
    cleaned === "/eda" ||
    cleaned === "/evaluation" ||
    cleaned === "/team"
  ) {
    return cleaned;
  }
  return "/";
}

function buildPageUrl(siteUrl: string, route: AppRoutePath): string {
  return route === "/" ? `${siteUrl}/` : `${siteUrl}${route}`;
}

function buildOrganizationNode(siteUrl: string, lang: Language): Record<string, unknown> {
  const university = {
    "@type": "CollegeOrUniversity",
    name: "Universitas Duta Bangsa Surakarta",
  };
  return {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name:
      lang === "en"
        ? "SuvaGuard Group 1 (TI-26R1)"
        : "Kelompok 1 TI-26R1 SuvaGuard",
    alternateName: "SuvaGuard",
    url: `${siteUrl}/team`,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/og-card.png`,
      width: 1200,
      height: 630,
    },
    parentOrganization: university,
    member: [
      { "@type": "Person", name: "Gatot Irianto", affiliation: university },
      { "@type": "Person", name: "Danang Ipul Basrin", affiliation: university },
      { "@type": "Person", name: "Agung Sugiono", affiliation: university },
    ],
  };
}

function buildWebSiteNode(siteUrl: string, lang: Language): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    url: `${siteUrl}/`,
    name: "SuvaGuard",
    alternateName:
      lang === "en"
        ? "SuvaGuard Delivery Timeliness Classification"
        : "SuvaGuard Klasifikasi Ketepatan Waktu Pengiriman",
    description:
      lang === "en"
        ? "E-Commerce Delivery Timeliness Classification System built by Group 1 TI-26R1, Universitas Duta Bangsa Surakarta."
        : "Sistem Klasifikasi Prediksi Ketepatan Waktu Pengiriman Paket E-Commerce oleh Kelompok 1 TI-26R1 Universitas Duta Bangsa Surakarta.",
    inLanguage: ["id-ID", "en-US"],
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}

function buildWebAppNode(siteUrl: string, lang: Language): Record<string, unknown> {
  return {
    "@type": "WebApplication",
    "@id": `${siteUrl}/#app`,
    name: "SuvaGuard",
    url: `${siteUrl}/`,
    description: ROUTE_COPY["/"][lang].description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web Browser",
    browserRequirements: "Requires JavaScript",
    inLanguage: lang === "en" ? "en-US" : "id-ID",
    isAccessibleForFree: true,
    screenshot: {
      "@type": "ImageObject",
      url: `${siteUrl}/og-card.png`,
      width: 1200,
      height: 630,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    creator: { "@id": `${siteUrl}/#organization` },
    featureList:
      lang === "en"
        ? [
            "Real-time single parcel delivery delay classification",
            "Parallel 3-model comparison (Random Forest, Decision Tree CART, Gaussian Naive Bayes)",
            "Batch CSV upload screening up to 100 rows with automatic UTF-8 BOM stripping",
            "Cloudflare D1 3NF prediction audit history",
            "Exploratory Data Analysis on 10,999 Kaggle shipping transactions",
          ]
        : [
            "Prediksi risiko keterlambatan pengiriman paket tunggal secara langsung",
            "Perbandingan paralel 3 model (Random Forest, Decision Tree CART, Gaussian Naive Bayes)",
            "Skrining massal unggah CSV hingga 100 baris dengan pembersihan UTF-8 BOM otomatis",
            "Riwayat audit prediksi relasional 3NF di Cloudflare D1",
            "Eksplorasi data 10.999 transaksi pengiriman Kaggle dan evaluasi 4 algoritma",
          ],
  };
}

function buildBreadcrumbNode(
  siteUrl: string,
  route: AppRoutePath,
  lang: Language,
): Record<string, unknown> {
  const homeUrl = `${siteUrl}/`;
  const homeLabel = lang === "en" ? "Home" : "Beranda";
  const items: Record<string, unknown>[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: homeLabel,
      item: homeUrl,
    },
  ];

  if (route !== "/") {
    items.push({
      "@type": "ListItem",
      position: 2,
      name: ROUTE_COPY[route][lang].breadcrumbName,
      item: buildPageUrl(siteUrl, route),
    });
  }

  return {
    "@type": "BreadcrumbList",
    "@id": `${buildPageUrl(siteUrl, route)}#breadcrumb`,
    itemListElement: items,
  };
}

function buildRouteJsonLd(
  siteUrl: string,
  route: AppRoutePath,
  lang: Language,
  copy: LocalizedRouteCopy,
): Record<string, unknown> {
  const pageUrl = buildPageUrl(siteUrl, route);
  const inLanguage = lang === "en" ? "en-US" : "id-ID";
  const imageObj = {
    "@type": "ImageObject",
    url: `${siteUrl}/og-card.png`,
    width: 1200,
    height: 630,
  };

  const pageType =
    route === "/team"
      ? "AboutPage"
      : route === "/history"
        ? "CollectionPage"
        : "WebPage";

  const webPageNode: Record<string, unknown> = {
    "@type": pageType,
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: copy.documentTitle,
    description: copy.description,
    inLanguage,
    isPartOf: { "@id": `${siteUrl}/#website` },
    breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
    primaryImageOfPage: imageObj,
  };

  if (route === "/team") {
    webPageNode.mainEntity = { "@id": `${siteUrl}/#organization` };
  }

  const graph: Record<string, unknown>[] = [
    buildOrganizationNode(siteUrl, lang),
    buildWebSiteNode(siteUrl, lang),
    webPageNode,
    buildBreadcrumbNode(siteUrl, route, lang),
  ];

  if (route === "/" || route === "/batch") {
    graph.push(buildWebAppNode(siteUrl, lang));
  }

  if (route === "/eda") {
    graph.push({
      "@type": "Dataset",
      "@id": `${siteUrl}/eda#dataset`,
      name: "E-Commerce Shipping Data (Customer Analytics)",
      description:
        lang === "en"
          ? "Public e-commerce shipping dataset containing 10,999 historical orders, 10 predictors, 0 missing values, and binary delivery timeliness target Reached.on.Time_Y.N (59.67% delayed, 40.33% on time)."
          : "Dataset publik pengiriman e-commerce berisi 10.999 transaksi historis, 10 prediktor, 0 nilai kosong, dan target biner Reached.on.Time_Y.N (59,67% terlambat, 40,33% tepat waktu).",
      url: `${siteUrl}/eda`,
      sameAs: "https://www.kaggle.com/datasets/prachi13/customer-analytics",
      isAccessibleForFree: true,
      keywords: [
        "e-commerce shipping",
        "delivery timeliness classification",
        "data mining",
        "CRISP-DM",
      ],
      creator: {
        "@type": "Person",
        name: "Prachi Gopalani",
      },
      measurementTechnique:
        lang === "en"
          ? "Exploratory Data Analysis, IQR Outlier Audit, and Pearson Correlation"
          : "Analisis Data Eksploratif, Audit Outlier IQR, dan Korelasi Pearson",
      variableMeasured: [
        "Warehouse_block",
        "Mode_of_Shipment",
        "Customer_care_calls",
        "Customer_rating",
        "Cost_of_the_Product",
        "Prior_purchases",
        "Product_importance",
        "Gender",
        "Discount_offered",
        "Weight_in_gms",
        "Reached.on.Time_Y.N",
      ],
    });
  }

  if (route === "/evaluation") {
    graph.push({
      "@type": "TechArticle",
      "@id": `${siteUrl}/evaluation#article`,
      headline: copy.documentTitle,
      description: copy.description,
      inLanguage,
      url: pageUrl,
      image: imageObj,
      datePublished: ARTIFACT_RELEASE_DATE,
      dateModified: ARTIFACT_RELEASE_DATE,
      author: { "@id": `${siteUrl}/#organization` },
      publisher: { "@id": `${siteUrl}/#organization` },
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      about: [
        "Random Forest Classification",
        "Decision Tree (CART)",
        "K-Nearest Neighbor (KNN)",
        "Gaussian Naive Bayes",
        "Bayes Error Rate Ceiling",
      ],
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function getRouteSeoMetadata(options: {
  pathname: string;
  lang: Language;
  siteUrl: string;
  indexingEnabled: boolean;
}): RouteSeoMetadata {
  const route = normalizeRoutePath(options.pathname);
  const copy = ROUTE_COPY[route][options.lang];
  const canonicalUrl = buildPageUrl(options.siteUrl, route);
  const imageUrl = `${options.siteUrl}/og-card.png`;

  return {
    route,
    documentTitle: copy.documentTitle,
    ogTitle: copy.documentTitle,
    description: copy.description,
    ogType: copy.ogType,
    canonicalUrl,
    robotsContent: options.indexingEnabled
      ? "index, follow, max-image-preview:large, max-snippet:-1"
      : "noindex, nofollow",
    includeCanonical: true,
    locale: options.lang === "en" ? "en_US" : "id_ID",
    alternateLocale: options.lang === "en" ? "id_ID" : "en_US",
    imageUrl,
    imageAlt:
      options.lang === "en"
        ? "SuvaGuard E-Commerce Delivery Timeliness Classification overview card"
        : "Kartu ringkasan sistem klasifikasi ketepatan waktu pengiriman SuvaGuard",
    jsonLd: buildRouteJsonLd(options.siteUrl, route, options.lang, copy),
  };
}
