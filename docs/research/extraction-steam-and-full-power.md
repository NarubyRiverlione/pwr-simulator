# Extraction steam and full power

Research for M3.4 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md) ([#174](https://github.com/NarubyRiverlione/pwr-simulator/issues/174)), 30 December 2026. The recommendations of [turbine-run-up.md](turbine-run-up.md) are assumed, since decided in [ADR 0021](../adr/0021-turbine-run-up.md), as are those of [turbine-and-support-systems.md](turbine-and-support-systems.md). [generator-and-load.md](generator-and-load.md) (M3.3, not decided either) landed while this was written; its load control and its highest load of 60 % are assumed too. Bar is absolute, flows are for the plant.

## Verdict

- **Feed heating:** one low pressure heater, the deaerator, one high pressure heater, all on extraction steam of the turbine. Their drains run into the deaerator. No controls, no heater drain pumps. The stand-in heater goes.
- **Moisture separator and reheater:** the separator works by itself; one reheat stage on main steam with one switch for the operator.
- **Output at 100 %:** about **1217 MWe** gross at 3411 MWt and our condenser (37 mbar). The same model on the published balance gives 1214 MWe against 1228 MWe.
- **Bypass:** add a TEMPERATURE mode. With it a step from 100 % to 50 % load needs no scram and lifts no steam relief valve. Below 40 % the reactor stays far above the load until the operator puts rods in.
- **Scram on steam flow above feedwater flow:** add it. After both feed pumps are lost it scrams at 18 s instead of 31 s and saves 26 t of water.
- **Start-up feed pump:** 30 kg/s is enough, no steam generator runs dry, but the level is off the scale for 2 hours. Proposed: 60 kg/s, 35 minutes.
- **`hold-power-100`** runs again once the turbine takes the steam. One warning then stands by design, and the delta T limit needs a new value.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, PWR, DER, ASM. **GEN** is the published balance of a generic four-loop plant [H1]. **(A)** marks a value that we choose.

## 1. Heat balance at 100 %

No heat balance of Sizewell B was found. The closest public figures: two 3000 rpm turbines, 1188 MWe net [E1], about 1245 MWe gross [T1]. The hand check is therefore against GEN, the balance the earlier turbine research used.

### The published balance, by hand (GEN [H1, page A12])

| Item | Value | Converted |
|---|---|---|
| Reactor and pumps | 3651.5 MWt | |
| Steam and feedwater | 16.04 million lb/h, final feed 440.9 °F | 2021 kg/s, 227 °C |
| Heat in that water | 2021 × (2785 − 978 kJ/kg) | 3652 MW ✓ |
| Moisture removed by the separators | 4 × 331,167 lb/h | 167 kg/s |
| Reheat steam, first stage (extraction) and second (main steam) | 4 × 135,811 and about 4 × 200,400 lb/h | 68 and 101 kg/s |
| LP turbine exhaust | 8.35 million lb/h | 1052 kg/s |
| Heater drain pumps | 4.73 million lb/h | 596 kg/s |
| Shaft power | 398.4 (HP) + 285.6 + 284.2 + 280.4 (LP) | 1248.6 MW |
| Mechanical and electrical losses | 5.7 + 14.8 | 20.5 MW |
| Gross output | 1248.6 − 20.5 | 1228.1 MWe ✓ |

### The reduced model on the same inputs (DER)

| | Model | GEN |
|---|---|---|
| Moisture removed by the separator | 167 kg/s | 167 kg/s |
| Reheat steam | 169 kg/s | 169 kg/s (two stages) |
| LP exhaust | 1062 kg/s | 1052 kg/s |
| Shaft, HP and LP | 388 and 847 MW | 398 and 850 MW |
| Gross output | 1214 MWe | 1228 MWe (−1.1 %) |

### Ours (DER)

3411 + 14 MW of pumps = 3425 MW, steam generators at 70 bar (coolant average 309 °C with the 150 MW/K that is built).

| Point | Flow kg/s | Pressure bar | °C | kJ/kg |
|---|---|---|---|---|
| Steam from the generators | 1907 | 70 | 286 | 2773 |
| to the reheater | 164 | 70 | 286 | 2773 |
| to the HP turbine | 1743 | | | |
| HP extraction to the HP heater | 236 | 26.5 | 227 | 2634 |
| HP exhaust, 12.6 % moisture | 1507 | 12.5 | 190 | 2535 |
| of it to the deaerator | 53 | to 7 | | |
| Separator drain | 174 | 12.5 | 190 | 807 |
| LP inlet, reheated | 1279 | 12.3 | 263 | 2964 |
| Water drained inside the LP turbine | 90 | | | about 1000 |
| LP extraction to the LP heater | 231 | 4 | | 2793 |
| Exhaust, 10 % moisture | 959 | 0.037 | 28 | 2306 |
| Condensate | 1279 | | 28 | 116 |
| after the LP heater | 1279 | | 141 | |
| Deaerator outlet | 1907 | 7 | 165 | 697 |
| Feedwater | 1907 | | 227 | 977 |

Drains: reheater (164 kg/s, saturated at 70 bar) into the HP heater; HP heater (400 kg/s, cooled to 175 °C) and separator into the deaerator; LP heater (cooled to 38 °C) into the condenser.

| Closing | |
|---|---|
| Water into the deaerator | 1279 + 53 + 236 + 164 + 174 = 1907 kg/s (rounded) |
| Water into the condenser | 959 + 231 + 90 = 1279 kg/s (rounded) |
| Heat | 3425 = shaft 390 + 847 + to the sea 2188 MW |
| Output | 1237 − 20 (losses, A) = **1217 MWe** |
| Condenser | 2188 MW gives 27.6 °C in the condenser of ADR 0014, about 37 mbar |

With a condenser at 95 mbar, as GEN has, the same model gives 1158 MWe. No value is fitted to the Sizewell figures; 1217 MWe gross lies between them, and the plant's own use (M3.5) comes off it.

### Model

| Value | | Tag |
|---|---|---|
| Section efficiencies | HP 0.77, LP 0.73, as in the run-up research | (A) |
| Extraction pressures at full load | HP 26.5 bar (ADR 0013), deaerator 7 bar (ADR 0015), LP 4 bar; each in proportion to the turbine flow | (A) |
| LP internal water drain | 7 % of the LP inlet, to the condenser. Without it the LP shaft power is some 140 MW short | (A), from GEN |
| Separator | takes 95 % of the moisture | GEN |
| Reheater outlet | 263 °C at every load | GEN |
| Moisture costs efficiency | LP efficiency × (1 − mean moisture) / 0.95, a form of the Baumann rule, not sourced | (A) |
| Heater time constant | 60 s, as built | ADR 0013 |

Lost by this: five of the seven heaters and the first reheat stage (GEN has them for efficiency), shell masses and level control of heaters and separator, the pressure drop in the extraction lines, and a choked exhaust at a deep vacuum.

## 2. Moisture separator and reheater

The high pressure exhaust is wet. The separator takes the water out with chevron plates; the reheater then superheats the steam with main steam in tubes [M73 7.3-9, 7.3-10]. A Westinghouse unit has a first stage on extraction steam as well [M73], [M71 7.1-2].

The operator of a real plant:

- warms the reheaters with blanketing steam during the heat-up [M190 19-6];
- puts the reheat control to AUTO at 1800 rpm [M190 19-8, 19-9];
- presses RAMP at 35 % power; the valves then open over one hour [M114 11.4-1];
- on a GE machine, opens the main steam supply at 15 % load; it modulates to 60 % [M74 7.4-12].

| State at 100 % (DER) | Exhaust moisture | Output |
|---|---|---|
| Separator and reheater | 10 % | 1217 MWe |
| Separator only | 15 % | 1210 MWe |
| Neither, with extraction | 20 % | 1141 MWe |

**Proposed:** the separator always works. The reheater is one switch, "Reheater steam", OFF or ON, with the LP inlet temperature and the exhaust moisture as readings. Switched on, its share rises to full in 10 minutes (A). Its steam flow follows the LP flow, so a turbine trip ends it without any automatic action. A warning "Exhaust moisture high" from 13 % (A).

Why in at all: it is the one step M3.4 gives the operator on the turbine side. It is worth little output; its effect is the moisture.

## 3. Feedwater heaters and deaerator

**How many:** one LP heater and one HP heater, plus the deaerator as it is. Real plants have six or seven stages [M72 7.2-4], [H1]; they give the operator nothing to do.

| | As built | M3.4 |
|---|---|---|
| Stand-in heater | heat from outside, follows all steam flow | **HP heater** on HP extraction: saturation temperature at 26.5 bar × turbine flow / full, never below the deaerator |
| LP heating | none, the deaerator does it | **LP heater**: at full load to 141 °C, on the same law with 4 bar, never below the condensate |
| Deaerator heating | from outside, a switch, up to 100 MW above the condensate | with the turbine loaded: from HP exhaust and the drains, by itself. Below that: the switch as it is, to 105 °C |
| Feedwater on the bypass, no turbine | heated by the stand-in | deaerator temperature only |

**Low load.** The switch stands for auxiliary steam and stays: at cold shutdown there is no steam of our own, and the heat-up is unchanged. The changeover needs no action, as the higher pressure wins through a check valve. Above about 17 % turbine load the extraction pressure is over the 1.2 bar of 105 °C.

**Drain pumps.** A real plant pumps the drains forward with two heater drain pumps: the first from about 30 %, the second before 90 %, and one alone limits it to 90 % [M72 7.2-5, 7.2-15]. In the model the drains flow to the deaerator on pressure. Left out; candidate for "Nice to have".

**Trips.** A real plant trips on heater and separator levels; without levels there are none.

## 4. Bypass on the coolant temperature

A Westinghouse dump has a steam pressure mode and an average temperature mode, chosen by the operator; the latter is normal above about 15 % load [M112 11.2-4].

| Controller | Error | Opening | Trips open at | Source |
|---|---|---|---|---|
| Load rejection | Tavg − reference from the turbine load, dead band 2.8 K | 6.8 %/K (PWR) | 5.9 and 9.1 K | [M112], [steam-and-bypass.md](steam-and-bypass.md) |
| Turbine trip | Tavg − no-load temperature, no dead band | 3.2 %/K | 7.7 and 15.4 K | same |

Real arming: a step over 10 % or a ramp over 5 %/min arms the load rejection controller, which then stays armed until the operator resets it [M112 11.2-5, 11.2-6].

**Proposed:**

- A selector PRESSURE / TEMPERATURE on the bypass plate. The operator takes TEMPERATURE after loading above 15 %, and PRESSURE before a cool down.
- One controller with the two settings of the table; a tripped turbine picks the second. It opens by itself: the valves must move within 2 to 3 s [M112 11.2-7], which no operator can do.
- No arming and no reset. They guard against a failed temperature signal, which the model does not have.
- The reference temperature and the turbine load signal are those of M3.3.
- The existing shut-offs stay (coolant below 289.4 °C, condenser).

**Limit on low steam generator level.** A real plant shuts nine of the twelve valves after 5 minutes below 11.5 % [M112 11.2-6, 11.2-7]. ADR 0012 names it. In our one case with such a level, lost feed, the bypass already passes less than the three valves that stay: the limit does nothing that shows. **Proposed: move it to "Nice to have".**

## 5. Scram on steam flow above feedwater flow

| | |
|---|---|
| Trip | steam flow above feedwater flow by 1.5 million lb/h in a steam generator **and** level below 25.5 % [M122 12.2-7, table 12.2-17], [M111 11.1-5] |
| Ours | difference above **756 kg/s** (four times 189 kg/s; one lumped steam generator) and level below 25.5 % |
| Goes with | the low level scram at 11.5 %, which stays; it is the earlier of the two |
| Blocks | none [M122 12.2-7] |
| Reference plant | W4. Whether Sizewell B has it was not found |

Measured on the engine from 100 %, with a steam draw in place of the turbine:

| Lost | Level below 25.5 % | Scram today, at 11.5 % | With the new scram |
|---|---|---|---|
| Both feed pumps | 18 s, 163 t of water left | 31 s, 137 t | 18 s |
| One feed pump (difference 630 kg/s) | 55 s | 97 s | no: below 756 kg/s |

The operator cannot act in 18 s, so it is automatic.

## 6. To 100 %

The M3.3 research recommends 60 % load (about 65 % reactor power) as the highest. From there to 100 %:

| Step | Operator | Reading |
|---|---|---|
| 1 | Condensate pump 2 ON before 70 % load (M3.3 does it at 50 %: without extraction the condensate is the whole steam flow) | one pump carries 954 kg/s, 75 % of the condensate |
| 2 | Feed pump 2 ON before 65 % | one pump carries 1278 kg/s, 67 % of the feedwater |
| 3 | Bypass shut; selector to TEMPERATURE | |
| 4 | Reheater steam ON at 35 % load or more | LP inlet temperature rises to 263 °C, moisture falls |
| 5 | Raise load in steps of 10 %; withdraw rods to hold the coolant at its reference; dilute when bank D nears the top | coolant average 309 °C at 100 % |
| 6 | At 100 %: check | power not above 100 %, delta T below its alarm, 1217 MWe |

**Rate.** A real plant holds 1 to 2 %/min to keep the axial flux in bounds [M190 19-10]; the control system of the design handles 5 %/min [M81 8.1-1]. The model has no axial flux. The M3.3 research offers 1, 3 and 5 %/min. **Proposed:** the procedure says 3 %/min from 60 %; no new limit. The load percent has to mean the HP turbine flow, 1743 kg/s at full load, instead of 1908 kg/s.

**Reactivity (DER).** From 40 % to 100 % the fuel and coolant take back about 900 pcm: mostly rods, the rest boron. Xenon then moves over hours; that is trimming, not waiting.

**Pumps.** Thresholds 1 and 2 are physics of the built pumps, not new trips: with one feed pump at high load the level falls, and section 5 shows where that ends.

## 7. A large load drop

### Method

A scratch copy of the engine, not committed: the turbine as a steam draw proportional to pressure, the bypass by each law, everything else as built. Simplified: feedwater follows all steam flow, the trip-open steps are one, and no automatic rod control exists, as in the plant. Read the figures as sizes.

### Step from 100 % load, no operator

| Load after the step | PRESSURE mode | TEMPERATURE mode |
|---|---|---|
| 90 % | no relief valve | no relief valve |
| 70 % | no relief valve | no relief valve |
| 60 % | steam relief open 2 minutes | no relief valve |
| 50 % | steam relief open 4 minutes | **no relief valve, bypass full, reactor settles near 90 %** |
| 40 % | relief stays open | relief stays open, reactor near 83 % |
| 20 % | relief stays open, pressurizer peaks 165.3 bar, scram at 165.5 | relief stays open, peak 162 bar |
| 0 % (no trip) | scram on high pressurizer pressure at 7 s | relief stays open, level lost, scram at about 19 minutes |

A 5 %/min ramp to 50 % lifts nothing. From a step of about 25 % up, the pressurizer relief valve mostly opens for a moment, without a scram.

**Why the reactor stays up:** without rods only the coolant temperature and the fuel hold it. The coolant gains 3 to 5 K, which the Doppler effect of a falling fuel temperature mostly cancels.

### What the operator must do

| Drop | Action | How fast |
|---|---|---|
| to 60 or 50 % | Rods in until the bypass shuts | no hurry: the condenser takes it |
| to 40 % | Rods in until the steam pressure is back at its setpoint, then watch the reactor come down | within about 5 minutes. Tried at 1 and 5 minutes: no scram, relief open 1 and 5 minutes; about a minute of rod travel |
| to 20 % | The same, in pieces with pauses | rods held in until the pressure was back scrammed on **low** pressurizer pressure |

**Definition proposed for "Done when":** a step from 100 % to 50 % load in TEMPERATURE mode, no scram, no steam relief valve. It is the design value of the real dump with its 10 % rod step [M112 11.2-1].

A turbine trip above about 50 % scrams (M3.3, [M122 12.2-11]). A trip from part load without a scram was not tried here: the M3.3 research finds the relief valves open from about 25 % load on pressure control. The table starts from 100 %, where the steam pressure has more room below 78.6 bar. Ticket 3 has to try the turbine trip setting from 50 %.

## 8. Scram from full power

**With the feed pumps running:** the level stays at 33 % or more, the bypass takes the heat, nothing to decide.

**With both feed pumps lost** (ADR 0016), by hand: decay heat plus pumps against a pump that takes water at 12 °C to steam (2.71 MJ/kg):

| After the scram | Heat, decay and pumps | Flow needed |
|---|---|---|
| 1 s | 225 MW | 83 kg/s |
| 1 min | 137 MW | 51 kg/s |
| 10 min | 103 MW | 38 kg/s |
| 30 min | 79 MW | 29 kg/s |
| 1 h | 58 MW | 22 kg/s |

30 kg/s is 81 MW: the pump falls short for about half an hour, and the steam generators pay with their water (and the stored heat of the coolant with it).

On the engine, with today's scram at 11.5 %. Water at the start is 197 t; dry is 55 t.

| Start-up feed pump | Least water | Level off the scale | Back above 11.5 % after |
|---|---|---|---|
| **30 kg/s** (built) | 84 t | 118 min | 133 min |
| 40 kg/s | 101 t | 65 min | 76 min |
| **60 kg/s** (proposed) | 107 t | 28 min | 35 min |
| 111 kg/s (real auxiliary pumps) | 116 t | 10 min | 14 min |
| 30 kg/s, coolant pumps off at 1 min | 93 t | 86 min | 98 min |

**Answer to ADR 0012: enough, no steam generator runs dry.** The margin grows by about 26 t with the scram of section 5. The complaint is the waiting; 60 kg/s (A) takes most of it away. Stopping the reactor coolant pumps is a real operator step that helps.

## 9. What changes

| Part | Change |
|---|---|
| `feedwater.ts` | stand-in heater out; LP and HP heater on the turbine flow |
| `deaerator.ts` | extraction and drains; the outside heating only to 105 °C |
| Turbine of M3.2 | extraction, separator, reheater, internal drain, output. Its HP flow at full load is 1743 kg/s, not 1908: the reheater takes 164. The valve law and the pressure between the sections follow the HP flow |
| Condensate pumps, hotwell | they carry 1279 kg/s, not 1908; the exhaust and LP drain heat the condenser |
| `bypass.ts` | TEMPERATURE mode |
| `protection/` | the new scram and its lamp. Alarms "Bypass near its limit" and "at its limit" must allow for the turbine's share, or they stand at every load |
| `FULL_POWER_DELTA_T` | 32.7 K was taken at the hot bypass-only state. At 309 °C the engine shows 33.8 K, and "Delta T high" stands. New value 33.8 K (A) |
| Balances | "feedwater heating" from outside shrinks to the deaerator at low load; turbine work and losses join |
| Preset `power-100` | shown from now (the M3.3 research keeps it hidden until here), turbine loaded, reheater on, bypass shut in TEMPERATURE mode, coolant 309 °C instead of 314.6, steam 70.3 bar |
| Other presets | unchanged. Above about 17 % on the bypass the deaerator stays at 105 °C instead of following the load, so chapter 5 of the procedure and its recorded runs move a little |
| ADR 0009 | full power targets hold: coolant 309, steam 70 bar, hot and cold leg 326 and 292 °C, fuel 850 °C |
| ADRs | a new one for M3.4; it replaces the feedwater curve and "only the pressure mode" of 0013, the outside heating of 0015, answers the question of 0016 and adds a scram to 0007 |

### `hold-power-100`

It needs: the turbine (M3.2, M3.3), the preset above, the heaters, the delta T value, the bypass alarms. Then take the `.skip` out of `sim/golden/hold-presets.test.ts` and `src/engine/engine.test.ts`, and record its values anew (owner's approval). The test on the fully open bypass of `power-100` is rewritten.

**One warning stays:** "Cold shutdown margin low" is right at 100 %, where the boron is about 578 ppm, below the 680 ppm of ADR 0018. The golden has to expect it.

## 10. Board, procedure, scenarios

Not tried in the browser: a throwaway prototype at 1920 and 1280 px comes before the tickets.

| Page | Addition |
|---|---|
| Turbine (key 7) | plate "Reheater" under Seals: switch, lamp, LP inlet temperature, exhaust moisture. Plate "Electrical output" or a reading in M3.3's generator plate |
| Secondary loop | with the deaerator and feed pumps: LP heater outlet, feedwater temperature, deaerator heating source (outside or extraction) |
| Steam generation | bypass plate: selector PRESSURE / TEMPERATURE, reference temperature, difference |
| Reactor protection | lamp and first cause "Feedwater below steam flow" |
| Secondary overview | heater and reheater shapes with their temperatures; extraction lines |

At 1920 px the Turbine page takes the fourth plate; at 1280 px its three columns with M3.2's and M3.3's controls are the thing to try first. If the lower half is full, the reheater reading goes to the overview.

**Procedure:** a chapter "To 100 %" (section 6) after M3.3's chapter, and in its Watch list the load drop and the lost feed actions of sections 7 and 8. ADR 0019 leaves that chapter for later; this is it for the way up, the way down stays with M3.6.

**Scenarios**

| Scenario | Kind | Shows "Done when" |
|---|---|---|
| `hold-power-100`: an hour | golden | holds steady; heat and water balances close; output 1217 MWe |
| `raise-to-100`: from M3.3's end, steps 1 to 6 | golden | the way there |
| `load-drop-50` | golden | no scram, no relief valve, bypass catches it |
| `load-drop-40`, rods by the scripted operator | edge | the operator's part |
| lost feed at 100 %, both pumps; one pump | edge | new scram at 18 s; no dry steam generator |
| reheater off and on at 100 % | edge | moisture and output |
| cooling water lost at 100 % | edge | bypass shut, relief valves |
| turbine trip at 40 %, no scram | edge | turbine trip mode |

## 11. Waiting times

| Where | Option | Plant time |
|---|---|---|
| Load 60 % → 100 % | 1 %/min | 40 min |
| | **3 %/min** (proposed) | **13 min** |
| | 5 %/min | 8 min |
| Reheater to full | real ramp [M114] | 60 min |
| | 30 minutes | 30 min |
| | **10 minutes** (proposed) | **10 min**, within the load raise if switched on before it |
| | at once | none |
| Lost feed, level back | pump 30 kg/s | 133 min |
| | **60 kg/s** | **35 min** |
| | 111 kg/s | 14 min |
| Heaters | 60 s lag | minutes, unnoticed |
| Load drop | | none |

At 10× playback 13 minutes is 80 seconds. If the reheater is switched on during M3.3's load raise at 35 %, it adds no waiting.

## 12. What can be left out

| Part | Without it the operator loses | Proposal |
|---|---|---|
| Heaters | nothing to do either way, but the balance needs them in place of the stand-in | in, without controls |
| Separator | nothing | in, part of the turbine |
| Reheater | one step and two readings | in |
| First reheat stage, five more heaters | nothing | out |
| Heater drain pumps | two steps and a load limit | Nice to have |
| Bypass low level limit | nothing that shows | Nice to have |
| Arming and reset of the dump | one reset step | out |
| TEMPERATURE mode | no relief valve on a drop to 60 or 50 %; one selector step | in (ADR 0012) |
| New scram | a trip | in |
| Feed pump trip run-back of the turbine | one feed pump lost ends in a scram after 97 s | Nice to have |

Automatic actions: the dump opening (seconds), the scram (18 s), the start-up feed pump on standby (built). Everything else is physics or the operator's.

## 13. For M3.3, M3.5 and M3.6

**M3.3 (#173):**

- Its reference temperature, 291.7 °C + 17.3 K × load, and its turbine load serve the TEMPERATURE mode.
- Its trip scram above 50 % matches what the bypass takes.
- Its output of about 880 MWe at 60 % (1390 at 100 %) falls to about 1217 MWe at 100 % here: the extraction takes the steam that did free work. Recorded runs with the reading change.
- M3.4 lowers the full load HP turbine flow from 1908 to 1743 kg/s: the steam flow of its load control, its valve law and the pressure between the sections.
- Second condensate pump: from about 75 % of the condensate instead of 50 % of load.

**M3.5:** 1188 MWe net [E1] suggests some 30 to 60 MW of own use. Feed pumps are electric.

**M3.6:** the way down from 100 % needs the reheater off, pumps off and PRESSURE mode, in that order; the low loads are those of section 3.

## 14. Tickets

| # | Ticket | After |
|---|---|---|
| 1 | Extraction, separator, LP and HP heaters, deaerator on extraction, drains, output and balances | M3.3 |
| 2 | Reheater: engine, switch, readings, warning | 1 |
| 3 | Bypass TEMPERATURE mode and selector | M3.3 |
| 4 | Scram on steam above feedwater flow | |
| 5 | Start-up feed pump 60 kg/s | |
| 6 | `power-100` preset, delta T value, bypass alarms, `hold-power-100` | 1, 2, 3 |
| 7 | Chapter "To 100 %", golden and edge scenarios, overview, glossary | 4, 6 |

An ADR with the owner's answers comes before ticket 1. Tickets 4 and 5 need no turbine and could go first.

## Open questions

| # | Question | Recommendation |
|---|---|---|
| Q174.1 | One LP heater, deaerator, one HP heater, drains to the deaerator, no drain pumps? | yes |
| Q174.2 | Reheater as one switch with a 10 minute rise? | yes |
| Q174.3 | Low load deaerator heating stays from outside, to 105 °C? The other way is main steam, which moves the step later in the heat-up | yes, from outside |
| Q174.4 | One TEMPERATURE mode chosen by the operator, opening by itself, without arming? | yes |
| Q174.5 | The bypass limit on low steam generator level, named in ADR 0012, to "Nice to have"? | yes |
| Q174.6 | The scram on steam above feedwater flow at 756 kg/s and 25.5 %, without knowing that Sizewell B has it? | yes |
| Q174.7 | Start-up feed pump from 30 to 60 kg/s (A)? | yes |
| Q174.8 | "A large load drop" is a step from 100 % to 50 %? | yes |
| Q174.9 | "Cold shutdown margin low" stands at 100 %, and `hold-power-100` expects it? | yes, it is true |
| Q174.10 | 1217 MWe from our condenser, not fitted to Sizewell's figures? | yes |
| Q174.11 | 3 %/min in the procedure from 60 %, no new engine limit? | yes |

Where another answer to Q170 changes this: without a scram tripping the turbine (Q170.6), section 8 needs M3.3 for the trip; with main steam isolation valves (Q170.1), the reheater steam is taken after them. The other answers change nothing here. A highest load of 100 % in M3.3 would leave section 6 with steps 1 to 4 and 6 only.

## Gaps

- No heat balance of Sizewell B: extraction pressures, reheat stages, output split. **The owner could download** Hesketh and Muscroft, *Steam Turbine Generators for Sizewell 'B' Nuclear Power Station*, 1990, <https://journals.sagepub.com/doi/abs/10.1243/PIME_PROC_1990_204_025_02> (seen as a search result only).
- No source for Sizewell B's trip on steam and feedwater flow.
- The moisture rule and the internal drain are assumed forms.
- The load drop figures come from a simplified turbine; redo them on the built one.
- No figure of the manual was seen; only its text.

## How the sources were read

[H1] and [E1] were downloaded and their text extracted; page A12 of [H1] was rendered and read as a drawing. The manual sections were read as text. [T1] is a search extract, taken over from the earlier research. Entropy and properties come from IAPWS-IF97 with the engine's coefficients, in throwaway scripts.

## Sources

- **H1** Sargent & Lundy, *Heat Balance Model Analysis*, SL-017758: <https://lwrs.inl.gov/content/uploads/11/2024/08/HeatBalanceModelAnalysis.pdf>
- **E1** EDF Energy, Sizewell B stress test report, table 1.1: <https://www.edfenergy.com/sites/default/files/jer-srt-stt-pub-fin-007_szb_stress_test_v1.1.pdf>
- **T1** *Sizewell B reference design*, record at OSTI: <https://www.osti.gov/etdeweb/biblio/6196826> (search extract, not opened)
- Westinghouse Technology Systems Manual, USNRC:
  - **M71** §7.1 <https://www.nrc.gov/docs/ML1122/ML11223A244.pdf>
  - **M72** §7.2 <https://www.nrc.gov/docs/ML1122/ML11223A246.pdf>
  - **M73** §7.3 <https://www.nrc.gov/docs/ML1122/ML11223A247.pdf>
  - **M74** §7.4 <https://www.nrc.gov/docs/ML1122/ML11223A249.pdf>
  - **M81** §8.1 <https://www.nrc.gov/docs/ML1122/ML11223A252.pdf>
  - **M111** §11.1 <https://www.nrc.gov/docs/ML1122/ML11223A293.pdf>
  - **M112** §11.2 <https://www.nrc.gov/docs/ML1122/ML11223A294.pdf>
  - **M114** §11.4 <https://www.nrc.gov/docs/ML1122/ML11223A297.pdf>
  - **M122** §12.2 <https://www.nrc.gov/docs/ML1122/ML11223A301.pdf>
  - **M190** §19.0 <https://www.nrc.gov/docs/ML1122/ML11223A342.pdf>
