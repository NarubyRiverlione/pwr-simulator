# From reactor to whole plant in two epics

**Status: accepted.** Replaces the automatic secondary side of [ADR 0002](0002-mvp-is-the-primary-loop-with-an-automatic-secondary-side.md) and changes the steam generator of [ADR 0003](0003-three-presets-and-steam-generator-pressure.md) and [ADR 0006](0006-primary-loop-pressurizer-and-steam-generator.md). Their decisions stay in force until the milestone that rewrites them is built.

Today the secondary side runs itself: the steam generator holds a set pressure, the steam flow is worked out from it, and matching feedwater appears. The reactor never feels a demand for steam. The end goal is that the operator runs the **whole plant**, from cold shutdown to delivering power and back. The way there is two epics, after the reactor as epic 1: first a working secondary loop without a turbine (epic 2), then the turbine and generator (epic 3).

## Decisions

- **The operator runs the whole plant**, not only the reactor. Condenser, feedwater and turbine are things to operate, not scenery.
- **Steam generator pressure becomes a result.** The valve position and the pressure set the steam flow; the pressure follows from the heat that arrives, the steam that leaves and the feedwater that enters. Taking more steam cools the coolant, and reactor power follows without a rod moving.
- **The loop comes before the turbine.** With only a bypass valve from the steam generators to the condenser, the water loop closes early and its mass and energy balances can be checked before a turbine complicates them. It is also the order of a real start-up.
- **The bypass carries only part of full load**, about 40 % of the steam flow, or 44 % of full power in heat ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). Above that the pressure rises until the coolant warms and reactor power falls back, with the steam relief valves as the backstop. Full power is therefore out of reach until epic 3.
- **A stand-in heater warms the feedwater** until turbine extraction steam replaces it in epic 3. Its heat is counted openly in the energy balance.
- **Every new system has automatic and manual**, automatic by default as pressure control is today, because one person cannot run every system by hand at once. Epic 3 turns this round, see there. The exception is the feedwater in M2.3, which is manual only until M2.4 adds its control; the deaerator valve is automatic from the start ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).

### Epic 2: secondary loop

Each milestone leaves a working simulator and includes its own part of the board. Only the next milestone gets detailed tickets, after its research.

- **M2.1, steam and bypass:** free steam pressure, the bypass valve in automatic (holding a pressure setpoint) or manual, and steam relief and safety valves to the atmosphere ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). Bypass steam leaves the model; feedwater stays automatic.
  _Done when_ at 10 % power, taking about 3 % more steam by hand raises reactor power by about as much, with the rods still and the bypass not shutting off, and hot standby holds its pressure in automatic. _Done_ on 26 December 2026; the scenarios `steam-by-hand` and `hold-presets` show it.
- **M2.2, condenser and hotwell** ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)): cooling water, vacuum, hotwell level, makeup and reject. The bypass is blocked without vacuum, and the steam relief valves get their hand control. The automatic feedwater now draws from the hotwell.
  _Done when_ the water mass balances over the loop, and losing vacuum closes the bypass and leaves the pressure to the steam relief valves. _Done_ on 26 December 2026; the scenarios `relief-cool-down` and `cooling-water-lost` show it, and every scenario checks the water balance.
- **M2.3, condensate and feedwater pumps** ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)): real pumps and valves, operated by hand, the deaerator between them with its own level control, and the stand-in heater. Steam generator level becomes real, with warnings on it and on that of the deaerator.
  _Done when_ the operator can hold the level by hand at steady power, and stopping the pumps makes it fall. _Done_ on 28 December 2026; the scenarios `level-by-hand`, `feed-hand-over` and `condensate-runs-out` show it.
- **M2.4, control and protection** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)): automatic level control for the steam generators, the low level scram and pump trips, those of the deaerator included, and the start of the start-up feed pump by itself. The hotwell and the deaerator have their level control from M2.2 and M2.3.
  _Done when_ the loop runs unattended in automatic, and losing the only running feed pump ends in a scram. _Done_ on 28 December 2026; the scenarios `hold-presets`, `raise-on-level-control` and `feed-pump-lost` show it.
- **M2.5, complete run:** cold shutdown to about 30 % on the bypass and back down, as a golden scenario, with the presets, overview and documents brought up to date. The level, the bypass, the deaerator and the pressurizer pressure still start in automatic: the owner did not find the run too long on waiting (29 December 2026).
  _Done when_ the owner has done that run on the board.
