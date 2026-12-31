import { execFileSync } from "node:child_process"
import { configDefaults, defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import packageJson from "./package.json" with { type: "json" }

const UI_TESTS: string[] = ["src/App.test.tsx", "src/board/**/*.test.tsx"]

// The scenarios that come too close to their time limit beside the others, so they run after them
const GOLDEN_ALONE: string[] = ["sim/golden/pull-vacuum.test.ts", "sim/golden/long/xenon.test.ts"]

// The short commit, with a + when a tracked file has uncommitted changes. A copy without git still builds
function commit(): string {
  try {
    const describe = ["describe", "--always", "--abbrev=7", "--exclude=*", "--dirty=+"]
    return execFileSync("git", describe, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
  } catch {
    return "no commit"
  }
}

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app at the root of its own domain, pwr-sim.naruby.link
  base: "/",
  // Shown in the header, to tell builds apart (ADR 0017)
  define: { __BUILD__: JSON.stringify(`${packageJson.version} (${commit()})`) },
  plugins: [react()],
  // Never reachable from the network
  server: { host: "localhost" },
  preview: { host: "localhost" },
  test: {
    // Long engine tests exceed vitest's 5s default under coverage instrumentation
    testTimeout: 30_000,
    // Count every source file, not only the ones a test happens to import. Measured on the unit and ui tests only, as
    // coverage doubles the time of a scenario: operators and bands serve nothing but scenarios, so they are left out
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "sim/**/*.ts", "scripts/**/*.ts"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.d.ts",
        "src/main.tsx",
        "scripts/{roadmap,check-version}.ts",
        "sim/{run,serve,view,operators}.ts",
        "sim/golden/bands.ts",
      ],
      // Target 90 % (issue #17)
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
    // Test layers: unit is everything outside the scenario directories and the board
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}", "sim/**/*.test.ts", "scripts/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...UI_TESTS, "sim/golden/**", "sim/edge/**"],
        },
      },
      // Board components (jsdom): a snapshot goes in, commands come out, no physics
      { extends: true, test: { name: "ui", environment: "jsdom", globals: true, include: UI_TESTS } },
      // Scripted runs through commands and snapshots, compared with recorded runs
      {
        extends: true,
        test: {
          name: "golden",
          include: ["sim/golden/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...GOLDEN_ALONE],
        },
      },
      { extends: true, test: { name: "golden-alone", include: GOLDEN_ALONE, sequence: { groupOrder: 1 } } },
      { extends: true, test: { name: "edge", include: ["sim/edge/**/*.test.ts"] } },
    ],
  },
})
