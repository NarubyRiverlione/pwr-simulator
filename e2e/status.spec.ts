/**
 * The status LCD holds its height, whatever stands on it: two columns of three rows on a big screen, one column of
 * four rows on a laptop. The most messages that can stand at once are four: a refusal, the joined block of all rods,
 * the control banks block and the bypass block.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box, open } from "./board.ts"

const PAGES = [
  "primary-overview",
  "secondary-overview",
  "reactor",
  "primary",
  "steam-generation",
  "secondary",
  "turbine",
  "generator",
]

const FOUR = [
  "Turning gear start refused: lube oil pressure too low",
  "WITHDRAWAL BLOCKED: SCRAM NOT RESET, COOLANT BELOW 288 °C",
  "CONTROL BANKS BLOCKED: SHUTDOWN BANKS NOT OUT",
  "BYPASS SHUT OFF: CONDENSER NOT COOLED",
]

const messages = (page: Page) => page.getByLabel("Status").locator("span")

const header = async (page: Page) => (await box(page.locator("header"))).height

// The most messages, through the board only: a scram in cold shutdown and a start that is refused
async function four(page: Page) {
  await open(page, "turbine")
  await page.getByRole("button", { name: "SCRAM", exact: true }).click()
  const gear = page.getByRole("region", { name: "Turning gear" })
  await gear.getByRole("button", { name: "ON", exact: true }).click()
  await expect(messages(page)).toHaveText(FOUR)
}

// The lines a message takes
const lines = (page: Page) =>
  messages(page).evaluateAll((all) =>
    all.map((message) => {
      const range = document.createRange()
      range.selectNodeContents(message)
      return range.getClientRects().length
    }),
  )

// Whether the message is in view, all of it, without scrolling
const inView = (page: Page, index: number) =>
  messages(page)
    .nth(index)
    .evaluate((message) => {
      const lcd = message.parentElement as HTMLElement
      const outer = lcd.getBoundingClientRect()
      const inner = message.getBoundingClientRect()
      return inner.top >= outer.top && inner.bottom <= outer.bottom && inner.right <= outer.right
    })

for (const address of PAGES) {
  test(`the header of ${address} is as high with no message as with four`, async ({ page }) => {
    await open(page, address, "10 % power")
    await expect(messages(page)).toHaveCount(0)
    const empty = await header(page)

    // A fresh load, as a change of the address alone keeps the session
    await page.goto("about:blank")
    await four(page)
    await page.goto(`#${address}`)
    await expect(messages(page)).toHaveCount(4)
    expect(await header(page)).toBeCloseTo(empty, 1)
    expect(await lines(page)).toEqual([1, 1, 1, 1])
    for (const index of FOUR.keys()) expect(await inView(page, index)).toBe(true)
    const scram = await box(page.getByRole("button", { name: "SCRAM", exact: true }))
    const overview = await box(page.getByRole("button", { name: "Secondary", exact: true }))
    expect(scram.y).toBeLessThan(overview.y + overview.height)
  })
}

test("the messages stand in two columns on a big screen and in one on a laptop", async ({ page }) => {
  await four(page)
  const [first, second, third, fourth] = await Promise.all((await messages(page).all()).map(box))
  if (!first || !second || !third || !fourth) throw new Error("Not four messages")
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1)
  expect(third.y).toBeGreaterThanOrEqual(second.y + second.height - 1)
  if ((page.viewportSize()?.width ?? 0) < 1850) {
    expect(fourth.x).toBeCloseTo(first.x, 0)
    expect(fourth.y).toBeGreaterThanOrEqual(third.y + third.height - 1)
    return
  }
  // The fourth at the top of the second column, which no message of the first runs into
  expect(fourth.y).toBeCloseTo(first.y, 0)
  for (const left of [first, second, third]) expect(left.x + left.width).toBeLessThanOrEqual(fourth.x)
})

// Texts that the board cannot bring about on demand are written over the ones it shows
test("with all three causes and a long refusal the height holds and the refusal is readable", async ({
  page,
}) => {
  await four(page)
  const before = await header(page)
  const worst = [
    "Start-up feed pump start refused: steam generator level high",
    "WITHDRAWAL BLOCKED: SCRAM NOT RESET, COOLANT BELOW 288 °C, PERIOD SHORT",
  ]
  await messages(page).evaluateAll((all, texts) => {
    for (const [i, text] of texts.entries()) (all[i] as HTMLElement).textContent = text
  }, worst)
  expect(await header(page)).toBeCloseTo(before, 1)
  expect((await lines(page))[0]).toBe(1)
  expect(await inView(page, 0)).toBe(true)
})
