import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface RuntimeGuard {
  assertClean: () => void;
}

function attachRuntimeGuards(page: Page): RuntimeGuard {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const httpErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      httpErrors.push(`${response.status()} ${response.url()}`);
    }
  });

  return {
    assertClean() {
      expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join(" | ")}`).toEqual([]);
      expect(httpErrors, `HTTP >= 400 errors: ${httpErrors.join(" | ")}`).toEqual([]);
    },
  };
}

async function assertNoHorizontalOverflow(page: Page, routeLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow on ${routeLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

async function assertSemanticHeadingOutline(page: Page, routeLabel: string) {
  await expect(page.locator("main h1")).toBeVisible();
  const levels = await page.evaluate(() =>
    Array.from(document.querySelectorAll("main h1, main h2, main h3, main h4, main h5, main h6"))
      .filter((el) => !el.closest("dialog:not([open])"))
      .map((el) => Number(el.tagName.slice(1))),
  );
  const h1Count = levels.filter((lvl) => lvl === 1).length;
  expect(h1Count, `Expected exactly one H1 on ${routeLabel}, got ${h1Count}`).toBe(1);
  for (let i = 1; i < levels.length; i += 1) {
    const prev = levels[i - 1]!;
    const curr = levels[i]!;
    expect(
      curr - prev,
      `Skipped heading level on ${routeLabel}: H${prev} -> H${curr} (${levels.join(",")})`,
    ).toBeLessThanOrEqual(1);
  }
}

test.describe("ShipGuard Desktop E2E (1440x900)", () => {
  test("predict single parcel, compare 3 edge models, enforce validation and visual polish", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/");
    await expect(page).toHaveTitle("SuvaGuard: Prediksi Ketepatan Waktu Pengiriman Paket");
    const banner = page.getByRole("banner");
    await expect(banner).toContainText("SuvaGuard");
    await expect(banner).not.toContainText("suva.web.id");
    await expect(page.getByText("API Aktif")).toBeVisible();

    // Default VITE_SEO_INDEXING=false enforces noindex, valid self-referencing canonical, SERP-bounded meta, and Schema.org JSON-LD.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/");
    const descContent = await page.locator('meta[name="description"]').getAttribute("content");
    expect((descContent ?? "").length).toBeGreaterThanOrEqual(120);
    expect((descContent ?? "").length).toBeLessThanOrEqual(155);
    await assertSemanticHeadingOutline(page, "/");
    const homeJsonLdRaw = await page.locator("#shipguard-jsonld").textContent();
    expect(homeJsonLdRaw).not.toBeNull();
    const homeJsonLd = JSON.parse(homeJsonLdRaw!) as {
      "@context": string;
      "@graph": { "@type": string }[];
    };
    expect(homeJsonLd["@context"]).toBe("https://schema.org");
    expect(homeJsonLd["@graph"].some((node) => node["@type"] === "WebApplication")).toBe(true);

    // Locked UI polish rule #1: active header nav uses bold text/icon with no bottom border.
    const activeNav = page.locator('nav[aria-label="Navigasi utama"] a[aria-current="page"]');
    await expect(activeNav).toBeVisible();
    const navStyles = await activeNav.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        borderBottomWidth: style.borderBottomWidth,
        fontWeight: Number(style.fontWeight),
      };
    });
    expect(navStyles.borderBottomWidth).toBe("0px");
    expect(navStyles.fontWeight).toBeGreaterThanOrEqual(700);

    await page.getByRole("button", { name: "Promo Diskon Tinggi (35%)" }).click();
    await page.getByRole("button", { name: "Hitung Risiko Pengiriman" }).click();

    await expect(page.getByRole("heading", { name: "Berisiko Terlambat" })).toBeVisible();
    await expect(page.getByTestId("drivers-box")).toBeVisible();

    // Locked UI polish rule #2: info/recommendation panels keep plain uniform 1px borders.
    const recBorderLeft = await page
      .getByTestId("recommendation-box")
      .evaluate((el) => window.getComputedStyle(el).borderLeftWidth);
    expect(recBorderLeft).toBe("1px");

    await page.getByRole("button", { name: "Detail Teknis (Data Mining & Audit)" }).click();
    await expect(page.getByText("Reached.on.Time_Y.N memakai label terbalik")).toBeVisible();

    await page.getByRole("button", { name: "Bandingkan 3 Model" }).click();
    const comparePanel = page.getByTestId("compare-models-panel");
    await expect(comparePanel).toBeVisible();
    await expect(page.getByTestId("recommendation-box")).toBeHidden();
    await expect(comparePanel).toContainText("Random Forest");
    await expect(comparePanel).toContainText("Decision Tree (CART)");
    await expect(comparePanel).toContainText("Gaussian Naive Bayes");

    // Out-of-Distribution inputs (>7,846 g weight, >10 prior purchases) must surface explicit OOD notice
    // and clear the previous 3-model comparison panel.
    await page.locator("#field-discount").fill("1");
    await page.locator("#field-weight").fill("8000");
    await page.locator("#field-prior").fill("77");
    await page.getByRole("button", { name: "Hitung Risiko Pengiriman" }).click();
    const oodBox = page.getByTestId("ood-warning-box");
    await expect(oodBox).toBeVisible();
    await expect(comparePanel).toBeHidden();
    await expect(oodBox).toContainText("Out-of-Distribution");
    await expect(oodBox).toContainText("1.001-7.846 g");

    // Client-side Zod validation must block invalid input without calling the backend.
    let predictCallsDuringInvalid = 0;
    const onRequest = (req: { url: () => string; method: () => string }) => {
      if (req.method() === "POST" && req.url().includes("/v1/predict")) {
        predictCallsDuringInvalid += 1;
      }
    };
    page.on("request", onRequest);
    await page.locator("#field-discount").fill("150");
    await page.getByRole("button", { name: "Hitung Risiko Pengiriman" }).click();
    await expect(page.locator("#field-discount")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#field-discount-error")).toBeVisible();
    await expect(
      page.getByText("Periksa kembali nilai kolom yang ditandai sebelum menghitung prediksi."),
    ).toBeVisible();
    expect(predictCallsDuringInvalid).toBe(0);
    page.off("request", onRequest);

    guard.assertClean();
  });

  test("run batch CSV screening and verify persisted audit records in History", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/batch");
    await expect(page).toHaveTitle("Skrining Massal Batch CSV 100 Pesanan | SuvaGuard");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/batch");
    await assertSemanticHeadingOutline(page, "/batch");

    // Regression guard: header action buttons stay side-by-side on desktop, not stacked.
    const templateBtnBox = await page
      .getByRole("button", { name: "Unduh Template CSV" })
      .boundingBox();
    const sampleBtnBox = await page
      .getByRole("button", { name: "Muat 5 Baris Contoh" })
      .boundingBox();
    expect(templateBtnBox).not.toBeNull();
    expect(sampleBtnBox).not.toBeNull();
    expect(Math.abs(templateBtnBox!.y - sampleBtnBox!.y)).toBeLessThanOrEqual(4);

    await page.getByRole("button", { name: "Muat 5 Baris Contoh" }).click();
    await expect(page.getByText("5 baris siap kirim")).toBeVisible();

    await page.getByRole("button", { name: "Jalankan Skrining Batch" }).click();
    await expect(page.getByRole("button", { name: "Ekspor Hasil CSV" })).toBeEnabled();
    await expect(page.locator("tbody tr")).toHaveCount(5);

    const csvTipBtn = page.getByRole("button", {
      name: "Penjelasan istilah: Aturan CSV, UTF-8 BOM & Batas 100 Baris",
    });
    await csvTipBtn.click();
    await expect(page.getByText("Batas maksimal 100 baris per permintaan")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Batas maksimal 100 baris per permintaan")).toBeHidden();

    await page.goto("/history");
    await expect(page).toHaveTitle("Riwayat Audit Prediksi Pengiriman D1 | SuvaGuard");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/history");
    await assertSemanticHeadingOutline(page, "/history");
    const firstRow = page.locator("tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Detail button column is removed and timestamps render as readable local dates.
    await expect(page.getByRole("button", { name: "Lihat 10 Fitur" })).toHaveCount(0);
    const firstTimeText = await firstRow.locator("time").innerText();
    expect(firstTimeText).not.toMatch(/^\d{4}-\d{2}-\d{2}/);

    // Clicking a row opens the native modal dialog with all 10 features and Esc closes it.
    await firstRow.click();
    const detailDialog = page.locator("dialog[open]");
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog.getByTestId("history-detail-modal-body")).toBeVisible();
    await expect(detailDialog.locator("dt", { hasText: "Discount_offered" })).toBeVisible();
    await expect(detailDialog.locator("dt", { hasText: "Weight_in_gms" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(detailDialog).toBeHidden();

    // Segmented risk filter updates URL and surfaces Reset action.
    const highRiskBtn = page
      .getByTestId("history-filter-toolbar")
      .getByRole("button", { name: "Risiko Tinggi", exact: true });
    await highRiskBtn.click();
    await expect(page).toHaveURL(/risk_level=Tinggi/);
    await expect(highRiskBtn).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Atur Ulang" }).click();
    await expect(page).not.toHaveURL(/risk_level=Tinggi/);

    guard.assertClean();
  });

  test("inspect EDA charts, breakdown tabs, academic tables, and 9x9 correlation heatmap", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/eda");
    await expect(page).toHaveTitle("Eksplorasi 10.999 Data Pengiriman (EDA) | SuvaGuard");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/eda");
    const edaJsonLd = JSON.parse((await page.locator("#shipguard-jsonld").textContent()) ?? "{}") as {
      "@graph"?: { "@type": string }[];
    };
    expect(edaJsonLd["@graph"]?.some((node) => node["@type"] === "Dataset")).toBe(true);
    await expect(page.getByText("10.999", { exact: true })).toBeVisible();
    await expect(page.getByText("4 Temuan Utama dari Dataset")).toBeVisible();
    await assertSemanticHeadingOutline(page, "/eda");

    const firstChart = page.locator(".recharts-surface").first();
    await expect(firstChart).toBeVisible();
    const chartBox = await firstChart.boundingBox();
    expect(chartBox?.width ?? 0).toBeGreaterThan(100);
    expect(chartBox?.height ?? 0).toBeGreaterThan(100);

    const warehouseTab = page.getByRole("tab", { name: "Blok Gudang" });
    await warehouseTab.click();
    await expect(warehouseTab).toHaveAttribute("aria-selected", "true");

    await page
      .getByRole("button", {
        name: "Statistik Deskriptif, Skala Pengukuran 12 Kolom & Korelasi Pearson (Detail Akademik)",
      })
      .click();
    await expect(page.getByTestId("heatmap-readout")).toBeVisible();

    await page
      .getByRole("button", { name: /^Discount_offered x Reached\.on\.Time_Y\.N/ })
      .click();
    await expect(page.getByTestId("heatmap-readout")).toContainText("Discount_offered");
    await expect(page.getByTestId("heatmap-readout")).toContainText("0.3971");

    guard.assertClean();
  });

  test("verify 4-model evaluation, non-clipping/non-sorting tooltips, CM, OOF slider, and parity", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/evaluation");
    await expect(page).toHaveTitle("Evaluasi 4 Model Klasifikasi & Bayes | SuvaGuard");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/evaluation");
    await expect(page.getByText("Evaluasi Colab Saja")).toBeVisible();
    await assertSemanticHeadingOutline(page, "/evaluation");

    const bayesBorderLeft = await page
      .getByTestId("bayes-panel")
      .evaluate((el) => window.getComputedStyle(el).borderLeftWidth);
    expect(bayesBorderLeft).toBe("1px");

    // Clicking a tooltip trigger inside a sortable table header must not trigger sorting or clip.
    const firstRowBefore = await page.locator("tbody tr").first().innerText();
    const precisionTip = page
      .locator("thead")
      .getByRole("button", { name: "Penjelasan istilah: Precision (Kelas 1: Terlambat)" });
    await precisionTip.click();

    const precisionHeading = page.getByText("Precision (Kelas 1: Terlambat)");
    await expect(precisionHeading).toBeVisible();
    const popoverContent = page.locator("[data-radix-popper-content-wrapper]").first();
    const popBox = await popoverContent.boundingBox();
    expect(popBox).not.toBeNull();
    expect(popBox!.x).toBeGreaterThanOrEqual(0);
    expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(1440);
    expect(await page.locator("tbody tr").first().innerText()).toBe(firstRowBefore);

    await page.keyboard.press("Escape");
    await expect(precisionHeading).toBeHidden();

    const f1Tip = page
      .locator("thead")
      .getByRole("button", { name: "Penjelasan istilah: F1-Score (Kelas 1: Terlambat)" });
    await f1Tip.click();
    await expect(page.getByText("Jika tinggi:")).toBeVisible();
    await expect(page.getByText("Jika rendah:")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "K-Nearest Neighbor (KNN)" }).click();
    await expect(page.getByText("True Positive (TP)")).toBeVisible();

    const slider = page.locator("#oof-threshold-slider");
    await slider.fill("0");
    await expect(page.getByText("0.35", { exact: true }).first()).toBeVisible();

    await page
      .getByRole("button", {
        name: "Lihat Aturan IF-THEN Decision Tree (CART) & Bukti Paritas 100% Scikit-Learn",
      })
      .click();
    const parityPanel = page.getByTestId("parity-panel");
    await expect(parityPanel).toBeVisible();
    await expect(parityPanel).toContainText("2.200");
    await expect(parityPanel).toContainText("0");

    guard.assertClean();
  });

  test("switch bilingual ID/EN and Light/Dark themes cleanly", async ({ page }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/eda");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");

    await page.getByRole("button", { name: "Ubah bahasa ke English" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("Exploratory Analysis 10,999 Shipments | SuvaGuard");
    await expect(page.getByText(/Orders with Discount_offered > 10%/)).toBeVisible();

    await page.goto("/evaluation");
    await expect(page).toHaveTitle("4-Model Classification & Bayes Benchmark | SuvaGuard");
    const enPrecisionTip = page
      .locator("thead")
      .getByRole("button", { name: "Term explanation: Precision (Class 1: Delayed)" });
    await enPrecisionTip.click();
    await expect(page.getByText("When high:")).toBeVisible();
    await expect(page.getByText("When low:")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();

    await page.goto("/team");
    await expect(page).toHaveTitle("Group 1 TI-26R1 Team & Project Profile | SuvaGuard");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://suva.web.id/team");
    await assertSemanticHeadingOutline(page, "/team");
    const teamJsonLd = JSON.parse((await page.locator("#shipguard-jsonld").textContent()) ?? "{}") as {
      "@graph"?: { "@type": string; inLanguage?: string }[];
    };
    expect(teamJsonLd["@graph"]?.some((node) => node["@type"] === "AboutPage")).toBe(true);
    expect(teamJsonLd["@graph"]?.some((node) => node.inLanguage === "en-US")).toBe(true);
    await expect(page.getByRole("heading", { name: "Group 1 Members" })).toBeVisible();
    const roster = page.getByTestId("members-roster");
    await expect(roster).toContainText("Gatot Irianto");
    await expect(roster).toContainText("260103128");
    await expect(roster).toContainText("Danang Ipul Basrin");
    await expect(roster).toContainText("260103125");
    await expect(roster).toContainText("Agung Sugiono");
    await expect(roster).toContainText("260103120");

    const dossierBorderLeft = await page
      .getByTestId("academic-dossier")
      .evaluate((el) => window.getComputedStyle(el).borderLeftWidth);
    expect(dossierBorderLeft).toBe("1px");

    await page.getByRole("link", { name: "Open Delivery Predictor" }).click();
    await expect(page).toHaveURL(/\/$/);

    guard.assertClean();
  });
});

test.describe("ShipGuard Responsive Breakpoints", () => {
  const routes = ["/", "/batch", "/history", "/eda", "/evaluation", "/team"] as const;

  test("tablet 768x1024 renders all 6 routes with zero horizontal overflow in ID and EN", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);
    await page.setViewportSize({ width: 768, height: 1024 });

    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      await assertNoHorizontalOverflow(page, `tablet:${route}`);
    }

    // Regression guard: 6-route header controls stay completely inside 768px in ID and EN.
    const themeToggleId = await page
      .getByRole("button", { name: /Aktifkan mode gelap|Switch to dark mode/ })
      .boundingBox();
    expect(themeToggleId).not.toBeNull();
    expect(themeToggleId!.x + themeToggleId!.width).toBeLessThanOrEqual(768);

    await page.getByRole("button", { name: "Ubah bahasa ke English" }).click();
    await assertNoHorizontalOverflow(page, "tablet:en");
    const themeToggleEn = await page
      .getByRole("button", { name: "Switch to dark mode" })
      .boundingBox();
    expect(themeToggleEn).not.toBeNull();
    expect(themeToggleEn!.x + themeToggleEn!.width).toBeLessThanOrEqual(768);

    guard.assertClean();
  });

  test("mobile 390x844 has zero overflow, >=44px tap targets, 6-item bottom nav, and bounded tooltips", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      await assertNoHorizontalOverflow(page, `mobile:${route}`);

      const mobileNav = page.locator('nav[aria-label="Navigasi bawah"]');
      await expect(mobileNav).toBeVisible();
      const navLinks = mobileNav.locator("a");
      await expect(navLinks).toHaveCount(6);
      for (let i = 0; i < 6; i += 1) {
        const box = await navLinks.nth(i).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }

      if (route === "/") {
        const submitBox = await page
          .getByRole("button", { name: "Hitung Risiko Pengiriman" })
          .boundingBox();
        expect(submitBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      }

      if (route === "/evaluation") {
        const mobileTip = page
          .getByRole("button", { name: "Penjelasan istilah: Batas Teoretis Bayes (68,83%)" })
          .first();
        await mobileTip.click();

        const popover = page.locator("[data-radix-popper-content-wrapper]").first();
        await expect(popover).toBeVisible();
        const popBox = await popover.boundingBox();
        expect(popBox).not.toBeNull();
        expect(popBox!.x).toBeGreaterThanOrEqual(0);
        expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(390);
        await assertNoHorizontalOverflow(page, "mobile:/evaluation+tooltip");
        await page.keyboard.press("Escape");
      }
    }

    guard.assertClean();
  });
});
