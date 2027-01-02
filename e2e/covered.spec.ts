/**
 * The safety cover on SCRAM, TRIP and OPEN (#194): it lifts for the pointer and the keyboard focus, one click or key
 * press is enough, and it takes no height and lies over nothing beside it.
 */
import { expect, test } from "@playwright/test"
import { box, CONTROLS, covering, lift, open, overlaps } from "./board.ts"

for (const { name, address, answer } of CONTROLS) {
  test(`the cover of ${name} lifts for the pointer, one click is enough, and it closes after`, async ({
    page,
  }) => {
    await open(page, address, "100 % power")
    const { button } = covering(page, name)
    expect(await lift(page, name)).toBe("none")
    await button.hover()
    await expect.poll(() => lift(page, name)).not.toBe("none")
    await button.click()
    await expect(page.locator(answer.where)).toContainText(answer.reads)
    // The click left the focus on the button, which does not hold the cover up
    await expect(button).toBeFocused()
    await page.mouse.move(2, 400)
    await expect.poll(() => lift(page, name)).toBe("none")
  })

  for (const key of ["Enter", "Space"]) {
    test(`the cover of ${name} lifts for the keyboard focus, and one press of ${key} is enough`, async ({
      page,
    }) => {
      await open(page, address, "100 % power")
      const { button } = covering(page, name)
      // By the tab key, as the focus that a script gives need not be a visible one
      await button.focus()
      await page.keyboard.press("Shift+Tab")
      await expect.poll(() => lift(page, name)).toBe("none")
      await page.keyboard.press("Tab")
      await expect(button).toBeFocused()
      await expect.poll(() => lift(page, name)).not.toBe("none")
      await page.keyboard.press(key)
      await expect(page.locator(answer.where)).toContainText(answer.reads)
    })
  }

  test(`the cover of ${name} lies over nothing beside it, closed or lifted, and takes no click`, async ({
    page,
  }) => {
    await open(page, address, "100 % power")
    const { button, cover, part } = covering(page, name)
    const beside = part.locator(
      "button, .lamp, .lcd, .name, h2, li, fieldset, output[aria-label='Plant time']",
    )
    const clear = async () => {
      const own = await box(cover)
      expect(own.y).toBeGreaterThanOrEqual(0)
      for (const other of await beside.all()) {
        if ((await other.textContent()) === name && (await other.getAttribute("type")) === "button") continue
        expect(overlaps(own, await box(other)), `${await other.textContent()}`).toBe(false)
      }
    }
    await clear()
    // What a click on the cover reaches, near its edges too, is the button or what lies around it
    const hit = await cover.evaluate((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      const at = [0.02, 0.5, 0.98].flatMap((x) =>
        [0.05, 0.5, 0.95].map((y) => [left + x * (right - left), top + y * (bottom - top)] as const),
      )
      return at.some(([x, y]) => document.elementFromPoint(x, y) === element)
    })
    expect(hit).toBe(false)
    await button.hover()
    // At the end of its swing
    await cover.evaluate((element) => Promise.all(element.getAnimations().map(({ finished }) => finished)))
    expect(await lift(page, name)).not.toBe("none")
    await clear()
  })

  test(`neither the header nor a plate is higher for the cover of ${name}`, async ({ page }) => {
    await open(page, address, "100 % power")
    const heights = async () => {
      const parts = await page.locator("header, main .plate").all()
      return Promise.all(parts.map(async (one) => (await box(one)).height))
    }
    const withCover = await heights()
    expect(withCover.length).toBeGreaterThan(4)
    // As it was without: the button alone
    await page.addStyleTag({
      content: ".covered { padding: 0 !important } .cover, .covered::after { display: none !important }",
    })
    expect(await heights()).toEqual(withCover)
  })
}

test("the covers do not animate with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, "turbine")
  const durations = await page
    .locator(".cover")
    .evaluateAll((covers) => covers.map((cover) => getComputedStyle(cover).transitionDuration))
  expect(durations).toEqual(["0s", "0s"])
})
