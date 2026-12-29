/**
 * The layout of the plant guide: a text to read, with "Back" and the list of chapters in view from top to end.
 */
import { expect, test } from "@playwright/test"
import { box, overlaps } from "./board.ts"

test.beforeEach(async ({ page }) => {
  await page.goto("")
  await page.getByRole("button", { name: "Plant guide", exact: true }).click()
})

test("the plant guide has a column of comfortable width beside its chapters", async ({ page }) => {
  const list = await box(page.getByRole("navigation", { name: "Chapters" }))
  const text = await box(page.getByRole("article"))
  expect(overlaps(list, text)).toBe(false)
  expect(list.x + list.width).toBeLessThanOrEqual(text.x)
  // Room for about 70 characters
  expect(text.width).toBeGreaterThan(450)
  expect(text.width).toBeLessThanOrEqual(680)
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 })
  const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(across).toBeLessThanOrEqual(0)
})

test("a chapter opens from the list, which stays in view up to the end", async ({ page }) => {
  await page.getByRole("button", { name: "4. What surprises a new operator", exact: true }).click()
  await expect(page.getByRole("heading", { name: "4. What surprises a new operator" })).toBeInViewport()
  await page.keyboard.press("End")
  await expect(page.getByRole("article").locator("p").last()).toBeInViewport({ ratio: 1 })
  for (const button of await page.getByRole("navigation").getByRole("button").all())
    await expect(button).toBeInViewport({ ratio: 1 })
  await page.getByRole("button", { name: "Back", exact: true }).click()
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeInViewport({ ratio: 1 })
})