- **M2.6, xenon** ([ADR 0018](0018-xenon-and-a-random-power-history.md), [research](../research/xenon.md)): iodine and xenon in the core, and a session that starts with a random history, so that every start-up is different. A hidden URL parameter gives a start without xenon, for tests that can be repeated. The 1/M plot (#58) comes along, as the critical position is no longer known beforehand.
  _Done when_ the operator can bring the reactor critical and hold its power after a random history, and the published steady values and peaks come out of the engine within 10 %.

Xenon came after the epics at first. On 28 December 2026 the owner moved it here: it gives the operator work that the plant now lacks, and needs no turbine. It is part of the reactor, but gets a number after M2.5 so that the version goes up with it ([ADR 0017](0017-version-number-follows-the-milestones.md)).

#### The page "Condenser"

The water half of the loop gets one page of its own, beside "Secondary loop" ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). It comes with M2.2, when it has something to show, and grows with the milestones. It was laid out in [ADR 0014](0014-condenser-vacuum-and-hotwell.md) and gets three columns with M2.3 ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). It covers:

- **Condenser:** pressure and temperature, air extraction and cooling water (M2.2).
- **Hotwell:** level, makeup and reject (M2.2), and the condensate pumps (M2.3).
- **Feedwater heating:** its heat (M2.2), the stand-in heater (M2.3), later the heaters on extraction steam (epic 3), and the deaerator (M2.3). The deaerator has a column of its own.

The feed pumps, the start-up feed pump and the feedwater valve get a page of their own, "Feedwater", with M2.3 ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). It goes again with M2.4: the page "Condenser" then takes the feed pumps and the name "Secondary loop", and the page of that name becomes "Steam generation" (ADR 0015).

### Epic 3: turbine and generator

Run-up, synchronising, load and trips, with the bypass taking over when the turbine trips. The real electrical output replaces the estimate, extraction steam replaces the stand-in heater, and full power returns. Split into milestones by the owner on 28 December 2026. On 29 December 2026 the owner added M3.1 for the support systems of the turbine, and the later ones moved up by one.

**By hand, unless it protects.** Running up, synchronising and loading are done by the operator. Only the speed control of the turbine and what must act within seconds are automatic. The owner found the plant of epic 2 too much sitting and waiting. For the same reason there is **no automatic rod control**: a real plant has it, but here it would take away the main work of the operator.

- **M3.1, turbine support systems:** what the turbine needs before it can roll, lube oil, turning gear and gland steam, with the control oil of the valves folded into the lube oil ([ADR 0020](0020-turbine-support-systems.md)). A system is in only when it gives the operator a step or a trip.
  _Done when_ the turbine is ready to roll: on turning gear, with oil and sealed shaft ends. _Done_ on 30 December 2026; the scenario `heat-up` shows it from cold shutdown.
- **M3.2, turbine run-up** ([ADR 0021](0021-turbine-run-up.md)): main steam isolation valves, the turbine valve, a high and a low pressure turbine on wet steam, speed control. Sizewell B has two turbine generators; the model has one, and gives each turbine section an efficiency, which needs entropy from the water module (decided on 29 December 2026). Trips by hand, on overspeed and on low vacuum; ADR 0021 adds lube oil, a scram, cooling water and the isolation valves.
  _Done when_ the turbine goes from standstill to its rated speed on steam from the reactor and holds it, and a trip hands the steam back to the bypass. _Done_ on 30 December 2026; the scenarios `run-up` and `turbine-trip` show it.
- **M3.3, generator and load** ([ADR 0022](0022-generator-and-load.md)): synchronising to a grid with a fixed frequency, load up and down, and the electrical output. The reference temperature that follows turbine load is on the board, with a warning when the coolant is too far from it; the operator follows it with rods and boron. A turbine trip above about 50 % power scrams the reactor. The stand-in heater stays, and the turbine load stops at 60 % until M3.4.
  _Done when_ the operator has moved the steam from the bypass to the turbine until the bypass is shut; a trip at low load keeps the reactor running, and one above 50 % scrams it. _Done_ on 30 December 2026; the scenarios `load-up`, `trip-low-load` and `trip-high-load` show it.
- **M3.4, extraction steam and full power** ([ADR 0023](0023-extraction-steam-and-full-power.md)): the moisture separator and reheater, and feedwater heaters on extraction steam instead of the stand-in. The average temperature modes of the bypass, and the scram on steam flow above feedwater flow. The limit of the bypass on low steam generator level moved to "Nice to have" on 31 December 2026. A check whether the start-up feed pump is enough after a scram from full power ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)).
  _Done when_ 100 % power holds steady with the heat and water balances closed, `hold-power-100` runs again, and the bypass catches a large load drop without a scram. _Done_ on 31 December 2026; the scenarios `hold-power-100`, `raise-to-100` and `load-drop-50` show it.
