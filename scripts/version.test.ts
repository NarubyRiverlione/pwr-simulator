/**
 * The version number from the milestones, and its place in package.json.
 */
import { describe, expect, it } from "vitest"
import { readVersion, versionOf, withVersion } from "./version.ts"

const closed = (title: string) => ({ title, state: "closed" })
const open = (title: string) => ({ title, state: "open" })

describe("versionOf", () => {
  it("takes the highest closed milestone, in any order", () => {
    expect(versionOf([closed("M2.3 Pumps"), closed("M1.2 Boron"), closed("M2.1 Steam")])).toBe("0.2.3")
  })

  it("puts step 10 after step 9", () => {
    expect(versionOf([closed("M2.10 Ten"), closed("M2.9 Nine")])).toBe("0.2.10")
  })

  it("puts a later epic above a higher step", () => {
    expect(versionOf([closed("M2.5 Complete run"), closed("M3.1 Turbine")])).toBe("0.3.1")
  })

  it("leaves out open milestones and ones without a number", () => {
    expect(versionOf([closed("M2.3 Pumps"), open("M2.4 Control"), closed("Xenon")])).toBe("0.2.3")
  })

  it("is 0.0.0 before the first milestone is closed", () => {
    expect(versionOf([open("M1.1 MVP")])).toBe("0.0.0")
  })
})

describe("the version in package.json", () => {
  const text = '{\n  "name": "x",\n  "version": "0.3.0",\n  "packageManager": "pnpm@1.2.3"\n}\n'

  it("is read", () => {
    expect(readVersion(text)).toBe("0.3.0")
  })

  it("is replaced, and nothing else", () => {
    expect(withVersion(text, "0.2.3")).toBe(text.replace("0.3.0", "0.2.3"))
  })

  it("must be there", () => {
    expect(() => withVersion("{}", "0.2.3")).toThrow("no version")
  })
})
