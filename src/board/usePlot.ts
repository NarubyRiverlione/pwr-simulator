/**
 * The state of the 1/M plot: whether the reactor page shows it in place of the core display, its axis and its points.
 * The board holds it, so it stays when the page changes. A preset load clears it and shows the core.
 */
import { useCallback, useState } from "react"
import type { Axis, PlotPoint } from "./plot.ts"

type Plot = { readonly shown: boolean; readonly axis: Axis; readonly points: readonly PlotPoint[] }

const START: Plot = { shown: false, axis: "rods", points: [] }

export function usePlot() {
  const [plot, setPlot] = useState(START)
  const show = (shown: boolean) => setPlot((now) => ({ ...now, shown }))
  const restart = (axis: Axis) => setPlot((now) => ({ ...now, axis, points: [] }))
  const take = (point: PlotPoint) => setPlot((now) => ({ ...now, points: [...now.points, point] }))
  const removeLast = () => setPlot((now) => ({ ...now, points: now.points.slice(0, -1) }))
  const clear = useCallback(() => setPlot(START), [])
  return { ...plot, show, restart, take, removeLast, clear }
}

export type PlotState = ReturnType<typeof usePlot>