- **M3.5** was the electrical supply. On 2 January 2027 the owner moved it to after the epics, without a number: it is not a priority now, and it goes well with the faults.
- **M3.6, complete run:** cold shutdown to 100 %, with the presets, overview, documents and procedure brought up to date. _Done_ on 2 January 2027, after the owner's playthroughs; `sim/golden/long/coldToFull.test.ts` shows the run.
  The way back down from 100 % was dropped by the owner that day: hardly anyone will play it, as it is slow and does not build on to a next level. Chapter 8 of the procedure still ends with the cooling water pumps, a condensate pump, the deaerator heating and the start-up feed pump running, while the preset "Cold shutdown" has them off; its End list says so.

As in epic 2, only the next milestone gets detailed tickets, after its research.

### Epic 4: release ready

Added by the owner on 31 December 2026, after the two epics of this plan. It adds nothing to the plant: it makes the simulator fit to release. It follows M3.6.

- **M4.1, save and resume:** a session is kept across a reload or restart.
- **M4.2, exercises with goals:** the simulator says when an exercise is done, and there are turbine and generator exercises.
- **M4.3, first-time player:** the manual complete, the credits in the app, and what the feedback on the announcement video brings up. Its first ticket is the itch.io page ([#212](https://github.com/NarubyRiverlione/pwr-simulator/issues/212)), marked "in development", as soon as M3.6 is closed.
- **M4.4, publish:** the official release, 1.0.0, then the decision on Steam; if yes, a desktop build and a store page.

Decided by the owner on 1 January 2027:

- **Channels:** the own domain stays the home. itch.io is added early, because feedback is worth more before the release than after it. Steam is decided on that feedback.
- **Price:** free, with optional donations on itch.io.
- **License:** AGPL-3.0. Anyone may use, change and sell the code, but has to share the source under the same license. MIT was rejected, as it allows closed copies, and no license, as nobody could then reuse the code.
- **Version:** closing M4.4 makes it 1.0.0 ([ADR 0017](0017-version-number-follows-the-milestones.md)).
- **Faults** come after the release, as its first large update.

### After the epics

- **Electrical supply**, which was M3.5: the plant's own use of power, and its switch between the grid and the generator, with the different buses and the backups, such as diesel generators and a UPS (owner, 2 January 2027). It goes together with Faults, where the grid can be lost.
  _Done when_ the net output is right, and a generator trip moves the pumps to the grid without losing them. The rest of its scope is worked out when it is taken up.
- **Faults**, first after the release: pumps that fail, valves that stick, loss of the grid, and a grid with its own frequency. Once the plant runs at a steady 100 %, as a real one does nearly always, this is what gives the operator something to do.
- **Nice to have:** everything that adds realism but no real step or decision to the plant run. That includes #55, #56, #57, #62 and #68. Boron recovery (#62, #68) is among them because the supplies are large enough to do without it. Following the load that the grid asks for is there too: most nuclear plants, Sizewell B included, run at full power all the time.

## What comes from steamboiler

The ideas and equations of the condenser, hotwell, pumps and later the turbine are reused; the code and constants are not. Steamboiler is a gas-fired plant of about 152 MWe on 134 kg/s of steam at 540 °C. This plant makes roughly 1900 kg/s of saturated steam at 70 bar at full power (derived from 3425 MW and feedwater at 227 °C). Its state is also built differently from this engine. The burner, flue gas, economizer and superheater have no counterpart here.

## Considered options

- **Automatic rod control in epic 3:** rejected by the owner, see epic 3.
- **Load following as a milestone of epic 3:** rejected. It hardly happens in a real plant, and the parts of it that a trip needs are in M3.3 and M3.4.
- **Turbine before condenser and feedwater:** rejected. The turbine would run on a loop that is not closed, and a real one needs vacuum before it rolls.
- **One milestone for the whole secondary loop:** rejected. It is too big to keep an overview.
- **A bypass for 100 % load:** rejected. It would keep full power reachable during epic 2, but take away the limit that gives the turbine its purpose.
- **Feedwater straight from the hotwell, unheated:** rejected. At about 30 °C instead of 227 °C, the same power would make about a third less steam.
- **Finishing the open tickets first:** rejected. They add value, but none is a major step or blocks this work.

## Open questions

1. **Bypass capacity, relief valve setpoints and pressure setpoint (M2.1).** Answered in [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md).
2. **Shrink and swell of the steam generator level (M2.3).** Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): it is in the model, so M2.4 needs steam flow and feedwater flow as well as level.
3. **What the electrical milestone holds (epic 3).** Candidates are the plant's own power supply (buses), emergency diesels, and a grid with its own frequency. The plant's own use of power, and its switch between the grid and the generator, belongs here too. Decided by the owner on 28 December 2026: only the plant's own use and the switch, in M3.5. The diesels, loss of the grid and a grid with its own frequency go to Faults. Changed on 2 January 2027: the buses, the diesels and a UPS belong to Electrical supply, after the epics.
4. **A deaerator (M2.3).** Decided by the owner on 27 December 2026: there is one, as at Sizewell B; its sister plants have none ([research](../research/condenser-and-hotwell.md)). It is a tank with a level and a pressure of its own, between the condensate and the feedwater pumps. It does not replace the feedwater heaters: it works far below the 227 °C of the feedwater. Its size, pressure and heating are in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md). Its trip is in [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md).
5. **Vacuum from cold (M2.2).** Answered in [ADR 0014](0014-condenser-vacuum-and-hotwell.md): electric vacuum pumps, which need no steam.
6. **Auxiliary or startup feedwater (M2.3, M2.4).** After a lost feedwater pump and its scram, decay heat keeps boiling the steam generators dry, and the main pumps are large for the flow at low load. A small separate feedwater path would serve both. Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): a start-up feed pump, by hand in M2.3. When it starts by itself is in [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md).
7. **Pressure on the way down (M2.5).** Without a running reactor coolant pump there is no spray, and auxiliary spray comes only with #56. The cooldown has to keep a pump running until the pressure is down, or the limit has to be documented.
8. **What else the turbine needs (epic 3).** To be placed when the epic is split up: a moisture separator and reheater between the high and low pressure turbine; a scram on a turbine trip above about 50 % power, as the bypass takes only 40 %; and the reference temperature that follows turbine load, with automatic rod control on it. Values need a source. Placed on 28 December 2026: the separator and reheater in M3.4, the scram and the reference temperature in M3.3, and no automatic rod control.
9. **A flooded hotwell (M2.3).** A full hotwell still takes condensate and reads above 100 %, without a consequence ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)). With the automatic feedwater of M2.2 the excess stays small. With feedwater by hand, up to about 165 t can boil out of the steam generators before the session limit, about 27 % of the hotwell. In a real plant the water would reach the condenser tubes and spoil the vacuum. Answered in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md): no consequence beyond the warning, as no source was found.

