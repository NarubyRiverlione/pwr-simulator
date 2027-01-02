/**
 * The board on a screen under 1600 px wide, on a laptop and on an iPad held either way: the folding shutdown banks, the
 * 1/M plot with its buttons under the readouts, the pages of an iPad held upright and the larger buttons of touch.
 */
import { expect, test } from "@playwright/test"
import type { Locator, Page } from "@playwright/test"
import { box, CONTROLS, covered, covering, lift, open, overlaps } from "./board.ts"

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

const width = (page: Page) => page.viewportSize()?.width ?? 0
const upright = (page: Page) => width(page) < 1100

// Against the set width, as a touch screen widens its window to what runs off it
const across = (page: Page) => page.evaluate((set) => document.documentElement.scrollWidth - set, width(page))

// Nothing in a plate reaches past it
const sticksOut = (page: Page) =>
  page.locator("main .plate").evaluateAll((plates) =>
    plates.flatMap((plate) => {
      const own = plate.getBoundingClientRect()
      return [...plate.querySelectorAll("h2, button, .lcd, .lamp, .scale, .note, .turn-knob > *")]
        .filter((part) => {
          const box = part.getBoundingClientRect()
          return box.left < own.left - 1 || box.right > own.right + 1 || box.bottom > own.bottom + 1
        })
        .map((part) => `${plate.getAttribute("aria-label")}: ${part.textContent}`)
    }),
  )

const marker = (page: Page) => page.getByRole("button", { name: "Shutdown banks: all out" })
const meter = (page: Page, name: string) => page.getByRole("meter", { name: `${name} withdrawn` })
const reactorHeight = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight)

test("the shutdown banks fold to a narrow marker, opened and folded by touch, mouse and keys", async ({
  page,
  hasTouch,
}) => {
  await open(page, "reactor", "Critical")
  await expect(marker(page)).toHaveAttribute("aria-expanded", "false")
  await expect(meter(page, "SA1")).toHaveCount(0)
  const narrow = await box(page.locator(".shutdown-banks"))
  const control = await box(page.locator(".control-banks"))
  expect(narrow.width).toBeLessThan(control.width / 2)
  // Beside the control banks, so that they take no height
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(control.x)
  if (hasTouch) await marker(page).tap()
  else await marker(page).click()
  await expect(marker(page)).toHaveAttribute("aria-expanded", "true")
  await expect(meter(page, "SA1")).toBeVisible()
  expect((await box(page.locator(".shutdown-banks"))).width).toBeGreaterThan(narrow.width * 1.5)
  await marker(page).press("Enter")
  await expect(meter(page, "SA1")).toHaveCount(0)
  await marker(page).press(" ")
  await expect(meter(page, "SA1")).toBeVisible()
})

test("the shutdown banks open by themselves on a scram, and cannot be folded then", async ({ page }) => {
  await open(page, "reactor", "Critical")
  await expect(meter(page, "SA1")).toHaveCount(0)
  await page.getByRole("button", { name: "SCRAM", exact: true }).click()
  await expect(meter(page, "SA1")).toBeVisible()
  await expect(marker(page)).toHaveCount(0)
})

test("folding the shutdown banks lowers the reactor page where the two sets are stacked", async ({
  page,
}) => {
  await open(page, "reactor", "Critical")
  const [folded, plate] = [await reactorHeight(page), await box(page.locator(".core-plate"))]
  await marker(page).click()
  const open_ = await box(page.locator(".core-plate"))
  // Beside each other on a laptop, where folding frees width only
  if (width(page) === 1280) expect(open_.height).toBeCloseTo(plate.height, 0)
  else expect(open_.height - plate.height).toBeGreaterThan(250)
  expect(await reactorHeight(page)).toBeGreaterThanOrEqual(folded)
  expect(await across(page)).toBeLessThanOrEqual(0)
})

