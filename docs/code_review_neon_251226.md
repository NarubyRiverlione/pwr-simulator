# Code Quality Review — Findings

25 December 2026

## Overall Verdict

**Exceptionally clean, well-architected codebase — well above typical TypeScript/React projects.**

- **Tests & coverage**: 51 test files, **766 tests passing**, **99.95% statements / 99.16% branches / 99.84% functions / 100% lines**.
- **Architecture**: Clean unidirectional layering (`src/board → src/engine`, `sim → src/engine`), **zero dependency cycles**, **zero layering violations**, enforced by a Biome `noRestrictedImports` rule (ADR 0001).
- **Tooling**: Strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) + strict Biome ruleset (including type-checked nursery rules and `useReactCompiler`).
- **Complexity (CRAP)**: Out of **337 methods**, **332 pass** the CRAP ≤ 6 threshold. All 5 failures live in a single file (`src/engine/rods/drive.ts`).

---

## Strengths

- **Command/Snapshot boundary (`src/engine/engine.ts`, `src/useSimulation.ts`)**: The engine is completely headless, deterministic at 0.1 s fixed steps across 1×–300× playback, and validated end-to-end by headless golden/edge scenarios (`sim/scenario.ts`) that assert finiteness, physical bounds, energy balance closure (within 1%), and playback-speed invariance.
- **Single source of truth for protections (`src/engine/protection/limits.ts`)**: Alarms, scrams, and gauge coloured bands all read from one `LIMITS` table so the UI can never drift from engine setpoints.
- **Readable, disciplined style**: Short focused modules (most under 180 lines), consistent file-level doc comments, explicit `(A)` markers on assumed constants, and thorough accessibility (`aria-pressed`, `aria-label`, `role="img"`, keyboard handling, `fieldset`/`legend`).

---

## Findings

### High priority

#### 1. Concentrated complexity in `src/engine/rods/drive.ts`

- **Evidence**: Ranked #1 risk hotspot by graph complexity (81, >2× `engine.ts`), and contains **all 5 methods failing CRAP ≤ 6**: `driveLever` (10), `driveGroup` (7), `advance` (7), `hold` (7), and `move` (7).
- **Why it matters**: `createRodDrive` is a 364-line closure sharing 9 mutable variables across 5 distinct responsibilities (lever/latch/`pull` state machine, tap queue, withdrawal blocks, whole-step/mid-step rounding, and scram drop). Recent bugs #71 and #73 were both subtle interactions between `lever`, `latching`, and `pull`.

#### 2. Partially stale `PlantState` built by `live()` in `src/engine/engine.ts:169–175`

- **Evidence**:

  ```ts
  const live = (): PlantState => ({
    ...plant,
    coolantAverage: primary.coolant(),
    fuel: primary.fuel(),
    pressure: primary.pressure(),
    boron: boron.concentration(),
  })
  ```

  `plant` is the **initial preset**. In `live()`, `rods`, `power`, `decayHeat`, `pumps`, `hotLeg`, `coldLeg`, `alarms`, and `blockedScrams` are all stale initial values. It only works today because `rods` only reads `coolantAverage`, and `core.step` overwrites `rods: rods.positions()`.
- **Why it matters**: Latent bug trap as Epic 2/3 grows — any new check in `rods` reading `plant.pressure`, `plant.pumps`, or `plant.rods` from that parameter could silently read preset-start values. It also allocates a full spread object 3× per step.

---

### Medium priority

#### 3. Unguarded secant solver in `src/engine/pressurizer.ts:109–119`

- **Evidence**: `settle()` divides by `slope = (vessel.energy - last.energy) / (vessel.waterTemperature - last.waterTemperature)` with no check for `slope === 0` (or `Math.abs(slope) < eps`) and no guard if it hits the 20-iteration cap.
- **Why it matters**: `atTemperature()` in `src/engine/saturation.ts` clamps silently at 20 °C and 370 °C. If a transient ever drives `waterTemperature` past a table boundary, two consecutive evaluations return identical energy → `slope === 0` → `NaN`/`Infinity` propagates into the pressurizer state.

#### 4. Module-global mutable cache in `src/engine/core/reactivity.ts:57–67`

- **Evidence**: `let last: { rods, worth } | undefined` caches `rodWorth(rods)` globally by reference equality (`last?.rods === rods`).
- **Why it matters**: Makes a physics helper silently impure — mutating a `rods` object in a test returns a stale worth, and interleaved engine runs (like speed comparisons in `sim/scenario.ts`) thrash the shared cache. Computing `rodWorth` is only 15 arithmetic operations.

#### 5. Snapshot cloning cost & unbounded event log in `src/engine/engine.ts:118, 355–377`

- **Evidence**: `engine.snapshot()` runs `structuredClone(...)` on the whole plant state and `log.map(entry => ({ ...entry }))` on every call (10 Hz in the browser, 1 Hz in `sim/scenario.ts`). `record()` also copies `log` on every entry and never caps it.
- **Why it matters**: In long sessions (hours at 300× playback) or expanding Epic 2/3 golden runs (the test suite is already ~77 s), snapshot overhead scales linearly with log length and state size.

#### 6. Single 1,099-line global stylesheet (`src/board/board.css`)

- **Evidence**: One flat CSS file handles layout, gauges, knobs, SVG mimic, header, annunciator, reference cards, and responsive breakpoints at 1600 px / 1280 px.
- **Why it matters**: Epic 2 (secondary loop, condenser, feedwater) and Epic 3 (turbine, generator, electrical) will roughly double the board panels. A monolithic global stylesheet gets brittle for selector specificity, z-index layering, and concurrent ticket work.

---

### Low priority / Cleanups

#### 7. Vestigial `src/engine/alarms.ts` & overwritten `PrimaryReadout.alarms`

- `activeAlarms()` builds fake `[{ id: VALVE_ALARM, state: "new" }]` objects for `PrimaryReadout.alarms`, which `engine.snapshot()` immediately overwrites with `protection.snapshot(readings())`. `primary.valveOpen()` only checks `activeAlarms(...).length > 0`.

#### 8. Weak typing on `RodSelection` (`src/engine/rods/drive.ts:27`)

- `export type RodSelection = string`, whereas `Bank`, `ScramId`, `AlarmId`, and `PresetId` are all tight unions.

#### 9. Redundant `as` type assertions across `src/engine/` and `sim/`

- Numerous `as number`, `as SaturationPoint`, and `as Sample` casts appear in `saturation.ts`, `reactivity.ts`, `drive.ts`, and `sim/report-data.ts`, even though `noUncheckedIndexedAccess` is not enabled in `tsconfig.app.json` or `tsconfig.node.json`.

#### 10. Minor React/UI notes

- `src/board/ReactorPanel.tsx`: spreads `{...snapshot}` onto 5 child components, making each child's data dependencies less obvious as `Snapshot` grows in Epics 2–3.
- `src/board/useHorn.ts`: creates and closes a new `AudioContext` every time `sounding` flips true.
- `src/board/Board.tsx` and `src/board/Scale.tsx`: use `key={index}` on log items and gauge bands.

#### 11. Test runtime (~77 s for `pnpm test`)

- Driven by multi-hour golden/edge runs across multiple playback speeds. Worth keeping `test:unit` / `test:ui` fast for inner-loop work and monitoring golden-run wall time as M2.5 and Epic 3 scenarios are added.
