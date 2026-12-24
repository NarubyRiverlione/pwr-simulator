/**
 * The style of the report page and the script that draws its graphs in the browser, both written into the page.
 */

// One colour per series of a panel, readable on a light and on a dark surface
const COLOURS = ["#2a78d6", "#d9540a", "#12a150", "#9b5de5", "#c98500"]

export const STYLE = `
:root { color-scheme: light dark; --surface: #fcfcfb; --card: #fff; --border: #e4e3df; --text: #0b0b0b; --muted: #77756f; --grid: #ecebe7; }
@media (prefers-color-scheme: dark) { :root { --surface: #1a1a19; --card: #222220; --border: #34332f; --text: #f0efec; --muted: #8f8d85; --grid: #2c2b28; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 16px; background: var(--surface); color: var(--text); font: 14px/1.4 system-ui, sans-serif; }
h1 { font-size: 20px; margin: 0; }
a { color: inherit; }
.meta, .hint, details { color: var(--muted); margin: 4px 0; }
.failure { border: 2px solid #d92d20; border-radius: 6px; padding: 8px; font-weight: 600; }
#cursor { position: sticky; top: 0; z-index: 1; background: var(--surface); margin: 0; padding: 6px 0; min-height: 32px; font-weight: 600; font-variant-numeric: tabular-nums; }
#panels { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr)); gap: 12px; }
figure { margin: 0; background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; }
figcaption { font-weight: 600; }
.unit, .legend { color: var(--muted); font-weight: 400; font-size: 12px; }
.legend { display: flex; flex-wrap: wrap; gap: 2px 12px; min-height: 17px; font-variant-numeric: tabular-nums; }
svg { display: block; width: 100%; height: auto; touch-action: pan-y; cursor: crosshair; }
.grid { stroke: var(--grid); }
.tick { fill: var(--muted); font-size: 11px; }
.series { fill: none; stroke-width: 1.5; stroke-linejoin: round; }
.setpoint { fill: none; stroke-width: 1.2; stroke-dasharray: 7 3; }
.setpoint.alarm { stroke: #c98500; }
.setpoint.scram { stroke: #d92d20; }
.setpoint-label { font-size: 10px; fill: var(--muted); }
.marker { stroke-width: 1; }
.marker.scram { stroke: #d92d20; }
.marker.alarm { stroke: #c98500; stroke-dasharray: 3 3; }
.marker.preset { stroke: var(--muted); stroke-dasharray: 1 3; }
.crosshair { stroke: var(--muted); pointer-events: none; }
.selection { fill: var(--muted); opacity: 0.25; }
${COLOURS.map((colour, i) => `.series.s${i} { stroke: ${colour}; } .key.s${i} { color: ${colour}; }`).join("\n")}
`

