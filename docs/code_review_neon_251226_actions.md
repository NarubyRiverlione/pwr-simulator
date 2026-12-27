# Code Quality Review — Actionable Work Points

25 December 2026

Action items derived from [code_review_neon_251226.md](code_review_neon_251226.md), ordered by priority and timing.

---

## Before or during M2.1 (High leverage, small scope)

### 1. Remove `live()` and pass narrow parameters in `src/engine/engine.ts`

- **Files**: `src/engine/engine.ts`, `src/engine/rods/drive.ts` (and its tests)
- **Change**:
  - Change `rods.step`, `rods.move`, and `rods.blocks` to take `coolantAverage: number` (or `{ coolantAverage: number }`) instead of `PlantState`.
  - Pass `{ rods: rods.positions(), coolantAverage: primary.coolant(), fuel: primary.fuel(), boron: boron.concentration() }` directly to `core.step`.
  - Delete `live()` from `src/engine/engine.ts`.
- **Done when**: No partially-stale `PlantState` object is constructed anywhere in `engine.ts`, and all tests pass.

### 2. Remove vestigial `src/engine/alarms.ts` and `PrimaryReadout.alarms`

- **Files**: `src/engine/alarms.ts`, `src/engine/primary.ts`, `src/engine/protection/alarms.ts`, `src/engine/protection/protection.ts`, `src/engine/index.ts`
- **Timing**: Good to bundle with M2.1 (#79), which already renames the pressurizer valve alarm and adds steam valve alarms (ADR 0013).
- **Change**:
  - Drop `alarms` from `PrimaryReadout`.
  - Have `primary.valveOpen()` return `pressurizer.readout().reliefValvesOpen || pressurizer.readout().safetyValvesOpen` directly.
  - Move the pressurizer valve alarm ID constant into `src/engine/protection/alarms.ts` and delete `src/engine/alarms.ts`.
- **Done when**: Only `protection/` creates or holds `Alarm` objects.

### 3. Split `src/board/board.css` before adding the M2.1 secondary panel

- **Files**: `src/board/board.css`, `src/board/Board.tsx` (or per-component imports)
- **Change**:
  - Split the 1,099-line global stylesheet by subsystem/concern (e.g., `base.css`, `header.css`, `gauges.css`, `overview.css`, `reactor.css`, `primary.css`), or adopt CSS Modules for new panels starting with the M2.1 secondary panel.
- **Done when**: Visual layout is unchanged at 1920 px and 1280 px, and new panels no longer append to one monolithic file.

---

## Next Cleanup Pass (Reliability & Complexity)

### 4. Refactor `src/engine/rods/drive.ts` (expands #70)

- **Files**: `src/engine/rods/drive.ts`, new helper modules under `src/engine/rods/` (e.g., `lever.ts`, `stepper.ts`), `src/engine/rods/rods.test.ts`
- **Change**:
  - Separate the lever/latch/`pull` + tap-queue state machine from whole-step rounding/movement (`midStep`, `heading`, `finish`, `driveGroup`) and withdrawal block evaluation.
  - Tighten `RodSelection` from `string` to `"sequence" | Bank | GroupName` (keeping runtime validation in `isSelection` for untrusted command input).
- **Done when**: Every method in `src/engine/rods/` passes `pnpm crap` (CRAP ≤ 6) with zero behaviour changes across unit, golden, and edge tests.

### 5. Harden `settle()` in `src/engine/pressurizer.ts`

- **Files**: `src/engine/pressurizer.ts`, `src/engine/pressurizer.test.ts`
- **Change**:
  - Guard against `Math.abs(slope) < 1e-9` or `vessel.waterTemperature === last.waterTemperature` in the secant loop.
  - Clamp trial temperatures to the saturation table bounds (`20 °C`–`370 °C`) and fall back to bounded bisection if secant stalls or leaves the interval.
  - Add a unit test driving the pressurizer near the saturation table limits to confirm no `NaN`/`Infinity`.
- **Done when**: `settle()` is guaranteed finite even at extreme temperatures.

### 6. Remove global mutable cache in `src/engine/core/reactivity.ts`

- **Files**: `src/engine/core/reactivity.ts`, `src/engine/core/core.ts` (if local caching is desired)
- **Change**:
  - Delete module-level `let last` in `reactivity.ts` so `rodWorth()` is strictly pure.
  - Benchmark `pnpm test`; if measurable, cache inside `createCore` per engine instance rather than at module scope.
- **Done when**: `src/engine/core/reactivity.ts` has no mutable module-level state.

---

## Opportunistic / Low Priority

### 7. Reduce snapshot cloning overhead & consider log bounds (`src/engine/engine.ts`)

- **Files**: `src/engine/engine.ts`, `src/engine/engine.test.ts`
- **Change**:
  - Replace `structuredClone` in `snapshot()` with targeted shallow copies of the few nested arrays/objects (`rods`, `pumps`, `energy`, `alarms`, `log`), keeping the immutability test passing.
  - Decide whether long browser sessions should cap or virtualize the rendered event log in `src/board/Board.tsx`.
- **Done when**: Snapshot immutability tests still pass and multi-hour scenario runs benchmark faster.

### 8. Decide on `noUncheckedIndexedAccess` and clean up `as` casts

- **Files**: `tsconfig.app.json`, `tsconfig.node.json`, `src/engine/saturation.ts`, `src/engine/core/reactivity.ts`, `src/engine/rods/drive.ts`, `sim/report-data.ts`
- **Change**:
  - Either enable `noUncheckedIndexedAccess: true` in both tsconfigs (making the defensive indexing consistent project-wide) or remove redundant `as number` / `as SaturationPoint` / `as Sample` assertions.
- **Done when**: Type-check policy and indexing style match across the repo.

### 9. Minor React/UI cleanups

- **Files**: `src/board/ReactorPanel.tsx`, `src/board/useHorn.ts`, `src/board/Board.tsx`, `src/board/Scale.tsx`
- **Change**:
  - Pass explicit props instead of `{...snapshot}` spreads in `ReactorPanel.tsx` as `Snapshot` grows in Epics 2–3.
  - Reuse a lazily created `AudioContext` (or resume if suspended) in `useHorn.ts` instead of creating/closing a context per alarm transition.
  - Replace `key={index}` in `Board.tsx` (event log) and `Scale.tsx` (gauge bands) with stable keys (`${entry.time}-${index}` and `${limit.level}-${limit.side}-${limit.at}`).
- **Done when**: `pnpm test:ui` and `pnpm lint:ci` pass.
