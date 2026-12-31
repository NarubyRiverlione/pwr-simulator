/**
 * The layout of the plant guide: it fills the window beside its chapters in columns, and the list of chapters stays in
 * view from top to end.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box, overlaps } from "./board.ts"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const chapters = (page: Page) => page.getByRole("navigation", { name: "Chapters" })

test.beforeEach(async ({ page }) => {
  await page.goto("")
  await button(page, "Plant guide").click()
})

async function listInView(page: Page) {
  for (const item of await chapters(page).getByRole("button").all())
    await expect(item).toBeInViewport({ ratio: 1 })
  const list = chapters(page)
  expect(await list.evaluate((nav) => nav.scrollHeight - nav.clientHeight)).toBeLessThanOrEqual(0)
}

test("the guide fills the window beside its chapters", async ({ page }) => {
  const list = await box(chapters(page))
  const text = await box(page.getByRole("article"))
  expect(overlaps(list, text)).toBe(false)
  expect(list.x + list.width).toBeLessThanOrEqual(text.x)
  // All but the padding of the page
  const main = await box(page.locator("main.guide"))
  expect(main.x + main.width - (text.x + text.width)).toBeLessThanOrEqual(12)
  const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(across).toBeLessThanOrEqual(0)
})

test("the chapters and the components stand in two columns, or three in a wide window", async ({ page }) => {
  const columns = (page.viewportSize()?.width ?? 0) >= 1600 ? 3 : 2
  const places = (selector: string) =>
    page
      .locator(selector)
      .evaluateAll((all) => [...new Set(all.map((part) => Math.round(part.getBoundingClientRect().x)))])
  // The paragraphs of the chapter on how a PWR works, and the components of the largest group
  expect(await places(".guide .flowing:first-of-type p")).toHaveLength(columns)
  expect(await places(".guide .components:last-of-type .component")).toHaveLength(columns)
})

test("the diagram lies on the paper, as wide as the text", async ({ page }) => {
  const figure = await box(page.getByRole("figure"))
  const heading = await box(page.getByRole("heading", { name: "3. The components" }))
  expect(figure.width).toBeCloseTo(heading.width, 0)
  await expect(page.locator(".guide figure.plate")).toHaveCount(0)
})

test("the list of chapters fits the window, folded and unfolded, up to the end", async ({ page }) => {
  await listInView(page)
  await button(page, "Components").click()
  await expect(button(page, "Feedwater valve")).toBeVisible()
  await listInView(page)
  await page.keyboard.press("End")
  await expect(page.getByRole("article").locator("p").last()).toBeInViewport({ ratio: 1 })
  await listInView(page)
  await button(page, "Back").click()
  await expect(button(page, "Start")).toBeInViewport({ ratio: 1 })
})

test("the chapter in view is bold with a bar beside it", async ({ page }) => {
  const style = (name: string) =>
    button(page, name).evaluate((line) => {
      const { fontWeight, borderLeftColor } = getComputedStyle(line)
      return `${fontWeight} ${borderLeftColor === "rgba(0, 0, 0, 0)" ? "no bar" : "bar"}`
    })
  const names = [
    "1. How a PWR works",
    "2. The reactor",
    "3. The components",
    "4. What surprises a new operator",
  ]
  for (const name of [...names.slice(1), names[0] as string]) {
    await button(page, name).click()
    await expect(page.getByRole("heading", { name, exact: true })).toBeInViewport()
    for (const other of names)
      await expect.poll(() => style(other), other).toBe(other === name ? "700 bar" : "400 no bar")
  }
})

test("Back stands beside To the diagram, which shows the diagram from a component", async ({ page }) => {
  const back = await box(button(page, "Back"))
  const to = await box(button(page, "To the diagram"))
  expect(to.y).toBeCloseTo(back.y, 0)
  expect(to.x).toBeGreaterThanOrEqual(back.x + back.width)
  await button(page, "Components").click()
  await chapters(page).getByRole("button", { name: "Start-up feed pump", exact: true }).click()
  const heading = page.getByRole("heading", { name: "Start-up feed pump", level: 4 })
  await expect(heading).toBeInViewport({ ratio: 1 })
  await button(page, "To the diagram").click()
  await expect(page.getByRole("group", { name: "Plant diagram" })).toBeInViewport()
})
