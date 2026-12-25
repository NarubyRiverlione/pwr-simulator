/**
 * Starts the report server on this machine only and prints where to reach it.
 */
import { REPORTS_DIR } from "./report-paths.ts"
import { reportServer } from "./serve-helpers.ts"

export function serve(chosen?: string, port = Number(process.env.PORT ?? 4174), dir = REPORTS_DIR) {
  const server = reportServer(dir, chosen)
  return server.listen(port, "127.0.0.1", () => {
    const address = server.address()
    const bound = typeof address === "object" && address !== null ? address.port : port
    console.log(`Serving ${chosen ?? "the newest report"} from ${dir} (Ctrl+C to stop)`)
    console.log(`  http://localhost:${bound}/`)
  })
}