// The preset with the source range off has the note under the chart as well
for (const preset of ["Cold shutdown", "Critical"]) {
  test(`the 1/M plot of ${preset} has its buttons in pairs below the readouts`, async ({ page }) => {
    await open(page, "reactor", preset)
    await page.getByRole("button", { name: "Show plot" }).click()
    const part = (name: string) => box(page.getByRole("button", { name, exact: true }))
    const chart = page.getByRole("img", { name: "1/M chart" })
    const before = await box(chart)
    await page.getByRole("button", { name: "New plot" }).click()
    expect(await box(chart)).toEqual(before)
    const [take, remove, fresh, rods, boron] = await Promise.all(
      ["Take point", "Remove last", "New plot", "Against rod steps", "Against boron"].map(part),
    )
    if (!take || !remove || !fresh || !rods || !boron) throw new Error("Not all five buttons")
    expect(remove.y).toBeCloseTo(take.y, 0)
    expect(boron.y).toBeCloseTo(rods.y, 0)
    expect(fresh.y).toBeGreaterThanOrEqual(take.y + take.height)
    expect(rods.y).toBeGreaterThanOrEqual(fresh.y + fresh.height)
    const banks = await box(page.getByRole("table", { name: "Control bank positions" }))
    expect(take.y).toBeGreaterThanOrEqual(banks.y + banks.height)
    const plot = await box(page.getByRole("region", { name: "1/M plot" }))
    for (const button of [take, remove, fresh, rods, boron]) {
      expect(button.x + button.width).toBeLessThanOrEqual(before.x)
      expect(button.y + button.height).toBeLessThanOrEqual(plot.y + plot.height)
    }
    // The chart has the width that the buttons left, all but the readouts
    expect(before.width).toBeGreaterThan(plot.width - 160)
    if (width(page) === 1280) expect(before.width).toBeGreaterThan(440)
    if (width(page) === 1180) expect(before.width).toBeGreaterThan(350)
    const note = page.getByText("No point: the source range is off")
    await expect(note).toHaveCount(preset === "Critical" ? 1 : 0)
    if (preset === "Critical") {
      const place = await box(note)
      expect(place.y).toBeGreaterThanOrEqual(before.y + before.height)
      expect(place.y + place.height).toBeLessThanOrEqual(plot.y + plot.height + 1)
    } else expect(before.height).toBeCloseTo(plot.height, 0)
    const swap = await box(page.getByRole("button", { name: "Show core" }))
    expect(overlaps(swap, await box(page.getByText("Predicted critical", { exact: true })))).toBe(false)
  })
}

test("rod control stands beside the neutrons and the core display, the rest lower, on an iPad held upright", async ({
  page,
}) => {
  test.skip(!upright(page))
  await open(page, "reactor")
  const plate = (name: string) =>
    box(page.locator("main .plate").filter({ has: page.getByRole("heading", { name, exact: true }) }))
  const [neutrons, core, rods, protections, boron, coolant] = await Promise.all(
    ["Neutrons", "Core display", "Rod control", "Protections", "Boron", "Coolant"].map(plate),
  )
  if (!neutrons || !core || !rods || !protections || !boron || !coolant) throw new Error("Not six plates")
  expect(rods.x).toBeGreaterThanOrEqual(neutrons.x + neutrons.width)
  expect(rods.y).toBeCloseTo(neutrons.y, 0)
  expect(core.y).toBeLessThan(rods.y + rods.height)
  for (const lower of [protections, boron, coolant])
    expect(lower.y).toBeGreaterThanOrEqual(core.y + core.height)
  expect(await across(page)).toBeLessThanOrEqual(0)
  expect(await sticksOut(page)).toEqual([])
})

test("nothing sticks out of its plate on the steam generation page", async ({ page, hasTouch }) => {
  test.skip(!hasTouch)
  await open(page, "steam-generation", "Hot standby")
  expect(await sticksOut(page)).toEqual([])
  const cut = await page
    .locator("main .note")
    .evaluateAll((notes) => notes.filter((note) => note.scrollWidth > note.clientWidth).length)
  expect(cut).toBe(0)
  const help = await box(page.getByRole("button", { name: "Reference card: bypass limit" }))
  const title = await page.getByRole("heading", { name: "Room on the bypass" }).evaluate((heading) => {
    const text = document.createRange()
    text.selectNodeContents(heading)
    const { x, y, width, height } = text.getBoundingClientRect()
    return { x, y, width, height }
  })
  expect(overlaps(help, title)).toBe(false)
})

