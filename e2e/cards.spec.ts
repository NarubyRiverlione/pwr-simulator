/**
 * Every reference card leaves free what is worked while it is read, and is whole in the window.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box, covered, open } from "./board.ts"

const WORKED = "button, .lcd, .lamp"

const CARDS = [
  { card: "scram and block limits", page: "reactor", free: `.protections button, .rod-control button` },
  { card: "bypass limit", page: "steam-generation", free: `.plate-column:nth-child(-n+2) :is(${WORKED})` },
  { card: "startup rate", page: "reactor", free: `.rod-control button` },
  { card: "boron dosing", page: "reactor", free: `.rod-control button` },
  {
    card: "xenon after a scram",
    page: "reactor",
    // Also the boron that the operator dilutes by it
    free: `.rod-control button, .boron-control button, .boron-readings .lcd, .history-readings .lcd`,
  },
  { card: "1/M plot", page: "reactor", free: `.plot button, .rod-control button`, shown: "Show plot" },
]

// Known faults: at 1280 × 720 these run past the bottom of the window, by 10 to 22 px
const TOO_HIGH = ["bypass limit on steam-generation", "boron dosing on reactor"]

// Shown first: a button that brings up the view the card belongs to
async function openCard(page: Page, address: string, card: string, shown?: string) {
  await open(page, address)
  if (shown !== undefined) await page.getByRole("button", { name: shown }).click()
  await page.getByRole("button", { name: `Reference card: ${card}` }).click()
  return page.getByRole("dialog")
}

for (const { card, page: address, free, shown } of CARDS) {
  test(`the ${card} card on ${address} leaves its controls free`, async ({ page }) => {
    const dialog = await openCard(page, address, card, shown)
    expect(await page.locator(free).count()).toBeGreaterThan(0)
    expect(await covered(dialog, free)).toEqual([])
  })

  test(`the ${card} card on ${address} is whole in the window`, async ({ page }, { project }) => {
    test.fail(project.name === "1280" && TOO_HIGH.includes(`${card} on ${address}`), "known: too high")
    const { x, y, width, height } = await box(await openCard(page, address, card, shown))
    const window = page.viewportSize() as { width: number; height: number }
    expect(x).toBeGreaterThanOrEqual(0)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(x + width).toBeLessThanOrEqual(window.width)
    expect(y + height).toBeLessThanOrEqual(window.height)
  })
}

// In manual the relief valve plate grows, and the card moves down under it
test("the bypass limit card leaves the relief valve knob free in manual", async ({ page }) => {
  await open(page, "steam-generation", "Hot standby")
  await page
    .getByRole("button", { name: /manual/i })
    .last()
    .click()
  await page.getByRole("button", { name: "Reference card: bypass limit" }).click()
  const free = ".plate-column button, .plate-column [role=slider]"
  expect(await covered(page.getByRole("dialog"), free)).toEqual([])
})
