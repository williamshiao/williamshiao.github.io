import { defineConfig, devices } from "@playwright/test";

/** The specs that make up the cross-browser matrix (P6.1): routes, header
 * links, keyboard, axe, structure and reflow. The rest are Chrome-only
 * (physics timing, performance budgets, metadata). */
const MATRIX = ["smoke.spec.ts", "a11y.spec.ts", "structure.spec.ts"];

/** Firefox and WebKit need Playwright's own browsers (`npx playwright install
 * firefox webkit`); CI installs them and sets CROSS_BROWSER. */
const crossBrowser = process.env.CROSS_BROWSER
  ? [
      { name: "firefox", use: { ...devices["Desktop Firefox"] }, testMatch: MATRIX },
      { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: MATRIX },
      { name: "mobile-safari", use: { ...devices["iPhone 13"] }, testMatch: MATRIX },
    ]
  : [];

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: "http://localhost:4321",
  },
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: MATRIX },
    ...crossBrowser,
  ],
  webServer: {
    command: "npm run preview -- --port 4321",
    url: "http://localhost:4321",
    reuseExistingServer: !process.env.CI,
  },
});