export const CLIENT_SCRIPT = `
const data = JSON.parse(document.getElementById("data").textContent)
const W = 480, H = 200, LEFT = 56, RIGHT = 8, TOP = 8, BOTTOM = 22
const PLOT_W = W - LEFT - RIGHT, PLOT_H = H - TOP - BOTTOM
const times = data.times
const end = times[times.length - 1] || 1
let view = [0, end]

const clock = (s) => {
  const t = Math.round(s)
  const pad = (n) => String(n).padStart(2, "0")
  return Math.floor(t / 3600) + ":" + pad(Math.floor(t / 60) % 60) + ":" + pad(t % 60)
}
const fmt = (v) => v === null ? "–" : v !== 0 && (Math.abs(v) >= 1e5 || Math.abs(v) < 0.01) ? v.toExponential(2).replace(/\\.?0+e/, "e") : String(Number(v.toPrecision(4)))
const el = (name, attributes, parent, text) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  if (text !== undefined) node.textContent = text
  parent.append(node)
  return node
}
const html = (name, className, parent, text) => {
  const node = document.createElement(name)
  node.className = className
  if (text !== undefined) node.textContent = text
  parent.append(node)
  return node
}

// Indexes of the points in view, with one on each side so that the lines reach the edges
function visible() {
  let from = 0, to = times.length - 1
  while (from < to && times[from + 1] <= view[0]) from++
  while (to > from && times[to - 1] >= view[1]) to--
  return [from, to]
}

function nice(low, high, count) {
  const raw = (high - low) / count
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].find((m) => m * magnitude >= raw) * magnitude
  const ticks = []
  for (let t = Math.ceil(low / step) * step; t <= high + step * 1e-9; t += step) ticks.push(Number(t.toPrecision(12)))
  return ticks
}

// Ticks of a log axis, given in decades: the whole decades, or values between them where fewer than two are in view
function logTicks(low, high) {
  const decades = []
  for (let d = Math.ceil(low); d <= high; d++) decades.push(10 ** d)
  const every = Math.max(1, Math.ceil((high - low) / 5))
  if (decades.length >= 2) return decades.filter((_, i) => i % every === 0)
  const between = []
  for (let d = Math.floor(low); d <= high; d++)
    for (const m of [1, 2, 5]) {
      const value = m * 10 ** d
      if (Math.log10(value) >= low && Math.log10(value) <= high) between.push(value)
    }
  // Zoomed in so far that even these are too few: round values as on a linear axis
  return between.length >= 2 ? between : nice(10 ** low, 10 ** high, 4)
}

// Ticks of the time axis on round seconds, minutes and hours
const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400]
function timeTicks(low, high) {
  const step = TIME_STEPS.find((s) => s * 5 >= high - low) || TIME_STEPS[TIME_STEPS.length - 1]
  const ticks = []
  for (let t = Math.ceil(low / step) * step; t <= high; t += step) ticks.push(t)
  return ticks
}

// Writes each setpoint at the right end of its line in view, above it, or under it where the label above is in the way
function label(setpoints, scale, from, to, parent) {
  const places = []
  for (const setpoint of setpoints) {
    let last = to
    while (last >= from && (setpoint.values[last] === null || times[last] > view[1])) last--
    if (last >= from)
      places.push({ text: setpoint.label, at: x(times[last]), y: scale.y(setpoint.values[last]) - 3 })
  }
  let below = TOP - 2
  for (const place of places.sort((a, b) => a.y - b.y)) {
    below = place.y >= below + 11 ? place.y : Math.max(place.y + 13, below + 11)
    // A line that ends close to the left edge is labelled to the right of its end
    const left = place.at < LEFT + 90
    el("text", { class: "setpoint-label", x: place.at + (left ? 2 : -2), y: below, "text-anchor": left ? "start" : "end" }, parent, place.text)
  }
}

// The y axis over what is in view, setpoints included
function axis(panel, from, to) {
  const usable = (v) => v !== null && (!panel.log || v > 0) && (panel.within === null || Math.abs(v) <= panel.within)
  const at = (v) => panel.log ? Math.log10(v) : v
  let low = Infinity, high = -Infinity
  for (const line of panel.series.concat(panel.setpoints))
    for (let i = from; i <= to; i++)
      if (usable(line.values[i])) {
        low = Math.min(low, at(line.values[i]))
        high = Math.max(high, at(line.values[i]))
      }
  if (low > high) { low = 0; high = 1 }
  if (high - low < 1e-9) { low -= 1; high += 1 }
  const pad = (high - low) * 0.06
  low -= pad
  high += pad
  const ticks = panel.log ? logTicks(low, high) : nice(low, high, 4)
  return {
    usable,
    y: (v) => TOP + (1 - (at(v) - low) / (high - low)) * PLOT_H,
    ticks: ticks.map((t) => ({ y: TOP + (1 - (at(t) - low) / (high - low)) * PLOT_H, text: fmt(t) })),
  }
}

const x = (t) => LEFT + ((t - view[0]) / (view[1] - view[0])) * PLOT_W

function path(values, scale, from, to) {
  let d = "", pen = "M"
  for (let i = from; i <= to; i++) {
    if (!scale.usable(values[i])) { pen = "M"; continue }
    d += pen + x(times[i]).toFixed(1) + " " + scale.y(values[i]).toFixed(1)
    // A point on its own is still a dot
    if (pen === "M") d += "h0.1"
    pen = "L"
  }
  return d
}

function draw(panel, svg) {
  const [from, to] = visible()
  const scale = axis(panel, from, to)
  svg.replaceChildren()
  const clip = "clip" + svg.dataset.panel
  el("rect", { x: LEFT, y: TOP, width: PLOT_W, height: PLOT_H }, el("clipPath", { id: clip }, svg))
  for (const tick of scale.ticks) {
    el("line", { class: "grid", x1: LEFT, x2: W - RIGHT, y1: tick.y, y2: tick.y }, svg)
    el("text", { class: "tick", x: LEFT - 5, y: tick.y + 4, "text-anchor": "end" }, svg, tick.text)
  }
  for (const t of timeTicks(view[0], view[1]))
    // The last label ends at the edge instead of running over it
    el("text", { class: "tick", x: x(t), y: H - 6, "text-anchor": x(t) > W - 30 ? "end" : "middle" }, svg, clock(t))
  const plot = el("g", { "clip-path": "url(#" + clip + ")" }, svg)
  for (const marker of data.markers) {
    const line = el("line", { class: "marker " + marker.kind, x1: x(marker.time), x2: x(marker.time), y1: TOP, y2: H - BOTTOM }, plot)
    el("title", {}, line, clock(marker.time) + " " + marker.text)
  }
  for (const setpoint of panel.setpoints)
    el("path", { class: "setpoint " + setpoint.level, d: path(setpoint.values, scale, from, to) }, plot)
  label(panel.setpoints, scale, from, to, plot)
  panel.series.forEach((s, i) => el("path", { class: "series s" + i, d: path(s.values, scale, from, to) }, plot))
  const empty = panel.series.every((s) => s.values.slice(from, to + 1).every((v) => !scale.usable(v)))
  if (empty) el("text", { class: "tick", x: LEFT + PLOT_W / 2, y: TOP + PLOT_H / 2, "text-anchor": "middle" }, svg, "no values to show")
  el("line", { class: "crosshair", y1: TOP, y2: H - BOTTOM, visibility: "hidden" }, svg)
  el("rect", { class: "selection", y: TOP, height: PLOT_H, width: 0 }, svg)
}

const figures = data.panels.map((panel, index) => {
  const figure = html("figure", "", document.getElementById("panels"))
  const caption = html("figcaption", "", figure, panel.title + " ")
  html("span", "unit", caption, panel.unit)
  const legend = html("div", "legend", figure)
  const svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": panel.title }, figure)
  svg.dataset.panel = index
  return { panel, legend, svg }
})

function legend({ panel, legend }, i) {
  legend.replaceChildren()
  panel.series.forEach((s, k) => {
    const item = html("span", "", legend)
    html("span", "key s" + k, item, "— ")
    item.append(s.label + (i === undefined ? "" : " " + fmt(s.values[i])))
  })
}

function render() {
  for (const figure of figures) {
    draw(figure.panel, figure.svg)
    legend(figure)
  }
}

// The last point at or before this time
function pointAt(t) {
  let i = 0
  while (i < times.length - 1 && times[i + 1] <= t) i++
  return i
}

function show(t) {
  const i = pointAt(t)
  for (const figure of figures) {
    const cross = figure.svg.querySelector(".crosshair")
    cross.setAttribute("x1", x(times[i]))
    cross.setAttribute("x2", x(times[i]))
    cross.setAttribute("visibility", "visible")
    legend(figure, i)
  }
  const near = data.markers.filter((m) => Math.abs(x(m.time) - x(t)) < 3).map((m) => m.text)
  document.getElementById("cursor").textContent = "t = " + clock(times[i]) + (near.length ? " — " + near.join(", ") : "")
}

const timeAt = (svg, clientX) => {
  const box = svg.getBoundingClientRect()
  const inPlot = (((clientX - box.left) / box.width) * W - LEFT) / PLOT_W
  return view[0] + Math.min(Math.max(inPlot, 0), 1) * (view[1] - view[0])
}

let drag = null
for (const { svg } of figures) {
  svg.addEventListener("pointerdown", (e) => { drag = timeAt(svg, e.clientX); e.preventDefault() })
  svg.addEventListener("pointermove", (e) => {
    const t = timeAt(svg, e.clientX)
    show(t)
    if (drag === null) return
    const selection = svg.querySelector(".selection")
    selection.setAttribute("x", Math.min(x(drag), x(t)))
    selection.setAttribute("width", Math.abs(x(t) - x(drag)))
  })
  svg.addEventListener("pointerup", (e) => {
    const t = timeAt(svg, e.clientX)
    // A click without a drag does not zoom
    const wide = drag !== null && Math.abs(x(t) - x(drag)) > 4
    if (wide) view = [Math.min(drag, t), Math.max(drag, t)]
    drag = null
    if (wide) render()
  })
  svg.addEventListener("dblclick", () => { view = [0, end]; render() })
}
document.addEventListener("pointerup", () => { drag = null })
for (const marker of data.markers) html("li", "", document.getElementById("events"), clock(marker.time) + " " + marker.text)
render()
`
