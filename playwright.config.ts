/**
 * Layout tests of the board in a real browser, at the two screen sizes it must fit. jsdom has no layout, so that what
 * a panel covers or where it wraps is checked here only.
 */
import { defineConfig, devices } from "@playwright/test"

const URL = "http://localhost:4180/pwr-simulator/"

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: URL },
  projects: [
    { name: "1920", use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } } },
    { name: "1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } } },
  ],
  // Vite itself and not through pnpm, so that stopping it leaves nothing behind
  webServer: {
    command: "node_modules/.bin/vite --port 4180 --strictPort",
    url: URL,
    reuseExistingServer: false,
  },
})