for (const address of PAGES) {
  test(`${address} does not run off the window sideways`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch)
    await open(page, address, "Hot standby")
    expect(await across(page)).toBeLessThanOrEqual(0)
    const readings = await Promise.all(
      ["Current reactivity", "Current reactor period"].map((name) =>
        box(page.getByRole("status", { name, exact: true })),
      ),
    )
    const symbols = await Promise.all(
      ["Reactivity", "Reactor period"].map((term) => box(page.locator(`.header-readings [title="${term}"]`))),
    )
    for (const part of await page.locator(".annunciator").locator("li, button").all()) {
      const place = await box(part)
      for (const reading of [...readings, ...symbols]) expect(overlaps(reading, place)).toBe(false)
    }
  })
}

test("buttons are 44 px on their smaller side on touch, but for those in a title line", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch)
  for (const address of PAGES) {
    await open(page, address, "Hot standby")
    const small = await page.locator("button").evaluateAll((buttons) =>
      buttons
        .filter((button) => !button.matches(".card-toggle, .swap"))
        .filter((button) => {
          const { width, height } = button.getBoundingClientRect()
          return width > 0 && Math.min(width, height) < 43.5
        })
        .map((button) => button.textContent),
    )
    expect(small).toEqual([])
    await page.goto("about:blank")
  }
})

test("the landing page and the plant guide do not run off the window sideways", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch)
  const across = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await page.goto("")
  expect(await across()).toBeLessThanOrEqual(0)
  await page.getByRole("button", { name: "Choose", exact: true }).click()
  expect(await across()).toBeLessThanOrEqual(0)
  await page.getByRole("button", { name: "Plant guide", exact: true }).click()
  expect(await across()).toBeLessThanOrEqual(0)
  await page.getByRole("button", { name: "Components", exact: true }).click()
  expect(await across()).toBeLessThanOrEqual(0)
})

test("one tap on Start starts, through its cover", async ({ page, hasTouch }) => {
  test.skip(!hasTouch)
  await page.goto("#reactor")
  await page.getByRole("button", { name: "Start", exact: true }).tap()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reactor")
})

for (const { name, address, answer } of CONTROLS) {
  test(`one tap on ${name} is enough, and its cover is closed after it`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch)
    await open(page, address, "100 % power")
    await covering(page, name).button.tap()
    await expect(page.locator(answer.where)).toContainText(answer.reads)
    await expect.poll(() => lift(page, name)).toBe("none")
  })
}

// These look as small as their title line, and take a touch 44 px high
test("a button in a title line is touched over 44 px", async ({ page, hasTouch }) => {
  test.skip(!hasTouch)
  await open(page, "reactor")
  const touched = (button: Locator) =>
    button.evaluate((target) => {
      const { x, y, width, height } = target.getBoundingClientRect()
      const [across, down] = [x + width / 2, y + height / 2]
      return [down - 21, down + 21].every((at) => document.elementFromPoint(across, at) === target)
    })
  for (const name of ["Show plot", "Reference card: startup rate"])
    expect(await touched(page.getByRole("button", { name }))).toBe(true)
})

test("a mouse sees the buttons at their own size", async ({ page, hasTouch }) => {
  test.skip(hasTouch)
  await open(page, "reactor")
  for (const name of ["SA", "Show plot"])
    expect((await box(page.getByRole("button", { name, exact: true }))).height).toBeLessThan(30)
})

const CARDS = [
  ["scram and block limits", ".protections button, .rod-control button"],
  ["startup rate", ".rod-control button"],
  ["boron dosing", ".rod-control button"],
  ["xenon after a scram", ".rod-control button, .boron-control button, .history-readings .lcd"],
  ["1/M plot", ".plot button, .rod-control button"],
  ["bypass limit", ".plate-column:nth-child(-n+2) button"],
] as const

for (const [card, free] of CARDS) {
  test(`the ${card} card keeps inside the width and leaves its controls free on an iPad`, async ({
    page,
    hasTouch,
  }) => {
    test.skip(!hasTouch)
    await open(page, card === "bypass limit" ? "steam-generation" : "reactor")
    if (card === "1/M plot") await page.getByRole("button", { name: "Show plot" }).click()
    await page.getByRole("button", { name: `Reference card: ${card}` }).click()
    const dialog = page.getByRole("dialog")
    const { x, width: wide } = await box(dialog)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x + wide).toBeLessThanOrEqual(width(page))
    expect(await across(page)).toBeLessThanOrEqual(0)
    expect(await covered(dialog, free)).toEqual([])
  })
}
