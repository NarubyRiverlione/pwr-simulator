/**
 * The header and the pages hold their places: nothing runs off the window or wraps.
 */
import { expect, type Locator, type Page, test } from "@playwright/test"
import { box, open, overlaps } from "./board.ts"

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

for (const address of PAGES) {
  test(`the header of ${address}`, async ({ page }) => {
    await open(page, address)
    const [primary, secondary, title, version, scram] = await Promise.all(
      [
        page.getByRole("button", { name: "Primary", exact: true }),
        page.getByRole("button", { name: "Secondary", exact: true }),
        page.getByRole("heading", { level: 1 }),
        page.getByTitle("Version and commit of this build"),
        page.getByRole("button", { name: "SCRAM", exact: true }),
      ].map(box),
    )
    // The overview buttons one above the other, the version under the title, SCRAM on the first row
    expect(secondary.y).toBeGreaterThanOrEqual(primary.y + primary.height - 1)
    expect(version.y).toBeGreaterThanOrEqual(title.y + title.height - 1)
    expect(scram.y).toBeLessThan(secondary.y + secondary.height)
    expect(scram.x + scram.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
    const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(across).toBeLessThanOrEqual(0)
  })
}

for (const address of PAGES) {
  test(`reactivity and period under the playback speed of ${address}`, async ({ page }) => {
    await open(page, address, "Hot standby")
    const readings = ["Current reactivity", "Current reactor period"].map((name) =>
      page.getByRole("status", { name, exact: true }),
    )
    for (const reading of readings) await expect(reading).toBeInViewport({ ratio: 1 })
    const speed = page.getByRole("group", { name: "Playback speed" })
    const scram = page.getByRole("button", { name: "SCRAM", exact: true })
    const places = () => Promise.all([speed, scram, ...readings, page.locator("header")].map(box))
    const [fieldset, , rho, period] = await places()
    if (!fieldset || !rho || !period) throw new Error("Not in the header")
    expect(rho.y).toBeGreaterThanOrEqual(fieldset.y + fieldset.height)
    expect(period.y).toBeCloseTo(rho.y, 0)
    expect(period.x).toBeGreaterThanOrEqual(rho.x + rho.width)
    // In the annunciator row, clear of its tiles and buttons, and not under it, so that the tooltip is reached
    const annunciator = page.locator(".annunciator").locator("li, button")
    for (const part of await annunciator.all()) {
      const place = await box(part)
      for (const reading of [rho, period]) expect(overlaps(reading, place)).toBe(false)
    }
    for (const reading of readings) await reading.hover({ trial: true })
    // The longest values, which the board cannot bring about on demand, move nothing and stay whole
    for (const texts of [
      ["-15000.0 pcm", "-3600 s"],
      ["0.0 pcm", "∞"],
    ]) {
      const before = await places()
      for (const [i, reading] of readings.entries()) {
        await reading.evaluate((output, text) => {
          output.textContent = text
        }, texts[i] ?? "")
        const over = await reading.evaluate((output) => [
          output.scrollWidth - output.clientWidth,
          output.scrollHeight - output.clientHeight,
        ])
        for (const past of over) expect(past).toBeLessThanOrEqual(0)
      }
      expect(await places()).toEqual(before)
    }
  })
}

for (const address of ["primary-overview", "secondary-overview"]) {
  test(`${address} fits the window`, async ({ page }) => {
    await open(page, address, "Hot standby")
    const over = await page.evaluate(() => [
      document.documentElement.scrollWidth - window.innerWidth,
      document.documentElement.scrollHeight - window.innerHeight,
    ])
    for (const past of over) expect(past).toBeLessThanOrEqual(0)
  })
}

for (const [address, columns] of [
  ["steam-generation", 4],
  ["secondary", 3],
] as const) {
  test(`the ${columns} columns of ${address} stand side by side`, async ({ page }) => {
    await open(page, address)
    const all = page.locator("main .plate-column")
    await expect(all).toHaveCount(columns)
    const boxes = await Promise.all((await all.all()).map(box))
    for (const [i, next] of boxes.slice(1).entries()) {
      expect(next.y).toBeCloseTo(boxes[i]?.y ?? 0, 0)
      expect(next.x).toBeGreaterThanOrEqual((boxes[i]?.x ?? 0) + (boxes[i]?.width ?? 0) - 1)
    }
  })
}

test("steam generation, with its isolation valves, does not scroll", async ({ page }) => {
  await open(page, "steam-generation")
  const down = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  expect(down).toBeLessThanOrEqual(0)
})

test("the steam relief valve plate is at the top of the fourth column, with its knob in manual", async ({
  page,
}) => {
  await open(page, "steam-generation", "Hot standby")
  const column = page.locator("main .plate-column").nth(3)
  const plate = column.locator(".plate").first()
  await expect(plate.getByRole("heading")).toHaveText("Steam relief valve")
  await plate.getByRole("button", { name: /manual/i }).click()
  await expect(plate.getByRole("slider")).toBeInViewport()
})

// The turbine page in two rows: the support systems above, the run-up below (ADR 0021)
const SUPPORT = ["Lube oil pump", "Jacking oil pump", "Turning gear", "Gland steam", "Condenser"]
const RUN_UP = ["Turbine trip", "Turbine speed", "Turbine valve"]

// Nothing in a plate reaches past it: no button or reading that runs over the next plate
const sticksOut = (page: Page) =>
  page.locator("main .plate").evaluateAll((plates) =>
    plates.flatMap((plate) => {
      const own = plate.getBoundingClientRect()
      return [...plate.querySelectorAll("h2, button, .lcd, .lamp, .scale")]
        .filter((part) => {
          const box = part.getBoundingClientRect()
          return box.left < own.left - 1 || box.right > own.right + 1 || box.bottom > own.bottom + 1
        })
        .map((part) => `${plate.getAttribute("aria-label")}: ${part.textContent}`)
    }),
  )

for (const preset of [undefined, "Hot standby"]) {
  test(`the two rows of the turbine page, ${preset ?? "cold"}, without scrolling or wrapping`, async ({
    page,
  }) => {
    await open(page, "turbine", preset)
    const rows = await Promise.all(
      [SUPPORT, RUN_UP].map((names) =>
        Promise.all(names.map((name) => box(page.getByRole("region", { name, exact: true })))),
      ),
    )
    for (const row of rows) {
      for (const [i, next] of row.slice(1).entries()) {
        expect(next.y).toBeCloseTo(row[i]?.y ?? 0, 0)
        expect(next.x).toBeGreaterThanOrEqual((row[i]?.x ?? 0) + (row[i]?.width ?? 0) - 1)
      }
    }
    const [support, runUp] = rows
    expect(runUp?.[0]?.y).toBeGreaterThanOrEqual((support?.[0]?.y ?? 0) + (support?.[0]?.height ?? 0))
    const over = await page.evaluate(() => [
      document.documentElement.scrollWidth - window.innerWidth,
      document.documentElement.scrollHeight - window.innerHeight,
    ])
    for (const past of over) expect(past).toBeLessThanOrEqual(0)
    expect(await sticksOut(page)).toEqual([])
    // The lamp and the buttons of each switch, and of each choice, on one line
    for (const row of await page.locator("main .controls").all()) {
      const tops = await Promise.all(
        (await row.locator("> *").all()).map(async (part) => {
          const { y, height } = await box(part)
          return y + height / 2
        }),
      )
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(3)
    }
  })
}

test("the lamp and the three buttons of the lube oil pump stand on one line in its plate", async ({
  page,
}) => {
  await open(page, "turbine", "Hot standby")
  const plate = page.getByRole("region", { name: "Lube oil pump", exact: true })
  const parts = await Promise.all(
    [
      plate.getByLabel("Lube oil pump lamp"),
      ...["OFF", "STANDBY", "ON"].map((name) => plate.getByRole("button", { name, exact: true })),
    ].map(box),
  )
  const middles = parts.map(({ y, height }) => y + height / 2)
  expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(3)
  for (const [i, next] of parts.slice(1).entries())
    expect(next.x).toBeGreaterThanOrEqual((parts[i]?.x ?? 0) + (parts[i]?.width ?? 0) - 1)
  const own = await box(plate)
  const last = parts.at(-1)
  expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual(own.x + own.width)
  expect(parts[0]?.x).toBeGreaterThanOrEqual(own.x)
})

for (const preset of [undefined, "10 % power"]) {
  test(`the plates of the generator page, ${preset ?? "cold"}, in their places without scrolling`, async ({
    page,
  }) => {
    await open(page, "generator", preset)
    const [scope, trim, breaker, load, main, reference] = await Promise.all(
      [
        page.getByRole("region", { name: "Synchroscope", exact: true }),
        page.getByRole("region", { name: "Speed trim", exact: true }),
        page.getByRole("region", { name: "Generator breaker", exact: true }),
        page.getByRole("region", { name: "Turbine load", exact: true }),
        page.locator("main .generator-page"),
        page.getByRole("region", { name: "Reference temperature", exact: true }),
      ].map(box),
    )
    // Synchroscope, speed trim and breaker side by side in thirds
    for (const next of [trim, breaker]) expect(next.y).toBeCloseTo(scope.y, 0)
    expect(trim.x).toBeGreaterThanOrEqual(scope.x + scope.width)
    expect(breaker.x).toBeGreaterThanOrEqual(trim.x + trim.width)
    // The breaker above the turbine load, both in the right third
    expect(load.y).toBeGreaterThanOrEqual(breaker.y + breaker.height)
    expect(load.x).toBeCloseTo(breaker.x, -1)
    expect(breaker.x).toBeGreaterThan(main.x + main.width / 2)
    // The reference temperature in the other two thirds of the lower row
    expect(reference.y).toBeCloseTo(load.y, 0)
    expect(reference.x).toBeCloseTo(scope.x, 0)
    expect(reference.x + reference.width).toBeLessThanOrEqual(load.x)
    const over = await page.evaluate(() => [
      document.documentElement.scrollWidth - window.innerWidth,
      document.documentElement.scrollHeight - window.innerHeight,
    ])
    for (const past of over) expect(past).toBeLessThanOrEqual(0)
    expect(await sticksOut(page)).toEqual([])
  })
}

test("the longest message of the synchronising stays on its LCD and moves nothing", async ({ page }) => {
  await open(page, "generator", "10 % power")
  const lcd = page.getByLabel("Synchronising", { exact: true })
  const places = () =>
    Promise.all(
      [
        lcd,
        page.getByRole("region", { name: "Speed trim", exact: true }),
        page.getByRole("region", { name: "Turbine load", exact: true }),
      ].map(box),
    )
  const before = await places()
  // The board cannot bring it about on demand
  await lcd.evaluate((output) => {
    output.textContent = "Breaker close cancelled: turbine not at 3001 to 3003 rpm"
  })
  expect(await places()).toEqual(before)
  expect(await lcd.evaluate((output) => output.scrollHeight - output.clientHeight)).toBeLessThanOrEqual(0)
})

test("each pressure stands under its own switch", async ({ page }) => {
  await open(page, "turbine", "Hot standby")
  for (const [name, button] of [
    ["Lube oil", "ON"],
    ["Jacking oil", "ON"],
    ["Gland steam", "SHUT"],
  ] as const) {
    const plate = page.getByRole("region", { name: name === "Gland steam" ? name : `${name} pump` })
    const on = await box(plate.getByRole("button", { name: button, exact: true }))
    const pressure = await box(plate.getByLabel(`${name} pressure`, { exact: true }))
    expect(pressure.y).toBeGreaterThanOrEqual(on.y + on.height)
  }
})

for (const [role, name] of [
  ["group", "Turbine speed"],
  ["group", "Turbine valve"],
  ["group", "Bypass valve"],
  ["group", "Electrical output"],
  ["group", "Turbine load"],
  ["group", "Difference to reference temperature"],
  ["group", "Steam flow"],
  ["group", "Steam pressure"],
  ["group", "Reactor power"],
  ["group", "Feedwater flow"],
  ["status", "Turbine trip lamp"],
] as const) {
  test(`the ${name.toLowerCase()} on the secondary overview lies over no name, value or pipe`, async ({
    page,
  }) => {
    await open(page, "secondary-overview", "Hot standby")
    const reading = page.getByRole(role, { name, exact: true })
    const hits = await reading.evaluate((value) => {
      const own = value.getBoundingClientRect()
      const over = (x: number, y: number) => x > own.left && x < own.right && y > own.top && y < own.bottom
      const svg = value.closest("svg") as SVGSVGElement
      const texts = [...svg.querySelectorAll("text, .value rect, rect.body, circle, path.body")]
        .filter((part) => !value.contains(part))
        .filter((part) => {
          const box = part.getBoundingClientRect()
          return box.right > own.left && own.right > box.left && box.bottom > own.top && own.bottom > box.top
        })
        .map((part) => part.textContent || part.tagName)
      // A pipe is a line, so its own box says little: walk along it
      const pipes = [...svg.querySelectorAll<SVGPathElement>("path.pipe, path.flow, path.pylon")].filter(
        (pipe) => {
          const to = pipe.getScreenCTM() as DOMMatrix
          const length = pipe.getTotalLength()
          for (let at = 0; at <= length; at += 2) {
            const point = pipe.getPointAtLength(at).matrixTransform(to)
            if (over(point.x, point.y)) return true
          }
          return false
        },
      )
      return [...texts, ...pipes.map((pipe) => pipe.getAttribute("d"))]
    })
    expect(hits).toEqual([])
  })
}

for (const address of ["primary-overview", "secondary-overview"]) {
  test(`no name, value, lamp or key on the ${address} lies over another`, async ({ page }) => {
    await open(page, address, "100 % power")
    const hits = await page.locator("svg.mimic").evaluate((svg) => {
      const parts = [
        ...svg.querySelectorAll(
          "text:not(.readout, .part-key text), .part-key rect, .screen, .part-lamp, .pump circle, .valve, .strip .edge",
        ),
      ]
      const boxes = parts.map((part) => part.getBoundingClientRect())
      const name = (part: Element | undefined) =>
        part?.textContent || part?.closest("[aria-label]")?.getAttribute("aria-label")
      return boxes.flatMap((a, i) =>
        boxes
          .map((b, j) => ({ b, j }))
          // A pixel of rounding is no overlap
          .filter(
            ({ b, j }) =>
              j > i &&
              a.right > b.left + 1 &&
              b.right > a.left + 1 &&
              a.bottom > b.top + 1 &&
              b.bottom > a.top + 1,
          )
          // The lines of one name
          .filter(({ j }) => parts[i]?.nextElementSibling !== parts[j] || parts[i]?.tagName !== "text")
          .map(({ j }) => `${name(parts[i])} / ${name(parts[j])}`),
      )
    })
    expect(hits).toEqual([])
  })
}

test("the turbine warnings are whole in the window", async ({ page }) => {
  await open(page, "turbine")
  await page.getByRole("button", { name: "All", exact: true }).click()
  await expect(page.getByRole("list", { name: "Turbine warnings" })).toBeInViewport({ ratio: 1 })
})

test("the hotwell is below the condenser on the secondary overview", async ({ page }) => {
  await open(page, "secondary-overview")
  // Without the width of its line, as the one ends where the other starts
  const shape = (name: string) =>
    page
      .getByRole("link", { name, exact: true })
      .locator(".body.outline")
      .evaluate((body) => {
        const { y, height } = (body as SVGPathElement).getBBox()
        return { top: y, bottom: y + height }
      })
  expect((await shape("Hotwell")).top).toBeGreaterThanOrEqual((await shape("Condenser")).bottom)
})

test("opening the warnings moves nothing on the page", async ({ page }) => {
  await open(page, "primary")
  const plates = page.locator("main .plate")
  const places = async () => Promise.all((await plates.all()).map(box))
  const before = await places()
  await page.getByRole("button", { name: "All", exact: true }).click()
  expect(await places()).toEqual(before)
})

test("the boron readings stand beside the coolant, or on the left in a narrow window", async ({ page }) => {
  await open(page, "reactor")
  const boron = await box(
    page.locator("section").filter({ has: page.getByRole("heading", { name: "Boron", exact: true }) }),
  )
  const coolant = await box(
    page.locator("section").filter({ has: page.getByRole("heading", { name: "Coolant", exact: true }) }),
  )
  expect(overlaps(boron, coolant)).toBe(false)
  if ((page.viewportSize()?.width ?? 0) >= 1920) expect(boron.y).toBeCloseTo(coolant.y, -1)
  else expect(boron.x).toBeLessThan((page.viewportSize()?.width ?? 0) / 3)
})

for (const address of PAGES) {
  test(`the page number of ${address} hides nothing`, async ({ page }) => {
    await open(page, address)
    const number = page.getByTitle("Keyboard shortcut of this page")
    await expect(number).toBeInViewport()
    const parts = page.locator("main :is(button, .lcd, .lamp, h2)")
    const mark = await box(number)
    for (const part of await parts.all()) {
      const place = await part.boundingBox()
      if (place !== null) expect(overlaps(mark, place), (await part.textContent()) ?? "").toBe(false)
    }
  })
}

test("the primary overview has a steam generator in each corner, each pump at its own", async ({ page }) => {
  await open(page, "primary-overview")
  const centre = async (name: RegExp) => {
    const { x, y, width, height } = await box(page.getByRole("link", { name }))
    return { x: x + width / 2, y: y + height / 2 }
  }
  const reactor = await centre(/^Reactor$/)
  const loops = [1, 2, 3, 4]
  const generators = await Promise.all(loops.map((n) => centre(new RegExp(`^Steam generator ${n}$`))))
  const corners = generators.map(({ x, y }) => `${x < reactor.x} ${y < reactor.y}`)
  expect(new Set(corners).size).toBe(4)
  for (const n of loops) {
    const pump = await centre(new RegExp(`^Reactor coolant pump ${n}:`))
    const away = generators.map((vessel) => Math.hypot(vessel.x - pump.x, vessel.y - pump.y))
    expect(away.indexOf(Math.min(...away))).toBe(n - 1)
  }
})

test("a rod group fully out moves nothing in the core display", async ({ page }) => {
  await open(page, "reactor")
  const groups = page.locator(".core-display .rod-group")
  // Pulling the rods takes too long here, so the positions are written in
  const placesAt = async (position: string) => {
    await groups.evaluateAll((all, text) => {
      for (const group of all) if (group.lastElementChild) group.lastElementChild.textContent = text
    }, position)
    return Promise.all((await groups.all()).map(box))
  }
  const before = await placesAt("99 %")
  const after = await placesAt("100 %")
  expect(before.length).toBeGreaterThan(0)
  for (const [i, place] of after.entries()) {
    expect(Math.abs(place.x - (before[i]?.x ?? 0))).toBeLessThan(0.5)
    expect(Math.abs(place.y - (before[i]?.y ?? 0))).toBeLessThan(0.5)
  }
})

test("the 1/M plot takes the room of the core display, its parts side by side", async ({ page }) => {
  await open(page, "reactor")
  const plate = page.locator(".core-plate")
  const before = await box(plate)
  await page.getByRole("button", { name: "Show plot" }).click()
  await page.getByRole("button", { name: "New plot" }).click()
  expect(await box(plate)).toEqual(before)
  const plot = await box(page.getByRole("region", { name: "1/M plot" }))
  const chart = await box(page.getByRole("img", { name: "1/M chart" }))
  const readout = await box(page.getByLabel("Predicted critical", { exact: true }))
  const last = await box(page.getByRole("button", { name: "Against boron" }))
  expect(chart.height).toBeCloseTo(plot.height, 0)
  expect(readout.x + readout.width).toBeLessThanOrEqual(chart.x)
  // Beside the chart on a big screen, below the readouts on a smaller one
  if ((page.viewportSize()?.width ?? 0) >= 1600) expect(last.x).toBeGreaterThanOrEqual(chart.x + chart.width)
  else expect(last.x + last.width).toBeLessThanOrEqual(chart.x)
  expect(last.y + last.height).toBeLessThanOrEqual(plot.y + plot.height)
})

for (const name of ["reactor", "primary"]) {
  test(`the reference temperature stands beside the coolant average on ${name}`, async ({ page }) => {
    await open(page, name, "10 % power")
    const average = await box(page.getByLabel("Coolant average", { exact: true }))
    const reference = await box(page.getByLabel("Reference temperature", { exact: true }))
    expect(reference.y).toBeCloseTo(average.y, 0)
    expect(reference.x).toBeGreaterThanOrEqual(average.x + average.width)
    expect(await sticksOut(page)).toEqual([])
  })
}

// Parts side by side have the same top, give or take the shadow of a pressed button
const tops = async (parts: Locator) => {
  const boxes = await Promise.all((await parts.all()).map(box))
  return Math.max(...boxes.map(({ y }) => y)) - Math.min(...boxes.map(({ y }) => y))
}

test("the lower plates of the turbine page keep their buttons and readings on one line", async ({ page }) => {
  await open(page, "turbine", "Critical")
  const plate = (name: string) => page.getByRole("region", { name, exact: true })
  expect(await tops(plate("Turbine speed").getByRole("button"))).toBeLessThanOrEqual(3)
  expect(await tops(plate("Turbine valve").locator(".lcd"))).toBeLessThanOrEqual(1)
  expect(await tops(plate("Reheater").locator(".lcd"))).toBeLessThanOrEqual(1)
  expect(await tops(plate("Reheater").getByRole("button"))).toBeLessThanOrEqual(3)
})
