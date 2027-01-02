/**
 * The layout of the landing page (#168): it fits the window, nothing on it moves or changes size with a choice, and
 * "Start" answers one click and one key press through its cover.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box, overlaps } from "./board.ts"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })

const EXERCISES = [
  "First start-up",
  "At the xenon peak",
  "Critical at the peak",
  "Cold, a day and a half later",
]
const PRESETS = ["Cold shutdown", "Hot standby", "Critical", "1 % power", "10 % power"]
const HISTORIES = ["Surprise me", "Choose", "No xenon"]
// These take no history, so its buttons are hidden
const POWER_PRESETS = ["1 % power", "10 % power"]

async function landing(page: Page, session: boolean) {
  // A pressed button sinks a little: that is no move of the layout
  const flat = () =>
    page.addStyleTag({ content: "button { translate: none !important; transition: none !important }" })
  await page.goto("#reactor")
  await flat()
  if (!session) return
  await button(page, "Start").click()
  await button(page, "Back to main").click()
  await expect(button(page, "Back to session")).toBeVisible()
}

// The place and size of every control and plate, the hidden ones too
const places = (page: Page) =>
  page
    .locator("main.landing")
    .locator(".welcome, .plate, fieldset, button, select, label, .texts p, svg.plant, .covered")
    .evaluateAll((all) =>
      all.map((part) => {
        const { x, y, width, height } = part.getBoundingClientRect()
        const name = part.tagName === "BUTTON" ? part.textContent : part.tagName
        return [name, x, y, width, height].join(" ")
      }),
    )

async function fits(page: Page) {
  const over = await page.evaluate(() => [
    document.documentElement.scrollWidth - window.innerWidth,
    document.documentElement.scrollHeight - window.innerHeight,
  ])
  for (const past of over) expect(past).toBeLessThanOrEqual(0)
}

for (const session of [false, true]) {
  const behind = session ? "with a session behind it" : "without a session"

  test(`no exercise, preset or history moves or resizes anything, ${behind}`, async ({ page }) => {
    await landing(page, session)
    const before = await places(page)
    expect(before.length).toBeGreaterThan(30)
    const same = async (choice: string) => {
      expect(await places(page), choice).toEqual(before)
      await fits(page)
    }
    for (const exercise of EXERCISES) {
      await button(page, exercise).click()
      await same(exercise)
    }
    for (const preset of PRESETS) {
      await button(page, preset).click()
      await same(preset)
      if (POWER_PRESETS.includes(preset)) continue
      for (const history of HISTORIES) {
        await button(page, history).click()
        await same(`${preset}, ${history}`)
      }
    }
  })

  test(`the plates are as wide as the window and fit it, ${behind}`, async ({ page }) => {
    await landing(page, session)
    await fits(page)
    await button(page, "Choose").click()
    await fits(page)
    const main = await box(page.locator("main.landing"))
    for (const plate of [".welcome", ".drawing", ".choices"]) {
      const { x, width } = await box(page.locator(`main.landing ${plate}`))
      // All but the padding of the page
      expect(x - main.x).toBeLessThanOrEqual(12)
      expect(main.width - width).toBeLessThanOrEqual(24)
    }
  })
}

test("the choices are whole in their plate, Start on the right with Back to session above it", async ({
  page,
}) => {
  await landing(page, true)
  await button(page, "Choose").click()
  const plate = await box(page.locator(".landing .choices"))
  const parts = await page.locator(".landing .choices :is(button, select, fieldset, .covered)").all()
  for (const part of parts) {
    const inner = await box(part)
    expect(inner.x).toBeGreaterThanOrEqual(plate.x)
    expect(inner.y).toBeGreaterThanOrEqual(plate.y)
    expect(inner.x + inner.width).toBeLessThanOrEqual(plate.x + plate.width)
    expect(inner.y + inner.height).toBeLessThanOrEqual(plate.y + plate.height)
  }
  const start = await box(page.locator(".landing .covered"))
  const back = await box(button(page, "Back to session"))
  expect(back.y + back.height).toBeLessThanOrEqual(start.y)
  for (const fieldset of await page.locator(".landing .picks fieldset").all()) {
    const { x, width } = await box(fieldset)
    expect(x + width).toBeLessThanOrEqual(start.x)
  }
  // The exercises above the preset and the history, their text beside their buttons
  const preset = await box(page.getByRole("group", { name: "Preset" }))
  const exercises = await box(page.getByRole("group", { name: "Exercises" }))
  expect(exercises.y + exercises.height).toBeLessThanOrEqual(preset.y)
  const last = await box(button(page, "Cold, a day and a half later"))
  expect((await box(page.locator(".landing .texts"))).x).toBeGreaterThanOrEqual(last.x + last.width)
  // The lists beside the history buttons, and all presets on one row
  const none = await box(button(page, "No xenon"))
  expect((await box(page.locator(".landing .lists"))).x).toBeGreaterThanOrEqual(none.x + none.width)
  const tops = await Promise.all(PRESETS.map(async (name) => (await box(button(page, name))).y))
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(3)
})

test("the plant guide stands in the corner of the diagram, clear of it", async ({ page }) => {
  await page.goto("")
  const corner = page.locator(".landing .to-guide")
  const own = await box(corner)
  const drawing = await box(page.locator(".landing .drawing"))
  expect(own.x - drawing.x).toBeLessThan(12)
  expect(own.y - drawing.y).toBeLessThan(12)
  for (const part of await page.locator("svg.plant :is(.body, .flow, .key, text)").all())
    expect(overlaps(own, await box(part)), await part.evaluate((element) => element.outerHTML)).toBe(false)
  const size = (name: string) =>
    button(page, name).evaluate((element) => {
      const { fontSize, fontWeight } = getComputedStyle(element)
      return [Number.parseFloat(fontSize), fontWeight] as const
    })
  const [guide, weight] = await size("Plant guide")
  expect(guide).toBeGreaterThan(16)
  expect(weight).toBe("700")
})

const transform = (page: Page) =>
  page.locator(".landing .cover").evaluate((cover) => getComputedStyle(cover).transform)

test("the cover of Start lifts for the pointer, and one click starts", async ({ page }) => {
  await page.goto("#reactor")
  expect(await transform(page)).toBe("none")
  await button(page, "Start").hover()
  await expect.poll(() => transform(page)).not.toBe("none")
  await button(page, "Start").click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reactor")
})

for (const key of ["Enter", "Space"]) {
  test(`the cover of Start lifts for the focus, and one press of ${key} starts`, async ({ page }) => {
    await page.goto("#reactor")
    // By the tab key, from the control before it
    await button(page, "No xenon").focus()
    await page.keyboard.press("Tab")
    await expect(button(page, "Start")).toBeFocused()
    await expect.poll(() => transform(page)).not.toBe("none")
    await page.keyboard.press(key)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reactor")
  })
}

test("the cover does not animate with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("")
  const duration = await page
    .locator(".landing .cover")
    .evaluate((cover) => getComputedStyle(cover).transitionDuration)
  expect(duration).toBe("0s")
})
