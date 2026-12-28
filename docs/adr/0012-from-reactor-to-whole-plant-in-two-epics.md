# From reactor to whole plant in two epics

**Status: accepted.** Replaces the automatic secondary side of [ADR 0002](0002-mvp-is-the-primary-loop-with-an-automatic-secondary-side.md) and changes the steam generator of [ADR 0003](0003-three-presets-and-steam-generator-pressure.md) and [ADR 0006](0006-primary-loop-pressurizer-and-steam-generator.md). Their decisions stay in force until the milestone that rewrites them is built.

Today the secondary side runs itself: the steam generator holds a set pressure, the steam flow is worked out from it, and matching feedwater appears. The reactor never feels a demand for steam. The end goal is that the operator runs the **whole plant**, from cold shutdown to delivering power and back. The way there is two epics, after the reactor as epic 1: first a working secondary loop without a turbine (epic 2), then the turbine and generator (epic 3).

## Decisions

- **The operator runs the whole plant**, not only the reactor. Condenser, feedwater and turbine are things to operate, not scenery.
- **Steam generator pressure becomes a result.** The valve position and the pressure set the steam flow; the pressure follows from the heat that arrives, the steam that leaves and the feedwater that enters. Taking more steam cools the coolant, and reactor power follows without a rod moving.
- **The loop comes before the turbine.** With only a bypass valve from the steam generators to the condenser, the water loop closes early and its mass and energy balances can be checked before a turbine complicates them. It is also the order of a real start-up.
- **The bypass carries only part of full load**, about 40 % of the steam flow, or 44 % of full power in heat ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). Above that the pressure rises until the coolant warms and reactor power falls back, with the steam relief valves as the backstop. Full power is therefore out of reach until epic 3.
- **A stand-in heater warms the feedwater** until turbine extraction steam replaces it in epic 3. Its heat is counted openly in the energy balance.
- **Every new system has automatic and manual**, automatic by default as pressure control is today, because one person cannot run every system by hand at once. The exception is the feedwater in M2.3, which is manual only until M2.4 adds its control; the deaerator valve is automatic from the start ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).

### Epic 2: secondary loop

Each milestone leaves a working simulator and includes its own part of the board. Only the next milestone gets detailed tickets, after its research.

- **M2.1, steam and bypass:** free steam pressure, the bypass valve in automatic (holding a pressure setpoint) or manual, and steam relief and safety valves to the atmosphere ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). Bypass steam leaves the model; feedwater stays automatic.
  _Done when_ at 10 % power, taking about 3 % more steam by hand raises reactor power by about as much, with the rods still and the bypass not shutting off, and hot standby holds its pressure in automatic. _Done_ on 26 December 2026; the scenarios `steam-by-hand` and `hold-presets` show it.
- **M2.2, condenser and hotwell** ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)): cooling water, vacuum, hotwell level, makeup and reject. The bypass is blocked without vacuum, and the steam relief valves get their hand control. The automatic feedwater now draws from the hotwell.
  _Done when_ the water mass balances over the loop, and losing vacuum closes the bypass and leaves the pressure to the steam relief valves. _Done_ on 26 December 2026; the scenarios `relief-cool-down` and `cooling-water-lost` show it, and every scenario checks the water balance.
- **M2.3, condensate and feedwater pumps** ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)): real pumps and valves, operated by hand, the deaerator between them with its own level control, and the stand-in heater. Steam generator level becomes real, with warnings on it and on that of the deaerator.
  _Done when_ the operator can hold the level by hand at steady power, and stopping the pumps makes it fall. _Done_ on 28 December 2026; the scenarios `level-by-hand`, `feed-hand-over` and `feed-pumps-stopped` show it.
- **M2.4, control and protection** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)): automatic level control for the steam generators, the low level scram and pump trips, those of the deaerator included, and the start of the start-up feed pump by itself. The hotwell and the deaerator have their level control from M2.2 and M2.3.
  _Done when_ the loop runs unattended in automatic, and losing the only running feed pump ends in a scram. _Done_ on 28 December 2026; the scenarios `hold-presets`, `raise-on-level-control` and `feed-pump-lost` show it.
- **M2.5, complete run:** cold shutdown to about 30 % on the bypass and back down, as a golden scenario, with the presets, overview and documents brought up to date.
  _Done when_ the owner has done that run on the board.

#### The page "Condenser"

The water half of the loop gets one page of its own, beside "Secondary loop" ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). It comes with M2.2, when it has something to show, and grows with the milestones. It was laid out in [ADR 0014](0014-condenser-vacuum-and-hotwell.md) and gets three columns with M2.3 ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). It covers:

- **Condenser:** pressure and temperature, air extraction and cooling water (M2.2).
- **Hotwell:** level, makeup and reject (M2.2), and the condensate pumps (M2.3).
- **Feedwater heating:** its heat (M2.2), the stand-in heater (M2.3), later the heaters on extraction steam (epic 3), and the deaerator (M2.3). The deaerator has a column of its own.

The feed pumps, the start-up feed pump and the feedwater valve get a page of their own, "Feedwater", with M2.3 ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). It goes again with M2.4: the page "Condenser" then takes the feed pumps and the name "Secondary loop", and the page of that name becomes "Steam generation" (ADR 0015).

### Epic 3: turbine and generator

Run-up, synchronising, load and trips, with the bypass taking over when the turbine trips. The real electrical output replaces the estimate, extraction steam replaces the stand-in heater, and full power returns. The main steam isolation valves and the average temperature modes of the bypass come here too. The electrical side is a milestone of its own in this epic. The epic is split into milestones when epic 2 is nearly done.

