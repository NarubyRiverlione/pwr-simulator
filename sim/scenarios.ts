/**
 * The named golden and edge scenarios, each written once: the tests run them and check what happens, and
 * `pnpm sim <name>` draws them (ADR 0009). Level control holds the level of the steam generators (ADR 0016), and as the
 * steam takes about 28 kg/s, far below what the start-up feed pump can give, the operator starts a feed pump. Only `level-by-hand` and `feed-hand-over`
 * hold the level by hand (ADR 0015).
 */
import {
  closeOutOfSpeed,
  atSpeed,
  bypassByHand,
  loadOnReference,
  loadTo,
  loadUp,
  tripOnLoad,
  tripOnTemperature,
  LOADED,
  openBreaker,
  unloadAndOpen,
  withdrawControlBanks,
  runUp,
  runUpAndWithdraw,
  tripAtSpeed,
  scramByHand,
  settledOnLoad,
  SETTLED,
  tripByHand,
  shutGlandSteam,
  shutIsolationValves,
  testOverspeed,
  tripWithoutLubeOilPump,
  AT_SPEED,
  leaveValveOpen,
  againstXenon,
  holdOnePercent,
  approach,
  approachByDilution,
  coolDown,
  coolDownOnRelief,
  diluteShutDown,
  heatUp,
  heatUpWithoutFeed,
  heatUpWithoutVacuum,
  holding,
  holdLevelAfterLeaving,
  loseAndRestorePressureControl,
  drainCondensate,
  loseCoolingWater,
  loseFeedPump,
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
  stopCoolingWater,
  stopFeedPumps,
  startUp,
  swapPreset,
  takeMoreSteam,
  tripAllPumps,
  withdrawCold,
  withdrawContinuously,
  withFeedPump,
  raiseToFull,
  disturbed,
  dropLoad,
  dropLoadAndRods,
  stopBothFeedPumps,
  stopOneFeedPump,
  reheaterOffAndOn,
  DISTURBED_AT,
} from "./operators.ts"
import { chosenHistory } from "../src/drawStart.ts"
import { CRITICAL_AT_THE_PEAK } from "../src/exercises.ts"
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

// 10 minutes to 3000 rpm and then 11 held there
export const RUN_UP_SECONDS = 21 * 60
// The trip by hand, and the coast-down of about 81 minutes until the turning gear has the rotor again
export const TURBINE_TRIP_SECONDS = AT_SPEED + 90 * 60
// 11 minutes to the closed breaker, 55 to 60 % turbine load at 1 %/min and 10 held there
export const LOAD_UP_SECONDS = 77 * 60
// Plant times of the trips at 20 and at 60 % turbine load, five minutes after the load is there, and the time watched after
export const TRIP_AT_LOW_LOAD = 30 * 60
export const TRIP_AT_HIGH_LOAD = 70 * 60
export const AFTER_TRIP = 10 * 60

// 14 minutes of load raise from 60 % and 10 held at 100 %
export const RAISE_TO_100_SECONDS = 115 * 60
// The plant has settled on the bypass some five minutes after a load drop
export const LOAD_DROP_SECONDS = 15 * 60

// Plant time at which the only feed pump is lost, at about 30 %, and how long the run then goes on
export const FEED_PUMP_LOST_AT = HOUR
const FEED_PUMP_LOST_FOR = 2 * HOUR

// Critical against the xenon peak after about seven and a half hours; shut down with the xenon about halved
export const XENON_SHUT_AT = 15 * HOUR
// Half an hour shut down, then the borating of about an hour and a half
export const XENON_SECONDS = XENON_SHUT_AT + 2.5 * HOUR
// The shorter run that compares the playback speeds: nearly no xenon, so that the dilution is short
export const XENON_SHORT_SHUT_AT = 1.5 * HOUR

// 1 % comes after some twenty minutes, and is then held while the xenon falls
export const AT_PEAK_SECONDS = 9 * HOUR
// The shorter run that compares the playback speeds: the raise and the first of the hold
export const AT_PEAK_SHORT_SECONDS = 0.75 * HOUR

