/**
 * The CSV of a report: one row per kept second, one column per graphed value.
 */
import { PANELS } from "./report-data.ts"
import type { Sample } from "./report-data.ts"

const cell = (value: number) => (Number.isFinite(value) ? String(Number(value.toPrecision(7))) : "")

export function toCsv(samples: readonly Sample[]): string {
  const header = ["time", "plantTime", ...PANELS.flatMap((panel) => panel.series.map(({ key }) => key))]
  const rows = samples.map(({ time, plantTime, values }) => [time, plantTime, ...values].map(cell).join(","))
  return `${[header.join(","), ...rows].join("\n")}\n`
}
