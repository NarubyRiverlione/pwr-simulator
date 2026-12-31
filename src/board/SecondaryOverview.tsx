/**
 * The secondary overview (ADR 0015): the steam from the steam generators to the condenser, the water back from the
 * hotwell through the low pressure heater, the deaerator, the feed pumps, the high pressure heater and the feedwater valve,
 * the start-up feed pump from the storage tank, the turbine valve, the turbines with the separator and the reheater between
 * them and the generator, which open their page, and the grid. Extraction steam and drains are arrows that name the other end.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed, formatReactorPower, formatTurbineSpeed } from "./format.ts"
import { Diagram, Name, PartLamp, PartLink, Pump, StateLamp, Valve, Value } from "./overviewParts.tsx"

// A temperature of the turbine side, which has none without steam
const degrees = (value: number | null) => (value === null ? "--- °C" : `${value.toFixed(0)} °C`)

export function SecondaryOverview({ snapshot }: { snapshot: Snapshot }) {
  const { alarms } = snapshot
  const reliefOpen = snapshot.steamReliefValveOpening > 0
  const safetyOpen = snapshot.steamSafetyValvesOpen > 0
  const bypassOpen = snapshot.bypassOpening > 0
  const isolationOpen = snapshot.isolationValveOpening > 0
  const hotwellValves = [
    {
      name: "Reject",
      y: 415,
      nameY: 397,
      open: snapshot.rejectSwitch === "open" || snapshot.rejectFlow > 0,
    },
    {
      name: "Makeup",
      y: 460,
      nameY: 490,
      open: snapshot.makeupSwitch === "open" || snapshot.makeupFlow > 0,
    },
  ]
  const deaeratorOpen = snapshot.deaeratorSwitch === "open" || snapshot.deaeratorFlow > 0
  // Without steam to the low pressure turbine there is no temperature at its inlet
  const { separatorOutletTemperature: separated, lowPressureInletTemperature: reheated } = snapshot
  // As a vacuum pump: running or off, a standby that waits being off
  const startUpFeed = snapshot.startUpFeedPump ? "running" : "off"
  const state = (open: boolean) => (open ? "open" : "shut")
  const pumpSets = [
    {
      name: "Cooling water pumps",
      pump: "Cooling water pump",
      y: 255,
      pumps: snapshot.coolingWaterPumps,
      to: "left" as const,
    },
    { name: "Vacuum pumps", pump: "Vacuum pump", y: 322, pumps: snapshot.vacuumPumps, to: "right" as const },
  ]
  return (
    <Diagram title="Secondary side of the plant">
      <path className="pipe steam" d="M95 145 V100 H760" />
      {/* The steam relief and safety valves branch off before the bypass, to the atmosphere */}
      <path className="pipe steam" d="M230 100 V20 H310 M230 60 H310" />
      <path className="pipe steam" d="M600 100 V290 H1020" />
      <path className="pipe steam" d="M850 125 H862 V172 M885 210 H905 M990 172 V125 H1000 M1065 110 V250" />
      {/* Main steam to the reheater, from behind the isolation valve and before the bypass, which it hops over */}
      <path className="pipe steam" d="M545 100 V268 H582 A18 18 0 0 1 618 268 H960 V248" />
      <path className="pipe shaft" d="M850 100 H1000 M1130 100 H1170 M1310 100 H1360" />
      {/* The condensate drops into the hotwell, and the feedwater leaves from there */}
      <path className="pipe cold" d="M1100 340 V390" />
      <path className="pipe cold" d="M1035 430 H655 V494 H130 V465" />
      <path className="pipe branch" d="M1360 485 V562 H60 V465" />
      <path className="pipe branch" d="M1165 415 H1295 M1165 460 H1295" />
      <path className="pipe branch" d="M1185 290 H1295 M1185 335 H1250 V347 H1295" />

      <PartLink page="steam-generation" name="Steam generators">
        <rect className="body" x={20} y={140} width={150} height={330} rx={60} />
        <Name x={95} y={180} lines={["Steam", "generators"]} />
      </PartLink>
      <Value x={37.5} y={245} name="Steam pressure">
        {`${snapshot.steamPressure.toFixed(1)} bar`}
      </Value>
      <Value x={37.5} y={305} name="Level" label="Steam generator level">
        {`${snapshot.steamGeneratorLevel.toFixed(1)} %`}
      </Value>
      <PartLamp part="steamGenerator" name="Steam generators" x={142} y={165} alarms={alarms} />
      {/* Below the steam line out of the steam generators and between the two feedwater lines, as it sums them */}
      <Value x={212.5} y={135} name="Steam flow">
        {`${snapshot.steamFlow.toFixed(0)} kg/s`}
      </Value>
      <Value x={212.5} y={528} name="Feedwater flow">
        {`${snapshot.feedwaterFlow.toFixed(0)} kg/s`}
      </Value>
      <Value x={200} y={245} name="Reactor power">
        {formatReactorPower(snapshot.power)}
      </Value>

      <PartLink page="steam-generation" name={`Steam safety valve: ${state(safetyOpen)}`}>
        <Valve x={270} y={20} open={safetyOpen} />
        <text className="name start" x={320} y={25}>
          Steam safety valve
        </text>
      </PartLink>
      <PartLink page="steam-generation" name={`Steam relief valve: ${state(reliefOpen)}`}>
        <Valve x={270} y={60} open={reliefOpen} />
        <text className="name start" x={320} y={65}>
          Steam relief valve
        </text>
      </PartLink>

      <PartLink page="steam-generation" name={`Isolation valve: ${state(isolationOpen)}`}>
        <Valve x={460} y={100} open={isolationOpen} />
        <Name x={460} y={132} lines={["Isolation valve"]} />
      </PartLink>
      <PartLink page="turbine" name={`Turbine valve: ${state(snapshot.turbineValveOpening > 0)}`}>
        <Valve x={695} y={100} open={snapshot.turbineValveOpening > 0} />
      </PartLink>
      <Value x={637.5} y={135} name="Turbine valve">
        {`${formatFixed(snapshot.turbineValveOpening, 1)} %`}
      </Value>
      <PartLink page="turbine" name="High pressure turbine">
        <path className="body" d="M760 80 L850 60 V140 L760 120 Z" />
        <Name x={805} y={18} lines={["High pressure", "turbine"]} />
      </PartLink>
      <PartLink page="turbine" name="Moisture separator">
        <rect className="body" x={775} y={172} width={110} height={76} rx={6} />
        <Name x={830} y={190} lines={["Separator"]} />
      </PartLink>
      <Value x={782.5} y={214} width={95} name="Outlet" label="Separator outlet temperature">
        {degrees(separated)}
      </Value>
      <Arrow d="M775 174 H752" />
      <text className="name small end" x={748} y={178}>
        to deaerator
      </text>
      <PartLink page="turbine" name="Reheater">
        <rect className="body" x={905} y={172} width={110} height={76} rx={6} />
        <Name x={960} y={190} lines={["Reheater"]} />
      </PartLink>
      <Value x={912.5} y={214} width={95} name="Outlet" label="Reheater outlet temperature">
        {degrees(reheated)}
      </Value>
      <PartLink page="turbine" name={`Reheater steam valve: ${state(snapshot.reheaterSteam)}`}>
        <Valve x={724} y={268} open={snapshot.reheaterSteam} />
        <Name x={724} y={250} lines={["Reheater steam"]} className="name small" />
      </PartLink>

      <PartLink page="turbine" name="Low pressure turbine">
        <path className="body" d="M1000 70 L1065 90 L1130 70 V130 L1065 110 L1000 130 Z" />
        <Name x={1065} y={18} lines={["Low pressure", "turbine"]} />
      </PartLink>
      {/* Under the low pressure turbine, right of the pipe down to the condenser */}
      <Value x={1082.5} y={160} name="Turbine speed">
        {formatTurbineSpeed(snapshot.rotorSpeed)}
      </Value>
      <StateLamp
        name="Turbine trip"
        x={1082.5}
        y={208}
        lit={snapshot.turbineTripped}
        state={["Tripped", "Reset"]}
      />
      {/* One lamp for both turbines and what serves them */}
      <PartLamp part="turbine" name="Turbine" x={1135} y={62} alarms={alarms} />
      <PartLink page="generator" name="Generator">
        <rect className="body" x={1170} y={62} width={140} height={76} rx={30} />
        <Name x={1240} y={105} lines={["Generator"]} />
      </PartLink>
      {/* Above the generator, and beside it above the grid */}
      <Value x={1182.5} y={24} name="Turbine load">
        {`${formatFixed(snapshot.turbineLoad, 1)} %`}
      </Value>
      <Value x={1314.5} y={24} name="Electrical output">
        {`${snapshot.electricalOutput.toFixed(0)} MWe`}
      </Value>
      {/* Right of the turbine speed and above the pumps */}
      <StateLamp
        name="Generator breaker"
        x={1212.5}
        y={160}
        lit={snapshot.breakerClosed}
        state={["Closed", "Open"]}
      />
      <path className="body" d="M1360 80 L1385 100 L1360 120 Z" />
      <Name x={1380} y={140} lines={["Grid"]} />

      <PartLink page="steam-generation" name={`Bypass valve: ${state(bypassOpen)}`}>
        <Valve x={600} y={220} open={bypassOpen} upright />
      </PartLink>
      <PartLamp part="bypass" name="Bypass valve" x={570} y={220} alarms={alarms} />
      <Value x={625} y={202} name="Bypass valve">
        {`${snapshot.bypassOpening.toFixed(0)} %`}
      </Value>

      <PartLink page="secondary" name="Condenser">
        <rect className="body" x={1010} y={245} width={180} height={100} rx={8} />
        <Name x={1100} y={268} lines={["Condenser"]} />
      </PartLink>
      <Value x={1042.5} y={303} name="Pressure" label="Condenser pressure">
        {`${snapshot.condenserPressure.toFixed(0)} mbar`}
      </Value>
      <PartLamp part="condenser" name="Condenser" x={1170} y={263} alarms={alarms} />

      {pumpSets.map(({ name, pump, y, pumps, to }) => (
        <g key={name}>
          <PartLink page="secondary" name={name}>
            <rect className="body" x={1278} y={y} width={160} height={52} rx={8} />
            <Name x={1358} y={y + 17} lines={[name]} className="name small" />
          </PartLink>
          {pumps.map((running, index) => (
            <PartLink
              key={index}
              page="secondary"
              name={`${pump} ${index + 1}: ${running ? "running" : "off"}`}
            >
              <Pump
                x={1358 + (index - (pumps.length - 1) / 2) * 40}
                y={y + 35}
                r={12}
                running={running}
                to={to}
              />
            </PartLink>
          ))}
        </g>
      ))}

      <PartLink page="secondary" name="Hotwell">
        <rect className="body" x={1030} y={385} width={140} height={90} rx={8} />
        <Name x={1100} y={405} lines={["Hotwell"]} />
      </PartLink>
      <Value x={1042.5} y={437} name="Level" label="Hotwell level">
        {`${snapshot.hotwellLevel.toFixed(1)} %`}
      </Value>
      <PartLamp part="hotwell" name="Hotwell" x={1155} y={400} alarms={alarms} />

      <PartLink page="secondary" name="Deaerator">
        <rect className="body" x={585} y={335} width={140} height={140} rx={50} />
        <Name x={642} y={361} lines={["Deaerator"]} />
      </PartLink>
      <Value x={597.5} y={385} name="Temperature" label="Deaerator temperature">
        {`${snapshot.deaeratorTemperature.toFixed(1)} °C`}
      </Value>
      <Value x={597.5} y={430} name="Level" label="Deaerator level">
        {`${snapshot.deaeratorLevel.toFixed(1)} %`}
      </Value>
      <PartLamp part="deaerator" name="Deaerator" x={697} y={355} alarms={alarms} />
      <PartLink page="secondary" name={`Deaerator valve: ${state(deaeratorOpen)}`}>
        <Valve x={763} y={430} open={deaeratorOpen} />
        <Name x={763} y={462} lines={["Deaerator", "valve"]} />
      </PartLink>
      <Arrow d="M660 312 V335" />
      <text className="name small start" x={668} y={325}>
        from HP turbine
      </text>

      <PartLink page="secondary" name="High pressure heater">
        <rect className="body" x={335} y={466} width={130} height={76} rx={8} />
        <Name x={400} y={482} lines={["High pressure", "heater"]} className="name small" />
      </PartLink>
      <Value x={350} y={510} width={100} label="High pressure heater outlet temperature">
        {`${snapshot.feedwaterTemperature.toFixed(1)} °C`}
      </Value>
      <Arrow d="M355 443 V466" />
      <text className="name small start" x={363} y={457}>
        from HP turbine
      </text>

      <PartLink page="secondary" name="Low pressure heater">
        <rect className="body" x={808} y={405} width={98} height={76} rx={8} />
        <Name x={857} y={421} lines={["Low pressure", "heater"]} className="name small" />
      </PartLink>
      <Value x={812} y={449} width={90} label="Low pressure heater outlet temperature">
        {`${snapshot.lowPressureHeaterTemperature.toFixed(1)} °C`}
      </Value>
      <Arrow d="M820 382 V405" />
      <text className="name small start" x={828} y={394}>
        from LP turbine
      </text>

      <PartLink
        page="steam-generation"
        name={`Feedwater valve: ${state(snapshot.feedwaterValveOpening > 0)}`}
      >
        <Valve x={270} y={494} open={snapshot.feedwaterValveOpening > 0} />
      </PartLink>
      <Value x={212.5} y={425} name="Feedwater valve">
        {`${snapshot.feedwaterValveOpening.toFixed(1)} %`}
      </Value>

      {/* The condensate pumps, on the feedwater line */}
      <Name x={955} y={460} lines={["Condensate", "pumps"]} />
      {snapshot.condensatePumps.map((running, pump) => (
        <PartLink
          key={pump}
          page="secondary"
          name={`Condensate pump ${pump + 1}: ${running ? "running" : "off"}`}
        >
          <Pump x={955 + (pump - 1) * 30} y={430} r={12} running={running} to="left" />
        </PartLink>
      ))}

      {/* The feed pumps, on the feedwater line, and the start-up feed pump on its own */}
      <Name x={515} y={469} lines={["Feed pumps"]} />
      <PartLamp part="feedPumps" name="Feed pumps" x={578} y={464} alarms={alarms} />
      {snapshot.feedPumps.map((running, pump) => (
        <PartLink key={pump} page="secondary" name={`Feed pump ${pump + 1}: ${running ? "running" : "off"}`}>
          <Pump x={515 + (pump - 0.5) * 30} y={494} r={12} running={running} to="left" />
        </PartLink>
      ))}
      <Name x={545} y={540} lines={["Start-up feed pump"]} />
      <PartLink page="steam-generation" name={`Start-up feed pump: ${startUpFeed}`}>
        <Pump x={545} y={562} r={12} running={snapshot.startUpFeedPump} to="left" />
      </PartLink>

      <PartLink page="secondary" name="Storage tank">
        <rect className="body" x={1290} y={395} width={140} height={90} rx={8} />
        <Name x={1360} y={415} lines={["Storage tank"]} />
      </PartLink>
      <Value x={1302.5} y={447} name="Content" label="Storage tank content">
        {`${snapshot.tankContent.toFixed(0)} m³`}
      </Value>

      {hotwellValves.map(({ name, y, nameY, open }) => (
        <PartLink key={name} page="secondary" name={`${name} valve: ${state(open)}`}>
          <Valve x={1230} y={y} open={open} />
          <Name x={1230} y={nameY} lines={[name]} />
        </PartLink>
      ))}
    </Diagram>
  )
}

// An extraction or a drain: a short line with its head where it goes
function Arrow({ d }: { d: string }) {
  return <path className="pipe branch" d={d} markerEnd="url(#arrow)" />
}
