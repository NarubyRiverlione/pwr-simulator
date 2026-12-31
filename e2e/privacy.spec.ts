/**
 * The privacy notice (#205): its link stands in the header of the landing page and adds no height to it, and the notice
 * itself is whole in the window, also with an overview paused behind it. Nothing goes to Umami from this host.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box } from "./board.ts"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })

test("the link is on the line of the title, at the end of the header", async ({ page }) => {
  await page.goto("")
  const header = await box(page.locator(".landing .welcome"))
  const title = await box(page.getByRole("heading", { level: 1 }))
  const link = await box(button(page, "Privacy"))
  expect(link.y).toBeGreaterThanOrEqual(title.y)
  expect(link.y + link.height).toBeLessThanOrEqual(title.y + title.height)
  expect(header.x + header.width - (link.x + link.width)).toBeLessThanOrEqual(20)
})

for (const session of [false, true]) {
  test(`the notice fits the window, ${session ? "with a session behind it" : "without a session"}`, async ({
    page,
  }) => {
    await page.goto("#primary")
    if (session) {
      await button(page, "Start").click()
      await button(page, "Back to main").click()
    }
    await button(page, "Privacy").click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy")
    const over = await page.evaluate(() => [
      document.documentElement.scrollWidth - window.innerWidth,
      document.documentElement.scrollHeight - window.innerHeight,
    ])
    for (const past of over) expect(past).toBeLessThanOrEqual(0)
  })
}

test("nothing is requested from Umami", async ({ page }) => {
  const asked: string[] = []
  page.on("request", (request) => asked.push(new URL(request.url()).hostname))
  await page.goto("")
  await expect(button(page, "Start")).toBeVisible()
  expect(asked.filter((host) => host !== "localhost")).toEqual([])
})
