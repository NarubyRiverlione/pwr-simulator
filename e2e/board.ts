/**
 * What the layout tests share: opening a page with a preset, and where things are on it.
 */
import type { Locator, Page } from "@playwright/test"

export type Box = { x: number; y: number; width: number; height: number }

export async function open(page: Page, address: string, preset?: string) {
  await page.goto(`#${address}`)
  // A cold plant with a drawn history unless asked otherwise, which is not what is preselected
  await page.getByRole("button", { name: "Surprise me", exact: true }).click()
  await page.getByRole("button", { name: preset ?? "Cold shutdown", exact: true }).click()
  await page.getByRole("button", { name: "Start", exact: true }).click()
}

export async function box(locator: Locator): Promise<Box> {
  const found = await locator.boundingBox()
  if (found === null) throw new Error(`Not on the page: ${locator}`)
  return found
}

// A pixel of rounding is no overlap
export const overlaps = (a: Box, b: Box) =>
  a.x + a.width > b.x + 1 && b.x + b.width > a.x + 1 && a.y + a.height > b.y + 1 && b.y + b.height > a.y + 1

// The buttons, readings and lamps the card lies over, by their names
export function covered(card: Locator, within: string): Promise<string[]> {
  return card.evaluate((dialog, selector) => {
    const over = dialog.getBoundingClientRect()
    return [...document.querySelectorAll(selector)]
      .filter((part) => !dialog.contains(part))
      .filter((part) => {
        const box = part.getBoundingClientRect()
        return (
          box.width > 0 &&
          box.right > over.left + 1 &&
          over.right > box.left + 1 &&
          box.bottom > over.top + 1 &&
          over.bottom > box.top + 1
        )
      })
      .map((part) => part.getAttribute("aria-label") ?? part.textContent ?? part.tagName)
  }, within)
}

// The covered controls: the page and the part of the board each is on, and where the plant at 100 % answers it
export const CONTROLS = [
  {
    name: "SCRAM",
    address: "turbine",
    part: "header",
    answer: { where: ".status-lcd", reads: "SCRAM NOT RESET" },
  },
  {
    name: "TRIP",
    address: "turbine",
    part: '[aria-label="Turbine trip"]',
    answer: { where: '[aria-label="Turbine trip lamp"]', reads: "Tripped" },
  },
  {
    name: "OPEN",
    address: "generator",
    part: '[aria-label="Generator breaker"]',
    answer: { where: ".status-lcd", reads: "Breaker open refused: unload first" },
  },
] as const

type Covered = (typeof CONTROLS)[number]["name"]

export function covering(page: Page, name: Covered) {
  const part = page.locator(CONTROLS.find((control) => control.name === name)?.part ?? "")
  const button = part.getByRole("button", { name, exact: true })
  return { part, button, cover: button.locator("xpath=..").locator(".cover") }
}

// "none" while the cover is closed
export const lift = (page: Page, name: Covered) =>
  covering(page, name).cover.evaluate((cover) => getComputedStyle(cover).transform)
