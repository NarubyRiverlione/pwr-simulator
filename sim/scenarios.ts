/**
 * The named golden and edge scenarios, each written once: the tests run them and check what happens, and
 * `pnpm sim <name>` draws them (ADR 0009). Where steam is made the operator also holds the level of the steam
 * generators (ADR 0015), but for the scenarios in which the feedwater is lost. Every scripted operator takes the
 * feedwater valve and the start-up flow from level control first; a scenario without an operator leaves it in automatic (ADR 0016).
 */
import {
  leaveValveOpen,
  approach,
  approachByDilution,
  byHand,
  coolDown,
  coolDownOnRelief,
  diluteShutDown,
  heatUp,
  heatUpWithoutVacuum,
  holding,
  holdLevelAfterLeaving,
  loseAndRestorePressureControl,
  drainCondensate,
  loseCoolingWater,
  losePump,
  lowerSetpoint,
  openBypassFar,
  pullVacuum,
  raise,
  raiseOnNaturalCirculation,
  raisePastBypass,
  raiseToHandOver,
  scramAndRestart,
  shutBypass,
  startPumps,
  stopCondensatePumps,
  stopFeedPumps,
  startUp,
  swapPreset,
  takeMoreSteam,
  tripAllPumps,
  withdrawCold,
  withdrawContinuously,
} from "./operators.ts"
import type { Scenario } from "./scenario.ts"

export type NamedScenario = Scenario & { readonly name: string; readonly description: string }

const HOUR = 3600

// Long enough to reach about 30 % and hold it
export const SCRAM_AT = 3 * HOUR
// The operator resets as soon as the rods are in, and waits for the decay heat check before pulling again
export const RESTART_AFTER = HOUR
const END_AFTER = RESTART_AFTER + 0.75 * HOUR
// About 30 % comes after about 15 h from cold, and is then held for an hour
export const START_UP_SECONDS = 16 * HOUR
// The shorter run that compares the playback speeds starts hot: through approach and raise to about 30 %
export const SHORT_START_UP_SECONDS = 1.5 * HOUR
// Plant time at which pressure control is switched on again
export const RESTORE_AT = HOUR
// The shorter run that compares the playback speeds: long enough for the pressure to sag below the pump limit
export const SHORT_RESTORE_AT = 1200
// Plant time at which pump 1 is lost
export const PUMP_LOST_AT = HOUR
// Plant time at which the bypass is shut by hand, at about 30 %
export const BYPASS_SHUT_AT = HOUR
// Plant time at which the first cooling water pump is lost, at about 30 %
export const COOLING_LOST_AT = HOUR
// Below 177 °C after about two hours and twenty minutes, and then some forty minutes on residual heat removal
export const COOL_DOWN_SECONDS = 3 * HOUR

// Below 177 °C after about four hours and ten minutes, and then some fifty minutes on residual heat removal
export const RELIEF_COOL_DOWN_SECONDS = 5 * HOUR

// The steam relief valve opens after about an hour and a quarter; then some twenty minutes to settle
export const PAST_BYPASS_SECONDS = 6000

// About 10 % comes after some twenty minutes, and is then held
export const HAND_OVER_SECONDS = HOUR / 2

const named = (name: string, description: string, scenario: Scenario): NamedScenario => ({
  name,
  description,
  ...scenario,
})

