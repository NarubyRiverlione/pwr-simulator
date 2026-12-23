import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import type { AddressInfo, Server } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { newestReport, REPORTS_DIR, reportPaths } from "./report-paths.ts"
import { lanUrls, namedReport } from "./serve-helpers.ts"
import { serve } from "./serving.ts"

const root = mkdtempSync(join(tmpdir(), "serve-"))
const dir = join(root, "reports")
const OLD = "raise-power-2026-01-01_120000.html"
const NEW = "heat-up-2026-01-02_080000.html"
let server: Server
let named: Server

const listening = (started: Server) =>
  new Promise<Server>((done) => started.once("listening", () => done(started)))

// The path goes out as written: a browser or fetch would tidy its dot segments away
function get(path: string, from = server): Promise<{ status?: number; type?: string; body: string }> {
  const { port } = from.address() as AddressInfo
  return new Promise((done, fail) => {
    request({ host: "127.0.0.1", port, path }, (response) => {
      let body = ""
      response.on("data", (part) => {
        body += part
      })
      response.on("end", () =>
        done({ status: response.statusCode, type: response.headers["content-type"], body }),
      )
    })
      .on("error", fail)
      .end()
  })
}

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined)
  mkdirSync(dir)
  writeFileSync(join(dir, OLD), "old page")
  writeFileSync(join(dir, NEW), "new page")
  writeFileSync(join(dir, "heat-up-2026-01-02_080000.csv"), "time\n0\n")
  writeFileSync(join(dir, "notes.txt"), "secret")
  writeFileSync(join(root, "secret.html"), "secret")
  symlinkSync(join(root, "secret.html"), join(dir, "link.html"))
  server = await listening(serve(undefined, 0, dir))
  named = await listening(serve(OLD, 0, dir))
})

afterAll(() => {
  server.close()
  named.close()
  vi.restoreAllMocks()
  rmSync(root, { recursive: true })
})

describe("report server", () => {
  it("listens on every interface", () => {
    expect((server.address() as AddressInfo).address).toBe("0.0.0.0")
  })

  it("serves the newest report, or the one named", async () => {
    expect(await get("/")).toMatchObject({ status: 200, type: "text/html; charset=utf-8", body: "new page" })
    expect(await get("/", named)).toMatchObject({ status: 200, body: "old page" })
  })

  it("serves the other reports by name", async () => {
    expect(await get(`/${OLD}?reload=1`)).toMatchObject({ status: 200, body: "old page" })
    expect(await get("/heat-up-2026-01-02_080000.csv")).toMatchObject({
      status: 200,
      type: "text/csv; charset=utf-8",
    })
  })

  it.each([
    "/../secret.html",
    "/%2e%2e/secret.html",
    "/%2E%2E%2Fsecret.html",
    "/..%2fsecret.html",
    "/..%5csecret.html",
    "/%252e%252e%252fsecret.html",
    "/./../secret.html",
    `/reports/../../secret.html`,
    `/${encodeURIComponent(join(root, "secret.html"))}`,
    "//etc/passwd",
    "/link.html",
    "/notes.txt",
    "/.hidden.html",
    "/missing.html",
    "/%E0%A4%A",
    "/heat-up-2026-01-02_080000.html%00.txt",
  ])("refuses %s", async (path) => {
    expect(await get(path)).toMatchObject({ status: 404, body: "Not found" })
  })

  it("says not found while there is no report", async () => {
    const empty = await listening(serve(undefined, 0, join(root, "none")))
    expect(await get("/", empty)).toMatchObject({ status: 404 })
    empty.close()
  })
})

describe("report names", () => {
  it("take the time of the run, and the newest is found across scenarios", () => {
    const paths = reportPaths("pump-lost", new Date(2026, 10, 9, 8, 7, 6), dir)
    expect(paths.html).toBe(join(dir, "pump-lost-2026-11-09_080706.html"))
    expect(newestReport(dir)).toBe(NEW)
    expect(newestReport(join(root, "none"))).toBeUndefined()
  })

  it("are accepted on the command line only for a page in the reports directory", () => {
    expect(namedReport(OLD)).toBe(OLD)
    expect(namedReport(join(REPORTS_DIR, OLD))).toBe(OLD)
    expect(namedReport(join(root, "secret.html"))).toBeUndefined()
    expect(namedReport("../secret.html")).toBeUndefined()
    expect(namedReport("heat-up.csv")).toBeUndefined()
  })

  it("are offered on the outside addresses of this machine", () => {
    const address = (family: "IPv4" | "IPv6", ip: string, internal = false) =>
      ({ family, address: ip, internal }) as never
    const found = lanUrls(
      {
        lo: [address("IPv4", "127.0.0.1", true)],
        eth: [address("IPv4", "10.0.0.5"), address("IPv6", "::2")],
      },
      4174,
    )
    expect(found).toEqual(["http://10.0.0.5:4174/"])
    expect(lanUrls({ gone: undefined }, 1)).toEqual([])
  })
})
