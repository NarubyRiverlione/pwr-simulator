/**
 * The report server: the chosen page, or the newest one, at /, and the other reports by their file name. Nothing
 * outside the reports directory is served, and nothing to a request for another host name (DNS rebinding).
 */
import { readFile, realpath } from "node:fs/promises"
import { createServer } from "node:http"
import { basename, dirname, join, resolve } from "node:path"
import { isReportName, newestReport, REPORTS_DIR } from "./report-paths.ts"

export type Response = {
  readonly status: number
  readonly type: string
  readonly body: string | Buffer
}

const NOT_FOUND: Response = { status: 404, type: "text/plain; charset=utf-8", body: "Not found" }

const FORBIDDEN: Response = { status: 403, type: "text/plain; charset=utf-8", body: "Forbidden" }

// The names of this machine, with any port or none
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/i

const TYPES: Readonly<Record<string, string>> = {
  html: "text/html; charset=utf-8",
  csv: "text/csv; charset=utf-8",
}

// The file name a request asks for, or undefined when it is not one of a report
export function requested(url: string, chosen: string | undefined): string | undefined {
  // The path as sent: parsing it as a URL would resolve dot segments before they could be refused
  const path = url.split("?")[0] as string
  if (path === "/") return chosen
  let name: string
  try {
    name = decodeURIComponent(path.slice(1))
  } catch {
    return undefined
  }
  return isReportName(name) ? name : undefined
}

// Read per request, so that a new run shows on reload. A link that leads out of the directory is refused
export async function respond(url: string, dir: string, chosen?: string): Promise<Response> {
  const name = requested(url, chosen ?? newestReport(dir))
  if (name === undefined) return NOT_FOUND
  try {
    const file = await realpath(join(dir, name))
    if (dirname(file) !== (await realpath(dir)) || !isReportName(basename(file))) return NOT_FOUND
    const type = TYPES[name.slice(name.lastIndexOf(".") + 1)] as string
    return { status: 200, type, body: await readFile(file) }
  } catch {
    return NOT_FOUND
  }
}

// Node would answer a request without a Host header with status 400 by itself, so it is told to let it through
export const reportServer = (dir: string, chosen?: string) =>
  createServer({ requireHostHeader: false }, (request, response) => {
    const answer = LOCAL_HOST.test(request.headers.host ?? "")
      ? respond(request.url ?? "/", dir, chosen)
      : Promise.resolve(FORBIDDEN)
    void answer.then(({ status, type, body }) =>
      response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" }).end(body),
    )
  })

// The report named on the command line, by file name or by a path into the reports directory
export function namedReport(argument: string, dir = REPORTS_DIR): string | undefined {
  const name = basename(argument)
  const inside = argument === name || resolve(argument) === resolve(dir, name)
  return inside && isReportName(name) && name.endsWith(".html") ? name : undefined
}
