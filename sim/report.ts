/**
 * The report page of a run: one self-contained HTML file that opens offline. It holds the data and draws the graphs
 * itself (report-page.ts), so that a part of a long run can be zoomed into.
 */
import { PANELS, SETPOINTS } from "./report-data.ts"
import type { Recording, Sample } from "./report-data.ts"
import { CLIENT_SCRIPT, STYLE } from "./report-page.ts"

export type ReportInfo = {
  readonly name: string
  readonly description: string
  // The CSV beside the page
  readonly csv: string
  // What a runner check said, when the run failed
  readonly failure?: string
}

const ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char] as string)

const round = (value: number) => (Number.isFinite(value) ? Number(value.toPrecision(6)) : null)

const setpointLabel = ({ level, side, at }: (typeof SETPOINTS)[number]) => `${level} ${side} ${at}`

function panelData(samples: readonly Sample[]) {
  let column = 0
  return PANELS.map((panel) => ({
    title: panel.title,
    unit: panel.unit,
    log: panel.log ?? false,
    within: panel.within ?? null,
    series: panel.series.map(({ label }) => {
      const at = column++
      return { label, values: samples.map((sample) => round(sample.values[at] as number)) }
    }),
    // A setpoint is drawn only while the engine watches it
    setpoints: SETPOINTS.flatMap((setpoint, i) =>
      setpoint.gauge === panel.gauge && samples.some((sample) => sample.watched[i])
        ? [
            {
              label: setpointLabel(setpoint),
              level: setpoint.level,
              values: samples.map((sample) => (sample.watched[i] ? setpoint.at : null)),
            },
          ]
        : [],
    ),
  }))
}

// Script-safe JSON: nothing in it can end the script element
const embedded = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c")

export function toReportHtml(info: ReportInfo, { samples, markers }: Recording): string {
  const data = { times: samples.map((s) => s.time), markers, panels: panelData(samples) }
  const failure =
    info.failure === undefined
      ? ""
      : `<p class="failure">FAILED: ${escapeHtml(info.failure)}. The graphs stop there.</p>`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(info.name)} report</title>
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>${escapeHtml(info.name)}</h1>
<p class="meta">${escapeHtml(info.description)} · ${samples.length} points · <a href="${escapeHtml(info.csv)}">CSV</a></p>
${failure}
<p class="hint">Time is plant time since the run started. Hover to read all graphs at one time, drag across a graph to zoom in, double-click to see the whole run. Vertical lines: scrams (solid) and alarms (dashed). Horizontal lines: setpoints, only while watched.</p>
<p id="cursor"></p>
</header>
<details><summary>Alarms and scrams (${markers.length})</summary><ul id="events"></ul></details>
<main id="panels"></main>
<script type="application/json" id="data">${embedded(data)}</script>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>
`
}