export const SCENARIOS = {
  "hold-cold-shutdown": named("hold-cold-shutdown", "Golden: hold cold shutdown for 1 hour", {
    preset: "cold-shutdown",
    seconds: HOUR,
  }),
  "hold-hot-standby": named("hold-hot-standby", "Golden: hold hot standby for 1 hour", {
    preset: "hot-standby",
    seconds: HOUR,
  }),
  "hold-critical": named("hold-critical", "Golden: hold critical for 1 hour", {
    preset: "critical",
    seconds: HOUR,
  }),
  "hold-power-1": named("hold-power-1", "Golden: hold 1 % power for 1 hour", {
    preset: "power-1",
    seconds: HOUR,
  }),
  "hold-power-10": named("hold-power-10", "Golden: hold 10 % power for 1 hour", {
    preset: "power-10",
    seconds: HOUR,
  }),
  "hold-power-100": named("hold-power-100", "Golden: hold 100 % power for 1 hour", {
    preset: "power-100",
    seconds: HOUR,
  }),
  "heat-up": named("heat-up", "Golden: heat up from cold shutdown to hot standby on pump heat", {
    preset: "cold-shutdown",
    seconds: 15 * HOUR,
    operate: holding(heatUp),
  }),
  "pull-vacuum": named("pull-vacuum", "Golden: pull the vacuum from cold", {
    preset: "cold-shutdown",
    seconds: 1.5 * HOUR,
    operate: holding(pullVacuum),
  }),
  "approach-to-critical": named("approach-to-critical", "Golden: approach to critical from hot standby", {
    preset: "hot-standby",
    seconds: 2700,
    operate: holding(approach),
  }),
  "dilute-to-critical": named("dilute-to-critical", "Golden: approach to critical by dilution", {
    preset: "hot-standby",
    seconds: 4200,
    operate: holding(approachByDilution),
  }),
  "raise-power": named("raise-power", "Golden: raise power from critical to about 30 %", {
    preset: "critical",
    seconds: HOUR,
    operate: holding(raise),
  }),
  "scram-restart": named("scram-restart", "Golden: 3 hours to about 30 %, scram and restart", {
    preset: "critical",
    seconds: SCRAM_AT + END_AFTER,
    operate: holding(scramAndRestart(SCRAM_AT, RESTART_AFTER)),
  }),
  "start-up": named("start-up", "Golden: cold shutdown to about 30 % in one session", {
    preset: "cold-shutdown",
    seconds: START_UP_SECONDS,
    operate: holding(startUp),
    compareSpeeds: false,
  }),
  "start-up-short": named("start-up-short", "Golden: hot standby to about 30 % with the start-up operator", {
    preset: "hot-standby",
    seconds: SHORT_START_UP_SECONDS,
    operate: holding(startUp),
  }),
  "steam-by-hand": named("steam-by-hand", "Golden: 3 % more steam taken by hand at 10 %", {
    preset: "power-10",
    seconds: HOUR,
    operate: holding(takeMoreSteam),
  }),
  "level-by-hand": named("level-by-hand", "Golden: the level held by hand at 10 % for an hour", {
    preset: "power-10",
    seconds: HOUR,
    operate: holdLevelAfterLeaving,
  }),
  "feed-hand-over": named(
    "feed-hand-over",
    "Golden: from 1 % to 10 %, handed over from the start-up feed pump to the feed pumps",
    { preset: "power-1", seconds: HAND_OVER_SECONDS, operate: holding(raiseToHandOver) },
  ),
  "lower-setpoint": named("lower-setpoint", "Golden: bypass setpoint lowered with the reactor shut down", {
    preset: "hot-standby",
    seconds: HOUR,
    operate: holding(lowerSetpoint),
  }),
  "cool-down": named(
    "cool-down",
    "Golden: cool down with the override until residual heat removal takes over",
    {
      preset: "hot-standby",
      seconds: COOL_DOWN_SECONDS,
      operate: holding(coolDown),
      compareSpeeds: false,
    },
  ),
  "cool-down-short": named("cool-down-short", "Golden: the first 20 minutes of the cooldown", {
    preset: "hot-standby",
    seconds: 1200,
    operate: holding(coolDown),
  }),
  "relief-cool-down": named(
    "relief-cool-down",
    "Golden: cool down on the steam relief valves without a condenser",
    {
      preset: "hot-standby",
      seconds: RELIEF_COOL_DOWN_SECONDS,
      operate: holding(coolDownOnRelief),
      compareSpeeds: false,
    },
  ),
  "relief-cool-down-short": named(
    "relief-cool-down-short",
    "Golden: the first half hour of the cooldown on the steam relief valves",
    { preset: "hot-standby", seconds: 1800, operate: holding(coolDownOnRelief) },
  ),
  "bypass-shut-off": named("bypass-shut-off", "Edge: the bypass opened far at 10 % until it shuts off", {
    preset: "power-10",
    seconds: HOUR,
    operate: holding(openBypassFar),
  }),
  "heat-up-no-vacuum": named("heat-up-no-vacuum", "Edge: heat up without a vacuum", {
    preset: "cold-shutdown",
    seconds: 15 * HOUR,
    operate: holding(heatUpWithoutVacuum),
    compareSpeeds: false,
  }),
  "cold-withdrawal": named("cold-withdrawal", "Edge: rod withdrawal tried while cold", {
    preset: "cold-shutdown",
    seconds: 60,
    operate: byHand(withdrawCold),
  }),
  "continuous-withdrawal": named("continuous-withdrawal", "Edge: rods withdrawn until block and scram", {
    preset: "hot-standby",
    seconds: 2100,
    operate: holding(withdrawContinuously),
  }),
  "preset-changes": named("preset-changes", "Edge: another preset loaded during a run", {
    preset: "cold-shutdown",
    seconds: 600,
    operate: holding(swapPreset),
  }),
  "pressure-control-off": named("pressure-control-off", "Edge: pressure control switched off and on", {
    preset: "cold-shutdown",
    seconds: 2 * HOUR,
    operate: byHand(loseAndRestorePressureControl(RESTORE_AT)),
    compareSpeeds: false,
  }),
  "pressure-control-off-short": named(
    "pressure-control-off-short",
    "Edge: pressure control off for 20 minutes and on",
    {
      preset: "cold-shutdown",
      seconds: SHORT_RESTORE_AT + 1800,
      operate: byHand(loseAndRestorePressureControl(SHORT_RESTORE_AT)),
    },
  ),
  "pump-start": named("pump-start", "Edge: all pumps started from cold shutdown", {
    preset: "cold-shutdown",
    seconds: HOUR,
    operate: byHand(startPumps),
  }),
  "dilution-rods-in": named("dilution-rods-in", "Edge: dilution with all rods in until the alarm", {
    preset: "hot-standby",
    seconds: 3 * HOUR,
    operate: holding(diluteShutDown(60_000)),
    compareSpeeds: false,
  }),
  "scram-bypass-shut": named("scram-bypass-shut", "Edge: scram at about 30 % with the bypass shut", {
    preset: "critical",
    seconds: BYPASS_SHUT_AT + 900,
    operate: holding(shutBypass(BYPASS_SHUT_AT, true)),
  }),
  "bypass-shut": named("bypass-shut", "Edge: the bypass shut by hand at about 30 %", {
    preset: "critical",
    seconds: BYPASS_SHUT_AT + 900,
    operate: holding(shutBypass(BYPASS_SHUT_AT, false)),
  }),
  "bypass-limit": named("bypass-limit", "Edge: power raised past what the bypass takes", {
    preset: "critical",
    seconds: PAST_BYPASS_SECONDS,
    operate: holding(raisePastBypass),
  }),
  "cooling-water-lost": named(
    "cooling-water-lost",
    "Edge: the cooling water pumps lost one by one at about 30 %",
    {
      preset: "critical",
      seconds: COOLING_LOST_AT + 1260,
      operate: holding(loseCoolingWater(COOLING_LOST_AT)),
    },
  ),
  "condensate-runs-out": named("condensate-runs-out", "Edge: the hotwell and the storage tank run empty", {
    preset: "power-10",
    // Hotwell and deaerator empty after about two hours and twenty minutes; the level then scrams the reactor, and the
    // steam generators boil down on until the session ends, dry
    seconds: 9300,
    operate: holding(drainCondensate),
  }),
  "condensate-pumps-stopped": named(
    "condensate-pumps-stopped",
    "Edge: the condensate pumps stopped at 10 % power",
    {
      preset: "power-10",
      // The deaerator trips the feed pumps after about 20 minutes, and the level scrams the reactor after that
      seconds: 1800,
      operate: byHand(stopCondensatePumps),
    },
  ),
  "feed-pumps-stopped": named(
    "feed-pumps-stopped",
    "Edge: the feed pumps stopped at 10 % power, the start-up feed pump off",
    {
      preset: "power-10",
      // The level scrams the reactor after about 5 minutes, and decay heat takes two hours more to boil them dry
      seconds: 8100,
      operate: byHand(stopFeedPumps),
    },
  ),
  "feedwater-left-open": named(
    "feedwater-left-open",
    "Edge: the feedwater valve left open by hand at 10 % power",
    {
      preset: "power-10",
      // The level trips the pumps after about 3 minutes
      seconds: 420,
      operate: byHand(leaveValveOpen),
    },
  ),
  "pump-lost": named("pump-lost", "Edge: a pump lost at power", {
    preset: "critical",
    seconds: PUMP_LOST_AT + 900,
    operate: holding(losePump(PUMP_LOST_AT)),
  }),
  "low-flow-delta-t": named("low-flow-delta-t", "Edge: power raised on natural circulation below 10 %", {
    preset: "power-1",
    seconds: 720,
    operate: holding(raiseOnNaturalCirculation),
  }),
  "pumps-tripped": named("pumps-tripped", "Edge: all pumps tripped at full power, then the scram reset", {
    preset: "power-100",
    seconds: 300,
    operate: holding(tripAllPumps),
  }),
} satisfies Record<string, NamedScenario>

export type ScenarioName = keyof typeof SCENARIOS

export const findScenario = (name: string): NamedScenario | undefined =>
  Object.hasOwn(SCENARIOS, name) ? SCENARIOS[name as ScenarioName] : undefined

export const scenarioList = () =>
  Object.values(SCENARIOS)
    .map(({ name, description }) => `  ${name} — ${description}`)
    .join("\n")
