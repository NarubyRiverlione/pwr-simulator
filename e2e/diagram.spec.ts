/**
 * The layout of the plant diagram (#123): "Start" stays in view under it, no name runs through anything, and in the
 * plant guide it takes the room beside the chapters.
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { box, open, overlaps } from "./board.ts"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })

async function inView(page: Page) {
  await expect(button(page, "Start")).toBeInViewport({ ratio: 1 })
  const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(across).toBeLessThanOrEqual(0)
}

// The names that run through a pipe, a part or another name, or are too small to read
function misplaced(page: Page): Promise<string[]> {
  return page.locator("svg.plant").evaluate((svg: SVGSVGElement) => {
    const scale = svg.getScreenCTM()?.a ?? 0
    // A text is measured with room above and below its letters, which may touch
    const boxOf = (element: Element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      const room = element.tagName === "text" ? (bottom - top) * 0.15 : 0
      return { left, right, top: top + room, bottom: bottom - room }
    }
    const meet = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) =>
      a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
    const inside = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) =>
      a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom
    const texts = [...svg.querySelectorAll("text")]
    const shapes = [...svg.querySelectorAll(".body, .frame, .key, .ghost rect, .ghost circle")]
    const pipes = [...svg.querySelectorAll<SVGPathElement>(".flow, .tube, .pipe, .air")].map((pipe) => {
      const half = (Number.parseFloat(getComputedStyle(pipe).strokeWidth) / 2) * scale
      const matrix = pipe.getScreenCTM() ?? new DOMMatrix()
      // Point by point along each stretch of it; a gap between two stretches is no pipe
      const points = (pipe.getAttribute("d") ?? "").split(/(?=M)/).flatMap((stretch) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
        path.setAttribute("d", stretch)
        return Array.from({ length: Math.ceil(path.getTotalLength() / 4) + 1 }, (_, step) =>
          path.getPointAtLength(step * 4).matrixTransform(matrix),
        )
      })
      return { half, points }
    })
    const runsThrough = (own: ReturnType<typeof boxOf>) =>
      pipes.some(({ half, points }) =>
        points.some(
          ({ x, y }) =>
            x > own.left - half && x < own.right + half && y > own.top - half && y < own.bottom + half,
        ),
      )
    const faults = (text: Element, after: Element[]) => {
      const own = boxOf(text)
      // A name keeps clear of an edge beside it
      const wide = { ...own, left: own.left - 3, right: own.right + 3 }
      // What lies behind the part that a name is in does not show there
      const covered = shapes.some((shape) => shape.matches(".body") && inside(own, boxOf(shape)))
      const others = covered ? shapes.filter((shape) => !shape.closest(".ghost")) : shapes
      const small = Number.parseFloat(getComputedStyle(text).fontSize) * scale < 10
      return [
        small && "is small",
        !inside(own, boxOf(svg)) && "leaves the diagram",
        after.some((other) => meet(own, boxOf(other))) && "on a name",
        others.some((shape) => meet(wide, boxOf(shape)) && !inside(wide, boxOf(shape))) && "on a part",
        runsThrough(own) && "on a pipe",
      ].flatMap((fault) => (fault ? [`${text.textContent} ${fault}`] : []))
    }
    return texts.flatMap((text, index) => faults(text, texts.slice(index + 1)))
  })
}

test("the diagram stands between the welcome text and the choices, its names clear", async ({ page }) => {
  await page.goto("")
  const welcome = await box(page.locator(".landing .welcome"))
  const diagram = await box(page.getByRole("group", { name: "Plant diagram" }))
  const choices = await box(page.locator(".landing .choices"))
  expect(welcome.y + welcome.height).toBeLessThanOrEqual(diagram.y)
  expect(diagram.y + diagram.height).toBeLessThanOrEqual(choices.y)
  await inView(page)
  expect(await misplaced(page)).toEqual([])
  await button(page, "Choose").click()
  await inView(page)
  expect(await misplaced(page)).toEqual([])
})

test("Start stays in view with Back, with and without Choose open", async ({ page }) => {
  await open(page, "reactor")
  await button(page, "Back to main").click()
  await expect(button(page, "Back")).toBeInViewport({ ratio: 1 })
  await inView(page)
  await button(page, "Choose").click()
  await expect(button(page, "Back")).toBeInViewport({ ratio: 1 })
  await inView(page)
  expect(await misplaced(page)).toEqual([])
})

// Also from a session on an overview, whose board stays behind the guide, hidden
for (const from of ["the landing page", "a session"]) {
  test(`the diagram in the guide opened from ${from} leaves the chapters free`, async ({ page }) => {
    if (from === "a session") {
      await open(page, "primary-overview")
      await button(page, "Back to main").click()
    } else await page.goto("")
    await button(page, "Condenser").click()
    await expect(page.getByRole("heading", { name: "Condenser", exact: true, level: 4 })).toBeInViewport()
    await page.getByRole("button", { name: "Back to the diagram" }).nth(9).click()
    await expect(page.getByRole("group", { name: "Plant diagram" })).toBeInViewport({ ratio: 1 })
    const chapters = await box(page.getByRole("navigation", { name: "Chapters" }))
    const figure = await box(page.locator("#plant-diagram"))
    const text = await box(page.getByRole("article"))
    expect(overlaps(chapters, figure)).toBe(false)
    expect(chapters.x + chapters.width).toBeLessThanOrEqual(text.x)
    expect(figure.width).toBeGreaterThan(text.width)
    const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(across).toBeLessThanOrEqual(0)
    expect(await misplaced(page)).toEqual([])
  })
}
