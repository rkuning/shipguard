import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const FRONTEND_DIR = path.dirname(fileURLToPath(import.meta.url));
const API_PORT = 5001;
const WEB_PORT = 5174;
const API_URL = `http://127.0.0.1:${API_PORT}`;
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${WEB_PORT}`;
const EXTERNAL_SERVERS = process.env.PLAYWRIGHT_EXTERNAL_SERVERS === "1";

const BACKEND_DIR = path.resolve(FRONTEND_DIR, "../backend");
const VENV_PYTHON = path.join(BACKEND_DIR, ".venv", "bin", "python");
const PYTHON_BIN = fs.existsSync(VENV_PYTHON) ? VENV_PYTHON : "python3";
const E2E_SQLITE_PATH = path.join(os.tmpdir(), `shipguard-e2e-${process.pid}.db`);

// Reuse system Chrome locally when Playwright's bundled browser is not downloaded.
const SYSTEM_CHROME_PATH = "/usr/bin/google-chrome";
const useSystemChrome =
  !process.env.CI &&
  !process.env.PLAYWRIGHT_BUNDLED_CHROMIUM &&
  fs.existsSync(SYSTEM_CHROME_PATH);

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: {
    timeout: 8_000,
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    launchOptions: useSystemChrome ? { executablePath: SYSTEM_CHROME_PATH } : undefined,
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: EXTERNAL_SERVERS
    ? undefined
    : [
        {
          command: `"${PYTHON_BIN}" -m flask --app shipguard.app:create_app run --host 127.0.0.1 --port ${API_PORT} --no-reload`,
          cwd: BACKEND_DIR,
          url: `${API_URL}/health`,
          reuseExistingServer: false,
          timeout: 30_000,
          env: {
            ...process.env,
            PYTHONPATH: path.join(BACKEND_DIR, "src"),
            FLASK_SKIP_DOTENV: "1",
            APP_ENV: "test",
            CORS_ORIGINS: BASE_URL,
            REDIS_KEY_PREFIX: "shipguard_e2e",
            RATE_LIMIT_PER_MINUTE: "600",
            SQLITE_DB_PATH: E2E_SQLITE_PATH,
            UPSTASH_REDIS_REST_URL: "",
            UPSTASH_REDIS_REST_TOKEN: "",
          },
        },
        {
          command: `npx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort --mode e2e`,
          cwd: FRONTEND_DIR,
          url: BASE_URL,
          reuseExistingServer: false,
          timeout: 30_000,
          env: {
            ...process.env,
            VITE_API_BASE_URL: API_URL,
          },
        },
      ],
});
