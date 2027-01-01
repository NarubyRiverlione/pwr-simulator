/**
 * The primary overview, the start page (ADR 0015): the reactor with the pressurizer above it and residual heat removal
 * below it, and the four loops with their steam generators in the corners.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed, formatReactorPower } from "./format.ts"
import { Diagram, Name, PartLamp, PartLink, Pump, Value } from "./overviewParts.tsx"

// Drawn for loop 1, top left; loops 2 and 4 are mirrored downwards, loops 3 and 4 to the right
const LOOPS = [
  { right: false, bottom: false },
  { right: false, bottom: true },
  { right: true, bottom: false },
  { right: true, bottom: true },
]

function place({ right, bottom }: (typeof LOOPS)[number]) {
  return {
    x: (value: number) => (right ? 1440 - value : value),
    y: (value: number) => (bottom ? 580 - value : value),
    // The corner of a box of this place and size, mirrored as a whole
    left: (value: number, width: number) => (right ? 1440 - value - width : value),
    top: (value: number, height: number) => (bottom ? 580 - value - height : value),
  }
}

export function PrimaryOverview({ snapshot }: { snapshot: Snapshot }) {
  const { alarms } = snapshot
  return (
    <Diagram title="Primary side of the plant">
      {LOOPS.map((loop, index) => {
        const { x, y } = place(loop)
        return (
          <g key={index}>
            <path className="pipe hot" d={`M${x(665)} ${y(215)} H${x(410)} V${y(50)} H${x(160)}`} />
            <path className="pipe cold" d={`M${x(665)} ${y(240)} H${x(330)} V${y(150)} H${x(160)}`} />
          </g>
        )
      })}
      <path className="pipe branch" d="M720 155 V210" />
      <path className="pipe branch" d="M690 370 V480 M750 370 V480" />

      <PartLink page="reactor" name="Reactor" keyAt={[676, 198]}>
        <rect className="body" x={650} y={200} width={140} height={180} rx={50} />
        <Name x={720} y={232} lines={["Reactor"]} />
      </PartLink>
      <Value x={662.5} y={264} name="Power">
        {formatReactorPower(snapshot.power)}
      </Value>
      <Value x={662.5} y={320} name="Fuel">
        {`${snapshot.fuel.toFixed(0)} °C`}
      </Value>
      <PartLamp part="reactor" name="Reactor" x={770} y={218} alarms={alarms} />

      <PartLink page="primary" name="Pressurizer" keyAt={[664, 20]}>
        <rect className="body" x={650} y={8} width={140} height={155} rx={45} />
        <Name x={720} y={38} lines={["Pressurizer"]} />
      </PartLink>
      <Value x={662.5} y={70} name="Pressure" label="Primary pressure">
        {`${snapshot.pressure.toFixed(0)} bar`}
      </Value>
      <Value x={662.5} y={120} name="Level" label="Pressurizer level">
        {`${snapshot.pressurizerLevel.toFixed(0)} %`}
      </Value>
      <PartLamp part="pressurizer" name="Pressurizer" x={774} y={55} alarms={alarms} />

      <PartLink page="primary" name="Residual heat removal" keyAt={[630, 470]}>
        <rect className="body" x={630} y={470} width={180} height={90} rx={8} />
        <Name x={720} y={492} lines={["Residual heat", "removal"]} />
      </PartLink>
      <Value x={635} y={526} width={170} label="Residual heat removal state">
        {snapshot.residualHeatRemoval ? "In service" : "Out of service"}
      </Value>
      <PartLamp part="residualHeatRemoval" name="Residual heat removal" x={795} y={485} alarms={alarms} />

      {LOOPS.map((loop, index) => {
        const { x, y, left, top } = place(loop)
        const number = index + 1
        const vessel = { x: left(30, 140), y: top(10, 200) }
        const middle = vessel.x + 70
        const running = snapshot.pumps[index] === true
        return (
          <g key={index}>
            <PartLink
              page="primary"
              name={`Steam generator ${number}`}
              keyAt={[vessel.x + 16, vessel.y + 16]}
            >
              <rect className="body" x={vessel.x} y={vessel.y} width={140} height={200} rx={55} />
              <Name x={middle} y={vessel.y + 30} lines={["Steam", `generator ${number}`]} />
            </PartLink>
            <Value x={middle - 57.5} y={vessel.y + 87} name="Level" label={`Steam generator ${number} level`}>
              {`${snapshot.steamGeneratorLevel.toFixed(1)} %`}
            </Value>
            <Value
              x={middle - 57.5}
              y={vessel.y + 141}
              name="Steam pressure"
              label={`Steam generator ${number} steam pressure`}
            >
              {`${snapshot.steamPressure.toFixed(1)} bar`}
            </Value>
            <PartLamp
              part="steamGenerator"
              name={`Steam generator ${number}`}
              x={vessel.x + 118}
              y={vessel.y + 22}
              alarms={alarms}
            />
            <PartLink page="primary" name={`Reactor coolant pump ${number}: ${running ? "running" : "off"}`}>
              <Pump x={x(250)} y={y(150)} r={26} running={running} to={loop.right ? "left" : "right"} />
              <Name x={x(250)} y={y(150) + 44} lines={["Reactor coolant", `pump ${number}`]} />
            </PartLink>
          </g>
        )
      })}

      <Value x={520} y={282} name="Margin to boiling">
        {`${formatFixed(snapshot.marginToBoiling, 0)} K`}
      </Value>
      <Value x={895} y={174} name="Hot legs">
        {`${snapshot.hotLeg.toFixed(0)} °C`}
      </Value>
      <Value x={895} y={282} name="Cold legs">
        {`${snapshot.coldLeg.toFixed(0)} °C`}
      </Value>
      <Value x={1025} y={282} name="Delta T">
        {`${formatFixed(snapshot.deltaT, 1)} K`}
      </Value>
      <Value x={1195} y={282} name="Coolant flow">
        {`${snapshot.flow.toFixed(0)} %`}
      </Value>
      <PartLamp part="pumps" name="Reactor coolant pumps" x={1330} y={295} alarms={alarms} />
    </Diagram>
  )
}
