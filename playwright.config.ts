/**
 * Layout tests of the board in a real browser, at the two screen sizes it must fit and on an iPad, held either way.
 * jsdom has no layout, so that what a panel covers or where it wraps is checked here only.
 */
import { defineConfig, devices } from "@playwright/test"

const URL = "http://localhost:4180/pwr-simulator/"

// A touch screen, so that pointer: coarse applies
const tablet = (width: number, height: number) => ({
  ...devices["Desktop Chrome"],
  viewport: { width, height },
  hasTouch: true,
  isMobile: true,
})

// What says something on an iPad; the rest is for the screens with a mouse
const TABLET_TESTS = "small-screen.spec.ts"

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: URL },
  projects: [
    {
      name: "1920",
      testIgnore: TABLET_TESTS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } },
    },
    { name: "1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } } },
    { name: "ipad-landscape", testMatch: TABLET_TESTS, use: tablet(1180, 745) },
    // The same iPad upright, less the browser bar (A)
    { name: "ipad-portrait", testMatch: TABLET_TESTS, use: tablet(820, 1105) },
  ],
  // Vite itself and not through pnpm, so that stopping it leaves nothing behind
  webServer: {
    command: "node_modules/.bin/vite --port 4180 --strictPort",
    url: URL,
    reuseExistingServer: false,
  },
})