### After the epics

Xenon follows, as load changes and restarts are what make it matter. Everything that adds realism but no real step or decision to the plant run is nice to have. That includes the six tickets open today: #55, #56, #57, #58, #62 and #68. Boron recovery (#62, #68) is among them because the supplies are large enough to do without it.

## What comes from steamboiler

The ideas and equations of the condenser, hotwell, pumps and later the turbine are reused; the code and constants are not. Steamboiler is a gas-fired plant of about 152 MWe on 134 kg/s of steam at 540 °C. This plant makes roughly 1900 kg/s of saturated steam at 70 bar at full power (derived from 3425 MW and feedwater at 227 °C). Its state is also built differently from this engine. The burner, flue gas, economizer and superheater have no counterpart here.

## Considered options

- **Turbine before condenser and feedwater:** rejected. The turbine would run on a loop that is not closed, and a real one needs vacuum before it rolls.
- **One milestone for the whole secondary loop:** rejected. It is too big to keep an overview.
- **A bypass for 100 % load:** rejected. It would keep full power reachable during epic 2, but take away the limit that gives the turbine its purpose.
- **Feedwater straight from the hotwell, unheated:** rejected. At about 30 °C instead of 227 °C, the same power would make about a third less steam.
- **Finishing the open tickets first:** rejected. They add value, but none is a major step or blocks this work.

## Open questions

1. **Bypass capacity, relief valve setpoints and pressure setpoint (M2.1).** Answered in [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md).
2. **Shrink and swell of the steam generator level (M2.3).** Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): it is in the model, so M2.4 needs steam flow and feedwater flow as well as level.
3. **What the electrical milestone holds (epic 3).** Candidates are the plant's own power supply (buses), emergency diesels, and a grid with its own frequency. The plant's own use of power, and its switch between the grid and the generator, belongs here too. To be chosen when epic 3 is split up.
4. **A deaerator (M2.3).** Decided by the owner on 27 December 2026: there is one, as at Sizewell B; its sister plants have none ([research](../research/condenser-and-hotwell.md)). It is a tank with a level and a pressure of its own, between the condensate and the feedwater pumps. It does not replace the feedwater heaters: it works far below the 227 °C of the feedwater. Its size, pressure and heating are in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md). Its trip is in [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md).
5. **Vacuum from cold (M2.2).** Answered in [ADR 0014](0014-condenser-vacuum-and-hotwell.md): electric vacuum pumps, which need no steam.
6. **Auxiliary or startup feedwater (M2.3, M2.4).** After a lost feedwater pump and its scram, decay heat keeps boiling the steam generators dry, and the main pumps are large for the flow at low load. A small separate feedwater path would serve both. Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): a start-up feed pump, by hand in M2.3. When it starts by itself is in [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md).
7. **Pressure on the way down (M2.5).** Without a running reactor coolant pump there is no spray, and auxiliary spray comes only with #56. The cooldown has to keep a pump running until the pressure is down, or the limit has to be documented.
8. **What else the turbine needs (epic 3).** To be placed when the epic is split up: a moisture separator and reheater between the high and low pressure turbine; a scram on a turbine trip above about 50 % power, as the bypass takes only 40 %; and the reference temperature that follows turbine load, with automatic rod control on it. Values need a source.
9. **A flooded hotwell (M2.3).** A full hotwell still takes condensate and reads above 100 %, without a consequence ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)). With the automatic feedwater of M2.2 the excess stays small. With feedwater by hand, up to about 165 t can boil out of the steam generators before the session limit, about 27 % of the hotwell. In a real plant the water would reach the condenser tubes and spoil the vacuum. Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): no consequence beyond the warning, as no source was found.

## Consequences

- **Presets:** 100 % power is hidden during epic 2. It may return in epic 3 for testing; some presets are test aids and go away in the final version. The 1 % and 10 % presets fit within the bypass, but need a new balanced state.
- **Scenarios:** `hold-power-100` is parked. `raise-power`, `scram-restart` and `start-up` get a target of about 30 % until epic 3. The full power targets of the spec are untested in the meantime. Other recorded runs may change with the new steam generator; each is recorded anew only with the owner's approval.
- **Electrical output:** without a turbine there is none, so the estimate of #53 leaves the overview in M2.1.
- **Releases:** not tied to a milestone or epic; the owner merges to `main` when it suits. The live site may be without full power for a while.
- **ADRs:** M2.1 replaces the steam generator parts of ADR 0003 and ADR 0006 with ADR 0013. M2.4 rewrites ADR 0007, which leaves the level scrams out because the levels are automatic. ADR 0002 stays as the record of the MVP.
- **Research:** the reference plant notes hold almost nothing on the bypass, condenser and feedwater. Each milestone starts with its own research.
- **Engine:** epic 3 needs entropy from the water module, and an answer to the moisture of saturated steam that expands in a turbine.
- **`CLAUDE.md`:** the scope line changes from the MVP to this plan when this ADR is accepted.
- **GitHub:** a milestone is named `M<epic>.<step> <name>`. Epic 1 is the reactor, which came before this plan: M1.1 MVP and M1.2 Boron. What comes after the epics has no number.
- **Glossary:** new terms (bypass valve, relief valve, condenser, hotwell, makeup) land with the tickets that build them. "Secondary side" and "Electrical output" change then.
