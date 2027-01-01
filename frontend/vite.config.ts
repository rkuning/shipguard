import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
import {
  buildCloudflareHeaders,
  buildInitialHtmlSeoTags,
  buildRobotsTxt,
  buildSitemapXml,
  normalizeBuildSiteUrl,
  parseIndexingFlag,
} from "./src/seo/buildArtifacts";

function shipguardSeoPlugin(options: { siteUrl: string; indexingEnabled: boolean }): Plugin {
  const rootDir = fileURLToPath(new URL(".", import.meta.url));
  let outDir = resolve(rootDir, "dist");
  let isBuild = false;

  return {
    name: "shipguard-seo",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      isBuild = config.command === "build";
    },
    transformIndexHtml() {
      return buildInitialHtmlSeoTags(options);
    },
    closeBundle() {
      if (!isBuild) return;
      const publicHeadersPath = resolve(rootDir, "public/_headers");
      const baseHeaders = readFileSync(publicHeadersPath, "utf-8");

      writeFileSync(resolve(outDir, "robots.txt"), buildRobotsTxt(options), "utf-8");
      writeFileSync(resolve(outDir, "sitemap.xml"), buildSitemapXml(options), "utf-8");
      writeFileSync(
        resolve(outDir, "_headers"),
        buildCloudflareHeaders(baseHeaders, options.indexingEnabled),
        "utf-8",
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  // Explicit VITE_ prefix prevents accidental loading of server-side secrets into config.
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const seoOptions = {
    siteUrl: normalizeBuildSiteUrl(env.VITE_SITE_URL),
    indexingEnabled: parseIndexingFlag(env.VITE_SEO_INDEXING),
  };

  return {
    plugins: [react(), tailwindcss(), shipguardSeoPlugin(seoOptions)],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    build: {
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("recharts") || id.includes("d3-") || id.includes("victory-vendor")) {
              return "charts-vendor";
            }
            if (id.includes("@radix-ui")) return "radix-vendor";
            if (id.includes("@tanstack")) return "table-vendor";
            if (id.includes("zod")) return "zod-vendor";
            if (id.includes("react-dom") || id.includes("react-router") || id.includes("/react/")) {
              return "react-vendor";
            }
            return undefined;
          },
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
      exclude: ["node_modules/**", "dist/**", "e2e/**"],
      css: false,
    },
  };
});