// The start of the exercise itself, so that the run cannot drift from it
const atPeak = {
  preset: CRITICAL_AT_THE_PEAK.choice.preset,
  history: chosenHistory(CRITICAL_AT_THE_PEAK.choice),
  operate: holdOnePercent,
}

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
    operate: heatUp,
  }),
  "pull-vacuum": named("pull-vacuum", "Golden: pull the vacuum from cold", {
    preset: "cold-shutdown",
    seconds: 9 * HOUR,
    operate: pullVacuum,
  }),
  "approach-to-critical": named("approach-to-critical", "Golden: approach to critical from hot standby", {
    preset: "hot-standby",
    seconds: 2700,
    operate: approach,
  }),
  "dilute-to-critical": named("dilute-to-critical", "Golden: approach to critical by dilution", {
    preset: "hot-standby",
    seconds: 4200,
    operate: approachByDilution,
  }),
  "raise-power": named("raise-power", "Golden: raise power from critical to about 30 %", {
    preset: "critical",
    seconds: HOUR,
    operate: withFeedPump(raise),
  }),
  "scram-restart": named("scram-restart", "Golden: 3 hours to about 30 %, scram and restart", {
    preset: "critical",
    seconds: SCRAM_AT + END_AFTER,
    operate: withFeedPump(scramAndRestart(SCRAM_AT, RESTART_AFTER)),
  }),
  "start-up": named("start-up", "Golden: cold shutdown to about 30 % in one session", {
    preset: "cold-shutdown",
    seconds: START_UP_SECONDS,
    operate: withFeedPump(startUp),
    compareSpeeds: false,
  }),
  "start-up-short": named("start-up-short", "Golden: hot standby to about 30 % with the start-up operator", {
    preset: "hot-standby",
    seconds: SHORT_START_UP_SECONDS,
    operate: withFeedPump(startUp),
  }),
  "xenon-peak": named("xenon-peak", "Edge: critical against the xenon peak, held, shut down and borated", {
    preset: "hot-standby",
    history: { power: 100, hours: 8 },
    seconds: XENON_SECONDS,
    operate: withFeedPump(againstXenon(XENON_SHUT_AT)),
    compareSpeeds: false,
  }),
  "xenon-peak-short": named("xenon-peak-short", "Edge: the xenon peak operator with nearly no xenon", {
    preset: "hot-standby",
    history: { power: 30, hours: 72 },
    seconds: XENON_SHORT_SHUT_AT + 2400,
    operate: withFeedPump(againstXenon(XENON_SHORT_SHUT_AT)),
  }),
  "critical-at-peak": named("critical-at-peak", "Edge: the exercise at 1 % power while the xenon falls", {
    ...atPeak,
    seconds: AT_PEAK_SECONDS,
    compareSpeeds: false,
  }),
  "critical-at-peak-short": named("critical-at-peak-short", "Edge: the first 45 minutes of that exercise", {
    ...atPeak,
    seconds: AT_PEAK_SHORT_SECONDS,
  }),
  "steam-by-hand": named("steam-by-hand", "Golden: 3 % more steam taken by hand at 10 %", {
    preset: "power-10",
    seconds: HOUR,
    operate: takeMoreSteam,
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
  "raise-on-level-control": named(
    "raise-on-level-control",
    "Golden: from 1 % to about 30 % with level control, one feed pump started",
    { preset: "power-1", seconds: HOUR, operate: withFeedPump(raise) },
  ),
  "feed-pump-lost": named("feed-pump-lost", "Golden: the only feed pump lost at about 30 %", {
    preset: "power-10",
    seconds: FEED_PUMP_LOST_AT + FEED_PUMP_LOST_FOR,
    operate: loseFeedPump(FEED_PUMP_LOST_AT),
  }),
  "run-up": named("run-up", "Golden: the turbine run up to 3000 rpm at 10 % and held", {
    preset: "power-10",
    seconds: RUN_UP_SECONDS,
    operate: runUp,
  }),
  "turbine-trip": named("turbine-trip", "Golden: a trip by hand at 3000 rpm, left until on turning gear", {
    preset: "power-10",
    seconds: TURBINE_TRIP_SECONDS,
    operate: tripAtSpeed,
  }),
  "load-up": named("load-up", "Golden: synchronise at 10 % and load to 60 % with the rods", {
    preset: "power-10",
    seconds: LOAD_UP_SECONDS,
    operate: loadUp(60),
  }),
  "trip-low-load": named("trip-low-load", "Golden: a trip by hand at 20 % turbine load", {
    preset: "power-10",
    seconds: TRIP_AT_LOW_LOAD + AFTER_TRIP,
    operate: tripOnLoad(20, TRIP_AT_LOW_LOAD),
  }),
  "trip-high-load": named("trip-high-load", "Golden: a trip by hand at 60 % turbine load", {
    preset: "power-10",
    seconds: TRIP_AT_HIGH_LOAD + AFTER_TRIP,
    operate: tripOnLoad(60, TRIP_AT_HIGH_LOAD),
  }),
  "raise-to-100": named("raise-to-100", "Golden: from 60 % turbine load to 100 % as the procedure does", {
    preset: "power-10",
    seconds: RAISE_TO_100_SECONDS,
    operate: raiseToFull,
  }),
  "load-drop-50": named("load-drop-50", "Golden: the load steps from 100 to 50 %, left to the bypass", {
    preset: "power-100",
    seconds: LOAD_DROP_SECONDS,
    operate: disturbed(dropLoad(50)),
  }),
  "load-drop-40": named("load-drop-40", "Edge: the load steps to 40 %, rods in after a minute", {
    preset: "power-100",
    seconds: 30 * 60,
    operate: dropLoadAndRods(40, 60),
  }),
  "load-drop-40-slow": named("load-drop-40-slow", "Edge: the load steps to 40 %, rods in after 5 minutes", {
    preset: "power-100",
    seconds: 30 * 60,
    operate: dropLoadAndRods(40, 5 * 60),
  }),
  "feed-pumps-lost-full": named("feed-pumps-lost-full", "Edge: both feed pumps lost at 100 %", {
    preset: "power-100",
    seconds: DISTURBED_AT + 45 * 60,
    operate: disturbed(stopBothFeedPumps),
  }),
  "feed-pump-lost-full": named("feed-pump-lost-full", "Edge: one feed pump lost at 100 %", {
    preset: "power-100",
    seconds: DISTURBED_AT + 10 * 60,
    operate: disturbed(stopOneFeedPump),
  }),
  "reheater-off-on": named("reheater-off-on", "Edge: the reheater off and on again at 100 %", {
    preset: "power-100",
    seconds: 40 * 60,
    operate: reheaterOffAndOn,
  }),
  "cooling-water-lost-full": named("cooling-water-lost-full", "Edge: all cooling water lost at 100 %", {
    preset: "power-100",
    seconds: DISTURBED_AT + 15 * 60,
    operate: disturbed(stopCoolingWater),
  }),
  "run-up-without-power": named(
    "run-up-without-power",
    "Edge: run-up from hot standby without reactor power",
    { preset: "hot-standby", seconds: AT_SPEED + 900, operate: runUpAndWithdraw },
  ),
  "lower-setpoint": named("lower-setpoint", "Golden: bypass setpoint lowered with the reactor shut down", {
    preset: "hot-standby",
    seconds: HOUR,
    operate: lowerSetpoint,
  }),
  "cool-down": named(
    "cool-down",
    "Golden: cool down with the override until residual heat removal takes over",
    {
      preset: "hot-standby",
      seconds: COOL_DOWN_SECONDS,
      operate: withFeedPump(coolDown),
      compareSpeeds: false,
    },
  ),
  "cool-down-short": named("cool-down-short", "Golden: the first 20 minutes of the cooldown", {
    preset: "hot-standby",
    seconds: 1200,
    operate: withFeedPump(coolDown),
  }),
  "relief-cool-down": named(
    "relief-cool-down",
    "Golden: cool down on the steam relief valves without a condenser",
    {
      preset: "hot-standby",
      seconds: RELIEF_COOL_DOWN_SECONDS,
      operate: coolDownOnRelief,
      compareSpeeds: false,
    },
  ),
  "relief-cool-down-short": named(
    "relief-cool-down-short",
    "Golden: the first half hour of the cooldown on the steam relief valves",
    { preset: "hot-standby", seconds: 1800, operate: coolDownOnRelief },
  ),
  "bypass-shut-off": named("bypass-shut-off", "Edge: the bypass opened far at 10 % until it shuts off", {
    preset: "power-10",
    seconds: HOUR,
    operate: openBypassFar,
  }),
  "heat-up-no-vacuum": named("heat-up-no-vacuum", "Edge: heat up without a vacuum", {
    preset: "cold-shutdown",
    seconds: 15 * HOUR,
    operate: heatUpWithoutVacuum,
    compareSpeeds: false,
  }),
  "heat-up-no-feed": named("heat-up-no-feed", "Edge: heat up without the start-up feed pump", {
    preset: "cold-shutdown",
    seconds: 15 * HOUR,
    operate: heatUpWithoutFeed,
    compareSpeeds: false,
  }),
  "cold-withdrawal": named("cold-withdrawal", "Edge: rod withdrawal tried while cold", {
    preset: "cold-shutdown",
    seconds: 60,
    operate: withdrawCold,
  }),
  "continuous-withdrawal": named("continuous-withdrawal", "Edge: rods withdrawn until block and scram", {
    preset: "hot-standby",
    seconds: 2100,
    operate: withdrawContinuously,
  }),
  "preset-changes": named("preset-changes", "Edge: another preset loaded during a run", {
    preset: "cold-shutdown",
    seconds: 600,
    operate: swapPreset,
  }),
  "pressure-control-off": named("pressure-control-off", "Edge: pressure control switched off and on", {
    preset: "cold-shutdown",
    seconds: 2 * HOUR,
    operate: loseAndRestorePressureControl(RESTORE_AT),
    compareSpeeds: false,
  }),
  "pressure-control-off-short": named(
    "pressure-control-off-short",
    "Edge: pressure control off for 20 minutes and on",
    {
      preset: "cold-shutdown",
      seconds: SHORT_RESTORE_AT + 1800,
      operate: loseAndRestorePressureControl(SHORT_RESTORE_AT),
    },
  ),
  "pump-start": named("pump-start", "Edge: all pumps started from cold shutdown", {
    preset: "cold-shutdown",
    seconds: HOUR,
    operate: startPumps,
  }),
  "dilution-rods-in": named("dilution-rods-in", "Edge: dilution with all rods in until the alarm", {
    preset: "hot-standby",
    seconds: 3 * HOUR,
    operate: diluteShutDown(60_000),
    compareSpeeds: false,
  }),
  "scram-bypass-shut": named("scram-bypass-shut", "Edge: scram at about 30 % with the bypass shut", {
    preset: "critical",
    seconds: BYPASS_SHUT_AT + 900,
    operate: withFeedPump(shutBypass(BYPASS_SHUT_AT, true)),
  }),
  "bypass-shut": named("bypass-shut", "Edge: the bypass shut by hand at about 30 %", {
    preset: "critical",
    seconds: BYPASS_SHUT_AT + 900,
    operate: withFeedPump(shutBypass(BYPASS_SHUT_AT, false)),
  }),
  "bypass-limit": named("bypass-limit", "Edge: power raised past what the bypass takes", {
    preset: "critical",
    seconds: PAST_BYPASS_SECONDS,
    operate: withFeedPump(raisePastBypass),
  }),
  "cooling-water-lost": named(
    "cooling-water-lost",
    "Edge: the cooling water pumps lost one by one at about 30 %",
    {
      preset: "critical",
      seconds: COOLING_LOST_AT + 1260,
      operate: withFeedPump(loseCoolingWater(COOLING_LOST_AT)),
    },
  ),
  "condensate-runs-out": named("condensate-runs-out", "Edge: the hotwell and the storage tank run empty", {
    preset: "power-10",
    // Hotwell and deaerator empty after about two hours and twenty minutes; the level then scrams the reactor, and the
    // steam generators boil down on until the session ends, dry
    seconds: 9300,
    operate: drainCondensate,
  }),
  "condensate-pumps-stopped": named(
    "condensate-pumps-stopped",
    "Edge: the condensate pumps stopped at 10 % power",
    {
      preset: "power-10",
      // The deaerator trips the feed pumps after about 20 minutes, and the level scrams the reactor after that
      seconds: 1800,
      operate: stopCondensatePumps,
    },
  ),
  "feed-pumps-stopped": named(
    "feed-pumps-stopped",
    "Edge: the feed pumps stopped at 10 % power, the start-up feed pump off",
    {
      preset: "power-10",
      // The level scrams the reactor after about 5 minutes, and decay heat takes two hours more to boil them dry
      seconds: 8100,
      operate: stopFeedPumps,
    },
  ),
  "feedwater-left-open": named(
    "feedwater-left-open",
    "Edge: the feedwater valve left open by hand at 10 % power",
    {
      preset: "power-10",
      // The level trips the pumps after about 3 minutes
      seconds: 420,
      operate: leaveValveOpen,
    },
  ),
  "pump-lost": named("pump-lost", "Edge: a pump lost at power", {
    preset: "critical",
    seconds: PUMP_LOST_AT + 900,
    operate: withFeedPump(losePump(PUMP_LOST_AT)),
  }),
  "low-flow-delta-t": named("low-flow-delta-t", "Edge: power raised on natural circulation below 10 %", {
    preset: "power-1",
    seconds: 720,
    operate: withFeedPump(raiseOnNaturalCirculation),
  }),
  "pumps-tripped": named("pumps-tripped", "Edge: all pumps tripped at full power, then the scram reset", {
    preset: "power-100",
    seconds: 300,
    operate: tripAllPumps,
  }),
  "overspeed-test": named("overspeed-test", "Edge: the overspeed test from 3000 rpm", {
    preset: "power-10",
    seconds: AT_SPEED + 600,
    operate: atSpeed(testOverspeed),
  }),
  "seals-lost-at-speed": named("seals-lost-at-speed", "Edge: the gland seals lost at 3000 rpm", {
    preset: "power-10",
    seconds: AT_SPEED + HOUR,
    operate: atSpeed(shutGlandSteam),
  }),
  "cooling-water-lost-at-speed": named(
    "cooling-water-lost-at-speed",
    "Edge: all cooling water lost with the turbine at 3000 rpm",
    { preset: "power-10", seconds: AT_SPEED + 600, operate: atSpeed(stopCoolingWater) },
  ),
  "isolation-shut-at-speed": named(
    "isolation-shut-at-speed",
    "Edge: the isolation valves shut with the turbine at 3000 rpm",
    { preset: "power-10", seconds: AT_SPEED + 600, operate: atSpeed(shutIsolationValves) },
  ),
  "close-out-of-speed": named(
    "close-out-of-speed",
    "Edge: ARM refused out of speed, and cancelled while it waits",
    { preset: "power-10", seconds: AT_SPEED + 120, operate: closeOutOfSpeed },
  ),
  "open-at-load": named("open-at-load", "Edge: OPEN of the generator breaker refused at load", {
    preset: "power-10",
    seconds: LOADED + 300,
    operate: loadTo(20, openBreaker),
  }),
  "isolation-shut-on-load": named(
    "isolation-shut-on-load",
    "Edge: the isolation valves shut with the turbine on load, below 50 % reactor power",
    { preset: "power-10", seconds: LOADED + 900, operate: loadTo(30, shutIsolationValves) },
  ),
  "trip-below-half": named("trip-below-half", "Edge: a turbine trip just below 50 % reactor power", {
    preset: "power-10",
    seconds: SETTLED + 900,
    operate: settledOnLoad(48, tripByHand),
  }),
  "trip-on-temperature": named("trip-on-temperature", "Edge: a turbine trip with the bypass on temperature", {
    preset: "power-10",
    seconds: SETTLED + 900,
    operate: tripOnTemperature(40),
  }),
  "isolation-shut-below-half": named(
    "isolation-shut-below-half",
    "Edge: the isolation valves shut with the turbine on load, just below 50 % reactor power",
    { preset: "power-10", seconds: SETTLED + 900, operate: settledOnLoad(48, shutIsolationValves) },
  ),
  "isolation-shut-above-half": named(
    "isolation-shut-above-half",
    "Edge: the isolation valves shut with the turbine on load, above 50 % reactor power",
    { preset: "power-10", seconds: SETTLED + 900, operate: settledOnLoad(52, shutIsolationValves) },
  ),
  "bypass-manual-loading": named("bypass-manual-loading", "Edge: the bypass left in manual while loading", {
    preset: "power-10",
    seconds: LOADED + 600,
    operate: loadOnReference(20, bypassByHand),
  }),
  "loading-without-rods": named("loading-without-rods", "Edge: loading without moving the rods", {
    preset: "power-10",
    seconds: LOADED + 60,
    operate: loadTo(30, withdrawControlBanks),
  }),
  "unload-and-open": named("unload-and-open", "Edge: the turbine unloaded and the breaker opened", {
    preset: "power-10",
    seconds: LOADED + 900,
    operate: unloadAndOpen(20),
  }),
  "scram-at-speed": named("scram-at-speed", "Edge: a scram with the turbine at 3000 rpm", {
    preset: "power-10",
    seconds: AT_SPEED + 600,
    operate: atSpeed(scramByHand),
  }),
  "coast-down-without-oil": named(
    "coast-down-without-oil",
    "Edge: the lube oil pump off at 3000 rpm, then a trip",
    { preset: "power-10", seconds: AT_SPEED + 2 * HOUR, operate: atSpeed(tripWithoutLubeOilPump) },
  ),
} satisfies Record<string, NamedScenario>

export type ScenarioName = keyof typeof SCENARIOS

export const findScenario = (name: string): NamedScenario | undefined =>
  Object.hasOwn(SCENARIOS, name) ? SCENARIOS[name as ScenarioName] : undefined

export const scenarioList = () =>
  Object.values(SCENARIOS)
    .map(({ name, description }) => `  ${name} — ${description}`)
    .join("\n")