## Consequences

- **Presets:** 100 % power is hidden during epic 2. It returned in M3.4 ([#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202)), on the turbine at full load; some presets are test aids and go away in the final version. The 1 % and 10 % presets fit within the bypass, but need a new balanced state.
- **Scenarios:** `hold-power-100` was parked until M3.4 and runs again since [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202). `raise-power`, `scram-restart` and `start-up` get a target of about 30 % until epic 3. The full power targets of the spec are untested in the meantime. Other recorded runs may change with the new steam generator; each is recorded anew only with the owner's approval.
- **Electrical output:** without a turbine there is none, so the estimate of #53 leaves the overview in M2.1.
- **Releases:** not tied to a milestone or epic; the owner merges to `main` when it suits. The live site may be without full power for a while.
- **ADRs:** M2.1 replaces the steam generator parts of ADR 0003 and ADR 0006 with ADR 0013. M2.4 rewrites ADR 0007, which leaves the level scrams out because the levels are automatic. ADR 0002 stays as the record of the MVP.
- **Research:** the reference plant notes hold almost nothing on the bypass, condenser and feedwater. Each milestone starts with its own research.
- **Engine:** epic 3 needs entropy from the water module, and an answer to the moisture of saturated steam that expands in a turbine.
- **`CLAUDE.md`:** the scope line changes from the MVP to this plan when this ADR is accepted.
- **GitHub:** a milestone is named `M<epic>.<step> <name>`. Epic 1 is the reactor, which came before this plan: M1.1 MVP and M1.2 Boron. What comes after the epics has no number.
- **Glossary:** new terms (bypass valve, relief valve, condenser, hotwell, makeup) land with the tickets that build them. "Secondary side" and "Electrical output" change then.
