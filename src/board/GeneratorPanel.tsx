/**
 * The page Generator (ADR 0022) in two rows of plates on a grid of thirds, a component per plate. Above, the
 * synchroscope, the speed trim and the generator breaker; below, the reference temperature over two thirds and the turbine
 * load in the third column.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { GeneratorBreakerPlate } from "./GeneratorBreakerPlate.tsx"
import { ReferenceTemperaturePlate } from "./ReferenceTemperaturePlate.tsx"
import { SpeedTrimPlate } from "./SpeedTrimPlate.tsx"
import { SynchroscopePlate } from "./SynchroscopePlate.tsx"
import { TurbineLoadPlate } from "./TurbineLoadPlate.tsx"

type Props = { snapshot: Snapshot; send: (command: Command) => void }

export function GeneratorPanel({ snapshot, send }: Props) {
  return (
    <div className="generator-page">
      <div className="generator-row synchronising">
        <SynchroscopePlate snapshot={snapshot} />
        <SpeedTrimPlate snapshot={snapshot} send={send} />
        <GeneratorBreakerPlate snapshot={snapshot} send={send} />
      </div>
      <div className="generator-row loading">
        <ReferenceTemperaturePlate snapshot={snapshot} />
        <TurbineLoadPlate snapshot={snapshot} send={send} />
      </div>
    </div>
  )
}
