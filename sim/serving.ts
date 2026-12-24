/**
 * Starts the report server on every interface and prints where to reach it.
 */
import { networkInterfaces } from "node:os"
import { REPORTS_DIR } from "./report-paths.ts"
import { lanUrls, reportServer } from "./serve-helpers.ts"

export function serve(chosen?: string, port = Number(process.env.PORT ?? 4174), dir = REPORTS_DIR) {
  const server = reportServer(dir, chosen)
  return server.listen(port, "0.0.0.0", () => {
    const address = server.address()
    const bound = typeof address === "object" && address !== null ? address.port : port
    console.log(`Serving ${chosen ?? "the newest report"} from ${dir} (Ctrl+C to stop)`)
    for (const url of [`http://localhost:${bound}/`, ...lanUrls(networkInterfaces(), bound)])
      console.log(`  ${url}`)
  })
}
