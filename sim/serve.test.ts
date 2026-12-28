import { execFile } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import type { AddressInfo, Server } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { newestReport, REPORTS_DIR, reportPaths } from "./report-paths.ts"
import { namedReport } from "./serve-helpers.ts"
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
  it("listens on this machine only", () => {
    expect((server.address() as AddressInfo).address).toBe("127.0.0.1")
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

  // A host of undefined sends no Host header
  function getAs(host: string | undefined, path = "/"): Promise<{ status?: number; body: string }> {
    const { port } = server.address() as AddressInfo
    const headers: Record<string, string> = host === undefined ? {} : { host }
    return new Promise((done, fail) => {
      request({ host: "127.0.0.1", port, path, headers, setHost: false }, (response) => {
        let body = ""
        response.on("data", (part) => {
          body += part
        })
        response.on("end", () => done({ status: response.statusCode, body }))
      })
        .on("error", fail)
        .end()
    })
  }

  it.each(["localhost", "localhost:4174", "localhost:80", "LocalHost:5000", "127.0.0.1", "127.0.0.1:65535"])(
    "serves a request for %s",
    async (host) => {
      expect(await getAs(host)).toEqual({ status: 200, body: "new page" })
    },
  )

  it.each([
    undefined,
    "",
    "example.com",
    "example.com:4174",
    "localhost.example.com",
    "localhost.example.com:4174",
    "evil-localhost",
    "127.0.0.1.example.com",
    "1127.0.0.1",
    "127x0x0x1",
    "localhost.",
    "localhost:abc",
    "localhost:4174.example.com",
    "example.com@localhost",
    "localhost@example.com",
    "[::1]",
  ])("forbids a request for %s", async (host) => {
    for (const path of ["/", `/${OLD}`, "/missing.html"]) {
      expect(await getAs(host, path)).toEqual({ status: 403, body: "Forbidden" })
    }
  })

  it("says not found while there is no report", async () => {
    const empty = await listening(serve(undefined, 0, join(root, "none")))
    expect(await get("/", empty)).toMatchObject({ status: 404 })
    empty.close()
  })
})

describe("report server that cannot listen", () => {
  const errors = vi.fn()
  const started = async (port: number) => {
    vi.spyOn(console, "error").mockImplementation(errors)
    const second = serve(undefined, port, dir)
    await new Promise((done) => second.once("error", done))
    return second
  }

  afterEach(() => {
    errors.mockClear()
    process.exitCode = undefined
  })

  it("names the port and PORT when the port is in use, and fails", async () => {
    const { port } = server.address() as AddressInfo
    const second = await started(port)
    expect(second.listening).toBe(false)
    expect(errors.mock.calls).toEqual([
      [`Port ${port} is already in use. Set the PORT environment variable to choose another.`],
    ])
    expect(process.exitCode).toBe(1)
  })

  it("ends a second command on that port without a stack trace", async () => {
    const { port } = server.address() as AddressInfo
    const failed = await promisify(execFile)(process.execPath, ["--import", "tsx", "sim/serve.ts"], {
      env: { ...process.env, PORT: String(port) },
    }).catch((error: { code: number; stderr: string }) => error)
    expect(failed).toMatchObject({ code: 1 })
    expect((failed as { stderr: string }).stderr.trim()).toBe(
      `Port ${port} is already in use. Set the PORT environment variable to choose another.`,
    )
  })

  it("reports another listen error as what it is", async () => {
    const second = serve(undefined, 0, dir)
    vi.spyOn(console, "error").mockImplementation(errors)
    second.emit("error", Object.assign(new Error("listen EACCES: permission denied"), { code: "EACCES" }))
    expect(errors.mock.calls).toEqual([["Cannot serve the reports: listen EACCES: permission denied"]])
    expect(process.exitCode).toBe(1)
    await listening(second)
    second.close()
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
})
