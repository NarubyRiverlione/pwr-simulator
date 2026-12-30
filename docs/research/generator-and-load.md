# Generator and load

Research for M3.3 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md) ([#173](https://github.com/NarubyRiverlione/pwr-simulator/issues/173)), 30 December 2026. It follows [turbine-run-up.md](turbine-run-up.md). M3.2 was not built then. It is now, as [ADR 0021](../adr/0021-turbine-run-up.md) decided, so section 11 no longer applies. **Where the section "What the built M3.2 changes" differs from the rest, that section holds.**

## Verdict

- **Synchronising:** the operator trims the speed to 3001 to 3003 rpm and presses CLOSE; a check relay closes at 12 o'clock or says why not. No damage, no reflex game.
- **No voltage, excitation, reactive power or generator cooling.**
- **Load:** a setpoint in percent of full-load steam flow, from 5 %, at 1, 3 or 5 %/min.
- **Highest load: 60 % (A)**, about 65 % reactor power. The model itself would carry 100 %; the limit is a choice.
- **Reference temperature:** 291.7 °C + 17.3 K × load. Warning beyond 2.8 K. Rods follow a load change in seconds of lever; boron alone cannot quite keep 1 %/min.
- **Trips:** a turbine trip opens the breaker, and scrams above 50 % reactor power. Opening the breaker by hand is refused at load, so no overspeed control is needed.
- **Output** reads too high without extraction steam: about 880 MWe at 60 %, 1390 at 100 %.
- **Waiting:** synchronising to 60 % takes about an hour of plant time at 1 %/min, 6 minutes at 10× playback.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. **GEN** is the generic four-loop plant of [H1]. **(A)** marks a value that we choose. **HACK** marks a result of a throwaway copy of the engine in which a turbine draws load × 1908 kg/s × pressure / 70 bar from the steam generators; no speed, no trips, rods moved by a simple script. Load is in percent of 1908 kg/s. Pressures are absolute.

## What the built M3.2 changes

Added on 30 December 2026, after a comparison with the engine at `9e395f3` and with [#181](https://github.com/NarubyRiverlione/pwr-simulator/issues/181). **BUILT** marks a result of a throwaway script on that engine.

Still right: the built turbine sections give 64 MWe at 5 % load, 878 at 60 % and 1385 at 100 % (BUILT), as in section 7. The speed control holds 3000 rpm within 0.01 rpm (BUILT), so a trim to 3001 to 3003 rpm works.

| # | Section | Was | Now |
|---|---|---|---|
| 1 | 6, 9 | ticket 4 also lets a scram trip the turbine | built in #179; only the scram on a turbine trip is left |
| 2 | 6 | scram on a turbine trip above 50 % reactor power | proposed: at the moment the turbine trips, by hand included, not as long as it stands tripped. Every preset starts tripped, so otherwise the 100 % preset scrams at once, and the edge run `bypass-limit`, which settles at about 50 %, may too |
| 3 | 6 | the bypass takes the steam after a trip | not after "isolation valves shut" or "no cooling water pump", nor on lost vacuum. See the table below. Proposed: accept it, with an edge scenario |
| 4 | 6 | OPEN refused above 10 % load, as the rotor would overspeed | the built turbine valve has no travel time, so by its code the speed control should catch the rotor at any load (not run). The refusal stays proposed for another reason: a load rejection belongs to M3.4, with its bypass |
| 5 | 1, 3 | not covered | with the breaker closed, 500 rpm, 1500 rpm and the overspeed test are refused: the grid holds the speed |
| 6 | 8 | "Bypass near its limit" watched only while the bypass is open | still a false warning while the steam moves to the turbine: the bypass is a little open and the heat to the steam generators large. Proposed: subtract the heat that the turbine takes, from that warning and from "Room left" |
| 7 | 8 | one chapter "Turbine and load", run-up included, replaces chapter 5 | the run-up has its chapter 6. Proposed: chapter 5 goes, the run-up becomes 5, a new chapter 6 "Synchronising and load" starts at 3000 rpm, the cool down stays 7. The new chapter takes over the blocks of "Intermediate range high" and "Power range high, low setting" from chapter 5, without which the reactor scrams at 25 % power, and ends with the unloading and the open breaker |
| 8 | 8 | page "Generator" in three columns, as the other pages | the page "Turbine" has two rows of plates; the prototype starts from that |

**Steam cut off without a bypass** (BUILT): reactor raised on the bypass with the turbine tripped, ten minutes steady, then the isolation valves shut or all cooling water pumps stopped, followed for 15 minutes. Both give the same. Not run with the turbine on load.

| Reactor before | Peak steam | Steam relief valves | Safety valves open | Peak pressurizer | Reactor after | Scram |
|---|---|---|---|---|---|---|
| 32 % | 82.7 bar | fully open | 1 | 160.8 bar | 29 % | none |
| 41 % | 82.7 | fully open | 1 | 161.9 | 37 % | none |
| 45 % | 82.6 | fully open | 1 | 161.8 | 41 % | none |
| 49 % | 83.5 | fully open | 2 | 161.2 | 45 % | none |

The operator then has to insert rods, or the steam goes on to the atmosphere.

## 1. Synchronising

| Real plant | Tag | Source |
|---|---|---|
| Speed is at rated, reactor at 10 to 15 %, steam dump taking the rest | W4 | [M19] 19-8, 19-9 |
| Voltage, frequency and phase are matched; then the breaker closes | W4 | [M19] 19-9 |
| A check relay prevents closing out of step | W4 | [M6] 6-34 |
| Semi-automatic relay: closes at 0° on the synchroscope when it turns at 1 to 3 rpm "fast", switchyard 218 to 249 kV, generator within 10 kV of it, and CLOSE selected | W4 | [M6] 6-34 |
| Manual relay: within 10° | W4 | [M6] 6-34 |
| On closing, the control changes from speed to load by itself | W4 | [M113] 11.3-6, 11.3-7 |

For a two-pole machine the synchroscope turns once a minute for each rpm between rotor and grid (DER). So 1 to 3 rpm fast is **3001 to 3003 rpm**.

Done badly, the breaker closes with the rotor out of step: a torque shock on shaft, coupling and windings, and at worst a damaged generator. The relays are there so that it does not happen.

| Option | Operator | Waiting | Judgement |
|---|---|---|---|
| A. CLOSE at rated speed | one button | none | nothing is matched |
| **B. Speed trim and synchroscope with check relay (recommended)** | trims the speed, presses CLOSE, reads a refusal | up to 60 s at 1 rpm, 20 s at 3 rpm (DER) | the real step, without a way to break anything |
| C. B without the relay, with damage | hits a window of about 3 s at 1 rpm | same | the damage belongs to the faults; no playback but 1× would work |

Proposed (A):

- **Speed trim:** LOWER and RAISE, 1 rpm a press, 2995 to 3005 rpm, on top of the 3000 rpm of the speed control.
- **CLOSE** arms the relay. It closes at the next 12 o'clock. Refused with the reason when the speed is not 3001 to 3003 rpm or the turbine is tripped.
- **Why the relay is automatic:** the window is a second or so, shorter than the operator can hit at any playback above 1×.
- **Lost:** phase and voltage matching as acts, and the damage of a bad closure.

## 2. Generator

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Rating of a W4 unit (1800 rpm) | 1280 MVA, power factor 0.95, 22 kV | W4 | [M6] 6-30 |
| Cooling | hydrogen at 75 psig, stator windings with deionised water | W4 | [M6] 6-32 |
| Excitation | regulator in automatic holds terminal voltage, in manual field voltage | W4 | [M6] 6-33 |
| Operating limit | the MVA rating and a reactive capability curve, set by winding heat | W4 | [M6] 6-36, 6-37 |
| Electrical losses | 15 MW of 1243 MW to the generator, 1.2 % | GEN | [H1] A12 |

| Item | Gives the operator | Recommendation |
|---|---|---|
| Voltage and excitation | one match before closing, nothing on a fixed grid afterwards | **leave out**: the regulator does it |
| Reactive power | a setting that changes no other value without a grid that asks for it | **leave out** |
| Hydrogen, seal oil, stator water | readings that only matter when they fail | **leave out**, to the faults, as [turbine-and-support-systems.md](turbine-and-support-systems.md) |
| Breaker | CLOSE and OPEN | **in** |

**Electrical output** = (shaft power − 18 MW of rotor losses of M3.2) × 0.988 (A). Nil with the breaker open. It is the gross output; the plant's own use is M3.5.

## 3. Load by hand

| Real plant | Value | Tag | Source |
|---|---|---|---|
| On closing | load reference 5 % at 1 %/min, so that the generator does not motor | W4 | [M113] 11.3-8 |
| Same, GE control | operator raises at once, to clear the motoring alarms | W4 | [M115] 11.5-15 |
| Minimum load picked up | about 60 MWe | W4 | [M19] 19-9 |
| Load rates of the GE control | 0.5, 1, 3 and 5 %/min going up, no limit going down | W4 | [M115] 11.5-9 |
| Rate set by | turbine loading curves, fuel conditioning, the grid | W4 | [M19] 19-9 |
| Rod control in automatic is designed for | 5 %/min and 10 % steps, within 2.8 K of the programme | W4 | [M81] 8.1-1 |
| Dilution and flux shape | sustained changes above 1 to 2 %/min are not possible | W4 | [M19] 19-10 |
| Load following, grid requirements | 1 to 5 %/min in France; designs up to 5 %/min between 50 and 100 %; the European Utility Requirements ask 3 %/min | PWR | [N1] |
| Fuel, first ramp after refuelling | about 3 to 4 % per **hour** above a threshold of 20 to 50 % | PWR | [E1], search extract only |
| Reverse power trip | after 30 s | W4 | [M113] 11.3-6 |
| Load feedback | first stage (impulse) pressure, which follows steam flow | W4 | [M113] 11.3-9 |

Proposed (A):

- **Setpoint in percent** of full-load steam flow, by a knob, 5 to 60 %. The load control holds that flow whatever the steam pressure. Turbine load on an LCD in percent, output in MWe.
- **Change from speed to load by itself** at breaker closing, with the load at 5 % at once (95 kg/s).
- **Rate:** 1, 3 or 5 %/min, the same up and down, 1 at the start.
- **Minimum load 5 %.** No reverse power trip: with a 5 % floor the generator cannot motor.
- **No droop:** the grid frequency is fixed.

### What limits the rate

| Limit | Allows | In the model |
|---|---|---|
| Operator with rods | about 10 %/min: 48 steps/min against about 15 pcm per % (DER) | yes |
| Operator with boron only | 0.9 %/min up by diluting (13.5 pcm/min), 2.5 %/min down by borating (38 pcm/min) (DER) | yes |
| Xenon | does not limit the rate; it asks for hours of correction afterwards (section 6) | yes |
| Turbine metal | 5 %/min at most on the GE control | no, as in M3.2 |
| Fuel | 3 to 4 %/h on new fuel | no |

So the operator is the limit, and 5 %/min is the fastest offered. A fuel limit would put 30 to 60 % at 8 to 10 hours of plant time, which is what the owner did not want.

### Why each automatic action

| Action | Why not left to the operator |
|---|---|
| Load control holds the steam flow | it could be left: pressure moves slowly. Without it the operator trims a valve against the pressure all the way up, and the reference temperature has no steady input. A real control does it |
| Ramp to the setpoint at the chosen rate | it could be left to a knob. The rate is the decision; turning for an hour is not |
| 5 % at breaker closing | a generator at no load on the grid swings into motoring within seconds |
| Breaker opens on a turbine trip | without it the grid holds the rotor at 3000 rpm with no steam, which heats the blades. A real plant does it at once or after 30 s [M6] 6-34 |

## 4. From the bypass to the turbine

From the 10 % preset, at 1 %/min. The bypass stays in automatic and needs no touch: it closes by as much as the turbine takes.

| Step | Operator | Plant | Plant time |
|---|---|---|---|
| 1 | rods out to about 15 % reactor power | bypass opens further | a few minutes |
| 2 | reset the turbine and run up (M3.2) | bypass gives up 22 kg/s | 10 min |
| 3 | trim to 3002 rpm, CLOSE | 5 % load | 1 min |
| 4 | load setpoint to 15 % | bypass shuts, about when load reaches reactor power less 1 or 2 % (HACK) | 10 min |
| 5 | raise load; keep the coolant on the reference temperature with rods or by diluting | reactor power follows the steam by itself; steam pressure falls below 76.3 bar, so the bypass stays shut | 15 to 60 %: 45 min |
| 6 | second condensate pump above about 50 % load | one pump passes 954 kg/s | |

About **70 minutes** in all, 7 at 10×. At 3 %/min step 5 takes 15 minutes, at 5 %/min 9.

On the way down: lower the setpoint, rods in or borate, open the breaker at 5 %. With the rods still, the coolant warms until the pressure passes 76.3 bar, and the bypass takes the difference.

A bypass left in manual keeps its opening and passes steam beside the turbine, so the reactor goes higher than the load asks. The procedure checks automatic before step 3.

### How far in M3.3

In the HACK the plant loads from 0 to 100 % on the programme without a scram: at 100 % reactor power 102 %, coolant 309.2 °C, steam 70.4 bar, level on programme, condenser 70 mbar. The stand-in heater and the deaerator heating scale with the load, so they stand in for extraction steam at any load. Nothing in the model sets a limit, apart from the second condensate pump above about 50 % and the second feed pump above about 67 %.

| Option | For | Against |
|---|---|---|
| **60 % (A, recommended)** | shows the scram above 50 %; one feed pump is enough; leaves 100 % as the goal of M3.4 | an artificial end stop |
| 100 % | no end stop | turbine exhaust 22 % water, output 1390 MWe, start-up feed pump after a scram not checked, M3.4's "Done when" half done without its balances |
| 50 % | the bypass limit region only | reactor power just passes 50 %, little room for the scram |

At 60 % turbine load the reactor is at about 65 % (HACK): the steam flow per percent of reactor power is less at part load, as the feedwater is colder. The 30 % of today and the 44 % of the bypass no longer limit, as turbine and bypass add up.

## 5. Reference temperature

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Real input | turbine first stage pressure gives Tref | W4 | [M81] 8.1-3 |
| Programme, W4 training plant | 291.7 to 307.1 °C (557 to 584.7 °F) | W4 | [M103] 10.3-4 |
| Full power average of our plant | 309 °C | DER | [reference-plant.md](reference-plant.md) |
| Automatic rods start and stop | ±0.8 K (1.5 °F), stop at 0.6 K | W4 | [M81] 8.1-8 |
| Design band in transients | ±2.8 K (5 °F) | W4 | [M81] 8.1-1 |
| Steam dump dead band | 2.8 K (5 °F) | W4 | [steam-and-bypass.md](steam-and-bypass.md) |

**Programme:** Tref = 291.7 + 17.3 K × load / 100 (A), with no lag. It gives 70.4 bar of steam at 100 % (DER), which is the sister plants' 70 bar.

**Warning "Coolant off programme"**, yellow (A): on above 2.8 K either way, clears at 2.0 K. Watched only with the breaker closed and the bypass shut. While the bypass is open it holds 76.3 bar, and the coolant then lies off the programme by itself (up to about 2.5 K at 5 % load with 15 % reactor power).

### How large the error may be

| Error | What happens |
|---|---|
| within 0.8 K | what an automatic rod control holds |
| coolant too hot, about 1 K at 20 % load, 3 K at 60 % | steam pressure passes 76.3 bar and the bypass opens (DER) |
| 2.8 K | the warning; about 3 bar of steam pressure |
| 6 K cold at 15 % load, more higher up | 288 °C: **rod withdrawal is blocked** ([ADR 0007](../adr/0007-protections-alarms-and-session-limits.md)). The way back is less load or dilution |

With the rods still, the reactor follows the steam and the coolant cools about 0.7 K for each percent of load. HACK: loading from 5 to 40 % without rods gives 288 °C at about 20 % load and 280 °C at 40 %, no scram. A step of 10 % at 35 % drops the coolant 3.4 K, 5 K under the new reference. So the warning comes about 4 % of load after the rods stop following, 4 minutes at 1 %/min, and well before the block.

### Work during a load change

| Change | Reference | Reactivity (DER) | By rods | By diluting |
|---|---|---|---|---|
| 10 % load | +1.7 K | about 150 pcm | about 20 steps, under half a minute of lever | 3300 L, 11 min |
| 15 to 60 % reactor | +7.8 K | about 800 pcm | 1 to 2 minutes of lever, in bursts | 18,000 L, about an hour |

Rods: a pull every few minutes at 1 %/min. Boron: 1 %/min asks 15 pcm/min and dilution gives 13.5, so boron alone falls behind slowly; rods lead and boron brings them out again. A real plant keeps the rods nearly out [M19] 19-10 and has insertion limits, about 90 steps on bank D at 50 % [M84] 8.4-4. The model has no flux shape, so neither is proposed.

**Xenon** after 10 to 60 % (HACK, from the steady xenon of 10 %): it falls about 50 pcm in 3 hours, then rises about 85 pcm an hour and is up 700 pcm after 13 hours. Holding load for a shift therefore takes dilution: about 2000 L an hour (DER).

## 6. Trips

| Trip | Caused by | Does |
|---|---|---|
| **Turbine trip** | the causes of M3.2: by hand, overspeed, condenser pressure, no cooling water, lube oil, isolation valves shut, scram | shuts the turbine valve, opens the breaker, load setpoint to 5 %; scrams above 50 % reactor power; the bypass takes the steam |
| **Generator trip** | in M3.3 only as part of the turbine trip. Electrical protections come with the faults | opens the breaker |
| **Scram** | as now | trips the turbine |

A real plant scrams on a turbine trip above 10 %, or above 50 % with the permissive P-9 [M122] 12.2-7, 12.2-11. Every turbine trip also trips the generator, some after 30 s to use the trapped steam and hold the pumps [M6] 6-34. A real plant also trips the turbine on high steam generator level and on loss of both feed pumps, and runs it back near the delta T trips [M113] 11.3-5, 11.3-6, 11.3-10. None of these is taken (A): the level scram, the delta T warnings and the feed pump trips already tell the operator.

**P-9 goes on reactor power**, as in [M122], not on turbine load.

### What the bypass does with a trip below 50 %

The bypass stays on pressure control until M3.4. HACK, trip after 30 minutes steady:

| Load | Reactor before | Peak steam | Steam relief valves | Peak pressurizer | Reactor after |
|---|---|---|---|---|---|
| 15 % | 19 % | 77.6 bar | shut | 159.0 bar | 16 % |
| 20 % | 25 % | 78.2 | shut | 159.4 | 23 % |
| 30 % | 36 % | 78.9 | 17 % open, briefly | 161.5, "pressure high" | 32 % |
| 42 % | 48 % | 79.6 | 48 % | 161.8, pressurizer relief valve lifts 2 s | 44 % |
| 45 % | 51 % | 79.7 | 56 % | 161.8, same | 45 % |

No safety valve lifts and nothing scrams, also at 60 % load without the P-9 scram (steam 80.5 bar, relief 95 %). Above about 40 % load before the trip, the bypass ends fully open with the relief valves helping. The operator then has a real task: rods in until the bypass can take it, or the storage tank drains. The valve opens in 5 s but its controller needs a large pressure error, which is why the relief valves open already from about 25 % load. M3.4's average temperature mode cures that.

After the trip the bypass holds 76.3 bar. The coolant ends above the no-load 291.7 °C as long as the reactor makes power, which is right until the operator inserts rods.

**Why the P-9 scram is automatic:** the model survives without it. It is in because [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md) decides it and real plants do it: above the setpoint the steam has nowhere to go but to the atmosphere. **Why a scram trips the turbine:** the turbine would draw the coolant down within seconds.

### Overspeed on a load loss

With the steam still coming, the rotor of 6 GJ speeds up fast (DER):

| Output lost | to 3090 rpm (103 %) | to 3300 rpm |
|---|---|---|
| 60 MW | 6 s | 21 s |
| 880 MW | 0.4 s | 1.4 s |

A real Westinghouse plant shuts governor and intercept valves at 103 %, and when the breaker opens above a preset power [M113] 11.3-3, 11.3-4. In M3.3 load can only be lost through the breaker, so:

- **A turbine trip** shuts the valve at once: no overspeed.
- **OPEN by hand is refused above 10 % load** (A), with "unload first". Below that the speed control, already automatic, catches the rotor.
- **Why the speed control takes over by itself after OPEN:** seconds.

So no overspeed controller. Lost: the load rejection, where the unit stays on its own load. It belongs to M3.4 (bypass) and M3.5 (own power).

## 7. Turbine and output without the separator

Turbine model as M3.2: section efficiencies 0.77 and 0.73, pressure between them 12.5 bar × flow / 1908, condenser pressure from the engine's condenser with all cooling water. Steam pressure with the coolant on the programme (DER, throwaway script with the engine's IF97 and entropy added; it reproduces the IF97 check values of [turbine-run-up.md](turbine-run-up.md) section 4).

| Reactor power | Steam flow | Steam | Condenser | Exhaust moisture | Work | Output | Of reactor heat |
|---|---|---|---|---|---|---|---|
| 15 % | 241 kg/s | 75.3 bar | 17 mbar | 25 % | 856 kJ/kg | 186 MWe | 35 % |
| 30 % | 502 | 74.4 | 21 | 25 % | 836 | 397 | 38 % |
| 50 % | 875 | 73.2 | 29 | 24 % | 810 | 683 | 40 % |
| 65 % | about 1170 | 72.4 | 37 | 23 % | 790 | about 900 | 40 % |
| 100 % | 1908 | 70.3 | 63 | 22 % | 745 | 1386 | 41 % |

At 60 % turbine load (1145 kg/s, reactor about 65 %) the output is about 880 MWe (interpolated).

**Check against GEN** [H1] A12, by hand: 2021 kg/s of dry steam at 61.9 bar, 95 mbar. Without separator or reheat the sections give 215 and 489 kJ/kg, so 434 + 988 = **1422 MW** of shaft power against **1249 MW** published, 14 % more. Exhaust moisture 21 % against 10 %.

The cause is the stand-in heater, not the efficiencies (with the published flows they reproduce the balance within 2 %, [turbine-run-up.md](turbine-run-up.md)). A real plant takes about a third of the steam out of the turbine to heat the feedwater. Ours heats it for free, so all the steam goes to the condenser and does work all the way, and "of reactor heat" reads 40 % against 33.6 % of GEN. Scaled to Sizewell B's about 1245 MWe [turbine-and-support-systems.md](turbine-and-support-systems.md), the 100 % figure is 11 % high.

| Option | For | Against |
|---|---|---|
| **Show what the turbine does (recommended)** | no invented factor; M3.4 replaces it | the MWe reading falls when M3.4 lands, and any recorded run with it |
| Multiply by about 0.87 (A) | plausible MWe now | a factor without a source, and the energy balance has to name what it removes |

Wet steam costs no efficiency and does no damage (A). The heat balance of the secondary side gains the shaft work as an output; the water balance gains the turbine's flow into the condenser.

## 8. Board, presets, procedure and scenarios

Not tried in the browser. A throwaway prototype at 1920 and 1280 px comes before the tickets.

**A new page "Generator"**, key 8, three columns as the other pages. The Turbine page is full after M3.2.

| Synchronising | Load | Reference temperature |
|---|---|---|
| Synchroscope dial and slip (rpm) | Load setpoint: knob | Reference temperature, LCD |
| Speed trim: LOWER, RAISE | Rate: 1, 3, 5 %/min | Coolant average, LCD |
| Breaker: CLOSE, OPEN, lamp | Turbine load, LCD with scale | Difference, LCD with scale, yellow beyond 2.8 K |
| Status LCD with the refusal | Electrical output, MWe | |

- **Reactor and Primary loop pages:** the reference temperature beside the coolant average, as that is where the rods and the boron are.
- **Secondary overview:** a generator at the end of the turbine, with breaker lamp and MWe. It opens the page.
- **1280 px:** the three columns are no wider than those of the Turbine page; the synchroscope and eight entries in the page navigation are what to try.
- **Warnings that need a change:** "Bypass near its limit" compares the heat to the steam generators with the bypass limit, and would stand all through loading (HACK). It is to be watched only while the bypass is open. "Turbine" row gains nothing else.

**Presets** (A): as M3.2, every preset has the turbine tripped; breaker open, setpoint 5 %, rate 1 %/min. No preset on load; the 100 % preset stays hidden until M3.4.

**Procedure:** a new chapter from the 10 % preset, "Turbine and load": run up, synchronise, move the steam, load to 60 % on the reference temperature, and back to an open breaker. It replaces chapter 5 "To about 30 % on the bypass", which is not how a plant is run once it has a turbine.

**Scenarios for "Done when"**

| Golden | Shows |
|---|---|
| `load-up`: from 10 %, run up, synchronise, 15 % load, on to 60 % with rods, hold | bypass shut; coolant within 2.8 K of the reference; output; water and energy balance |
| `trip-low-load`: at 20 % load, trip by hand | no scram, reactor keeps running, bypass takes the steam, no relief valve |
| `trip-high-load`: at 60 % load, trip by hand | reactor above 50 %: scram, turbine and breaker open, bypass back to little |

Edge: loading without rods, up to the warning and the withdrawal block; CLOSE refused out of speed; OPEN refused at load; trip just below 50 % reactor power, through the relief valves; bypass in manual while loading; unload and open the breaker.

The done-when line "a trip at low load keeps the reactor running, and one above 50 % scrams it" is met by the last two golden runs; the model reaches 65 %.

## 9. Tickets

| # | Ticket | After |
|---|---|---|
| 1 | Load control: the turbine takes steam on a setpoint, balances, electrical output, bypass limit warning. Breaker without synchronising yet | M3.2 |
| 2 | Synchronising: speed trim, synchroscope, check relay, page "Generator" | 1 |
| 3 | Reference temperature, difference and warning | 1 |
| 4 | Scram on a turbine trip above 50 % | 1 |
| 5 | Procedure, overview, golden scenarios, glossary | 2, 3, 4 |

An ADR with the owner's answers comes before ticket 1.

## 10. For M3.4 and M3.5

- **M3.4:** the average temperature mode of the bypass would avoid the relief valves in section 6. The stand-in heater is worth about 1600 MW at 100 % and makes the output high (section 7). Exhaust 22 % water without separator. Second feed pump above about 67 % load. Gland steam seals itself above about 40 % [M74]. A real plant puts the steam dump in temperature mode once its valves are shut, and rods in automatic at 15 % [M19] 19-9. Rod insertion limits are not modelled.
- **M3.5:** the generator feeds the plant through the unit auxiliary transformer; on a generator trip the buses transfer fast to the startup transformers, and some trips hold the breaker 30 s [M6] 6-34, 6-35.

## 11. If Q170 is answered otherwise

| Question | What changes here |
|---|---|
| Q170.2, a turbine valve by hand | load by valve could replace the load control; the case for the control in section 3 stands |
| Q170.3, metal temperature | the load rate would be tied to it |
| Q170.5, 57 kg/s no-load | the 18 MW of losses becomes about 47 MW, output lower by 29 MW |
| Q170.6, no trip on scram in M3.2 | ticket 4 adds it, as at load it is needed |
| Q170.8, turbine presets running | a preset at 3000 rpm could start at synchronising |
| Q170.1, .4, .7 | nothing |

## Open questions

Answered by the owner on 30 December 2026 in [ADR 0022](../adr/0022-generator-and-load.md), all as recommended.

1. **How much of synchronising?** Recommended: speed trim, synchroscope and check relay (option B).
2. **Voltage, excitation, reactive power, generator cooling?** Recommended: all left out. The alternative is one voltage knob with a kV reading to match before CLOSE.
3. **Load rates?** Recommended: 1, 3 and 5 %/min chosen by the operator, no fuel or metal limit.
4. **Highest load in M3.3?** Recommended: 60 %. The alternative is no limit, up to 100 %.
5. **Reference programme and warning?** Recommended: 291.7 to 309 °C on load, warning beyond 2.8 K while the bypass is shut.
6. **Output that reads high?** Recommended: show it as computed until M3.4, no correction factor.
7. **OPEN of the breaker at load?** Recommended: refused above 10 %. The alternative lets the operator cause a load rejection without its M3.4 bypass.
8. **P-9 on reactor power at 50 %, at the moment of the trip, no other new turbine trips?** Recommended: yes.
9. **Procedure chapter 5, to 30 % on the bypass?** Recommended: drop it; a chapter "Synchronising and load" follows the run-up. The golden run on the bypass stays.

## Gaps

1. Sizewell B: nothing on synchronising, load control, rates, programme or trips.
2. A 3000 rpm generator: no synchronising band; 1 to 3 rpm of a synchroscope is from a 60 Hz plant and is taken as it stands.
3. No published turbine loading curve with numbers; the figures of the manual sections were not seen.
4. Fuel ramp limits only from a search extract.

## How the sources were read

On 30 December 2026. **The manual sections** were read from copies that the owner downloaded by hand, as nrc.gov refuses automated fetches, as extracted text: [M19] and [M84] and [M113] in full, [M6], [M74], [M81], [M103], [M115] and [M122] in the passages cited. §7.3 and §11.2 were searched or read in part and add nothing to the earlier research. No figure was seen. [H1] values are those of [turbine-run-up.md](turbine-run-up.md) and [turbine-and-support-systems.md](turbine-and-support-systems.md), not reopened. Of [N1] the text was extracted with a throwaway script and the passages on ramp rates read. [E1] is a web search extract. The calculations are this research's own, from a throwaway copy of the engine (not committed).

## Sources

- **M6** NRC, Westinghouse Technology Systems Manual §6.0, *Electrical Distribution*: <https://www.nrc.gov/docs/ML1122/ML11223A234.pdf>
- **M74** Same, §7.4, *General Electric Turbine and Auxiliaries*: <https://www.nrc.gov/docs/ML1122/ML11223A249.pdf>
- **M81** Same, §8.1, *Rod Control System*: <https://www.nrc.gov/docs/ML1122/ML11223A252.pdf>
- **M84** Same, §8.4, *Rod Insertion Limits*: <https://www.nrc.gov/docs/ML1122/ML11223A256.pdf>
- **M103** Same, §10.3, *Pressurizer Level Control*: <https://www.nrc.gov/docs/ML1122/ML11223A290.pdf>
- **M113** Same, §11.3, *Westinghouse Electrohydraulic Control System*: <https://www.nrc.gov/docs/ML1122/ML11223A295.pdf>
- **M115** Same, §11.5, *General Electric Electrohydraulic Control*: <https://www.nrc.gov/docs/ML1122/ML11223A298.pdf>
- **M122** Same, §12.2, *Reactor Protection System, Reactor Trip Signals*: <https://www.nrc.gov/docs/ML1122/ML11223A301.pdf>
- **M19** Same, §19.0, *Plant Operations*: <https://www.nrc.gov/docs/ML1122/ML11223A342.pdf>
- **H1** Sargent & Lundy, *Heat Balance Model Analysis*, SL-017758: <https://lwrs.inl.gov/content/uploads/11/2024/08/HeatBalanceModelAnalysis.pdf>
- **N1** OECD NEA, *Technical and Economic Aspects of Load Following with Nuclear Power Plants*, 2011: <https://www.oecd-nea.org/upload/docs/application/pdf/2021-12/technical_and_economic_aspects_of_load_following_with_nuclear_power_plants.pdf>
- **E1** EPRI reports on power ramp limits after refuelling (search extract only): <https://restservice.epri.com/publicdownload/000000000001000847/0/Product>
