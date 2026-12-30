/**
 * The page Generator (ADR 0022) in two rows of plates on a grid of thirds, a component per plate. Above, the generator
 * breaker in the third column; below, the turbine load in the third column. The other places of the grid are for the
 * plates of synchronising and of the reference temperature.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { GeneratorBreakerPlate } from "./GeneratorBreakerPlate.tsx"
import { TurbineLoadPlate } from "./TurbineLoadPlate.tsx"

type Props = { snapshot: Snapshot; send: (command: Command) => void }

export function GeneratorPanel({ snapshot, send }: Props) {
  return (
    <div className="generator-page">
      <div className="generator-row synchronising">
        <GeneratorBreakerPlate snapshot={snapshot} send={send} />
      </div>
      <div className="generator-row loading">
        <TurbineLoadPlate snapshot={snapshot} send={send} />
      </div>
    </div>
  )
}
