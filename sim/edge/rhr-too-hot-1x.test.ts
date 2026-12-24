import { expect, it } from "vitest"
import { COMPARED, describeTooHot } from "./rhr-too-hot.ts"

// A new playback speed needs its own test file
it("has a test file for every playback speed", () => {
  expect(COMPARED).toEqual([1, 10, 60, 300])
})

describeTooHot(1)
