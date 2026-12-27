# Level control, low level scram and pump trips

Research for M2.4 and what is left of open questions 4 (trips of the deaerator) and 6 (when the start-up feed pump starts by itself) of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md), 27 December 2026.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. SBK marks Seabrook and YGN Yonggwang 2, both other Westinghouse plants. SIM marks a result of the calculation in section 6. Conversions are DER.

## Verdict

- **Level control:** gains of a real Westinghouse plant were found, and they are steady with the level formula of [ADR 0015](../adr/0015-condensate-deaerator-and-feedwater-by-hand.md). A simpler controller than the real one does as well here and settles sooner.
- **Low level scram: 11.5 %**, from the same manual as the programmed level. Wolf Creek uses 23.5 %, but that probably belongs to another level program.
- **A lost feed pump ends in a scram** after about 4 minutes at 10 % power and 1.5 minutes at 30 %, if it was the only one running. With the second one running nothing happens.
- **Start-up feed pump:** Seabrook has the same kind of pump, which starts by itself when both feed pumps trip. It needs level control of its own: fully on, it overfills after a scram from low power.
- **Deaerator:** no trip value was found. The one proposed is assumed.

## 1. Level control

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Inputs | level, programmed level, steam flow, feedwater flow | W4, SNP | [F4] §11.1.2.1, [F1] §10.4.7.5 |
| First controller | on the level error, proportional plus integral | W4, YGN | [F4], [P1] Fig. 2-5 |
| Second controller | on steam flow − feedwater flow + output of the first, proportional plus integral; sets the valve | W4, YGN | same |
| Lag on the level | 5 s | YGN | [P1] Table 3 |
| Lag on the programmed level | 5 s | YGN | same |
| Gain of the first | 3.3 % of full flow per % of level | YGN | same |
| Integral time of the first | 200 s; the manual says 2 minutes | YGN, W4 | [P1], [F4] |
| Gain of the second | 1 % valve lift per % of full flow (see below) | YGN | [P1] |
| Integral time of the second | 200 s | YGN | same |
| Programmed level | 50 % at every load, span 128 inches | YGN | same |
| Below 20 to 25 % power | small bypass valve: by hand (W4), or with control of its own (SNP) | W4, SNP | [F4], [F1] §10.4.7.2.3 |
| Same, controller | level error with 750 s integral time, plus 4 % lift per % of reactor power | YGN | [P1] |

**Unclear in [P1]:** the figure has four gains, the table gives four values but only three labels; the label of the second controller is missing. Read here as 1 for the second controller and 2 for the bypass valve. The units printed do not settle it.

The lag and the long integral time are there so that steam flow leads at first. Swell and shrink would otherwise move the valve the wrong way.

### In the simulator

In the model the feedwater flow is the valve opening times 120 % of full flow, up to what the pumps give. Measuring that flow adds nothing the opening does not say. Two controllers were compared (SIM, section 6):

- **Full:** both controllers, as in the plant.
- **Simple:** flow asked = steam flow + first controller, straight to the valve, which takes 5 s for its travel (A).

| Level in % | Full | Simple |
|---|---|---|
| 10 to 30 % load in a step (program 38 to 44) | highest 45.5, lowest after it 41.4, within 0.5 after about 15 min | highest 46.3, within 0.5 after 2 min |
| 30 to 10 % load in a step | lowest 36.7 | lowest 36.2 |
| 40 to 1 % load in a step | lowest 32.3 | lowest 30.9 |
| Scram from 30 % | lowest 32.4 | lowest 31.4 |
| Scram from 100 % | 30 to 50 | 27 to 44 |
| Feed pump off for 1 minute at 10 % | 33 to 40 | 33 to 39 |

- Neither reaches a warning (25 and 60 %). The full one dips a little less after a load drop, swings more afterwards and settles later.
- **Proposed: the simple one**, with gain 3.3 %, 200 s, 5 s. It still uses level and steam flow; the third element is left out because the valve does what it is told.
- The integral stops while the valve is at an end. A switch from manual to automatic starts it from the present opening, as the bypass valve does; that is smooth (SIM).

## 2. Scram and trips on steam generator level

| Function | W4 [F4], [F3] | Wolf Creek, 1999 [P2] | Callaway [P3], [P4] |
|---|---|---|---|
| Low-low: scram, auxiliary feedwater | 11.5 % | 23.5 % (auxiliary feedwater) | 14.8 %, from 2002 21.6 % |
| Low, with steam flow above feedwater flow: scram | 25.5 % and 1.51 × 10⁶ lb/h | not looked up | not looked up |
| High-high: feed pumps, turbine, feedwater isolation | 69 % | 78 % | 91.4 % (allowable value, replaced steam generators) |

- The Callaway values of 2005 (16.6, 20.6 and 91.4 %) are allowable values for new steam generators, not setpoints. Do not use them.
- The low-low signal at Callaway rose in 2002 because of a measuring error at high steam flow [P4], not because more water was needed.
- **The sets do not mix.** ADR 0015 has the program of the manual, 33 to 44 %, and its warning at 25 %. At 23.5 % the scram comes 4 s after the warning when feedwater is lost at 30 % power; at 11.5 % it comes 38 s after (SIM).
- **Proposed: 11.5 and 69 %.** Both are in the manual, so they are not (A).
- **The scram on steam flow above feedwater flow** needs a difference of about 760 kg/s over four steam generators (DER). That is the whole bypass. It cannot come before epic 3.
- **Also from the manual:** the bypass closes to its cooldown valves when the level is below 11.5 % for 5 minutes ([steam and bypass](steam-and-bypass.md), section 2). After a scram the bypass needs less than that quarter, so it would not be noticed.

### What a lost feed pump does (SIM)

No feedwater from t = 0, scram at the setpoint, then the start-up feed pump at 30 kg/s.

| From | Scram at 11.5 % | Level reads 0 | Least water each | Back above 13.5 % |
|---|---|---|---|---|
| 10 % | after 243 s | no, lowest 1 % | 39 t | 19 min |
| 30 % | after 98 s | for about 16 min | 32 t | 33 min |
| 40 % | after 75 s | for about 23 min | 30 t | 40 min |
| 100 % | after 28 s | over 1.5 h | 15 t | over 2 h |

- "Steam generators dry" is at 13.75 t. Without the start-up feed pump it comes about 56 minutes after the loss at 30 %.
- The scram itself pushes the level off the scale, by shrink. That is the model of ADR 0015, not an error, but the board then shows 0 % for a quarter of an hour.
- The scram cannot be reset while the level is below 11.5 %. A feed pump that is started again shortens the wait.
- **At 100 % the start-up feed pump is only just enough.** For epic 3: the real auxiliary pumps give about 111 kg/s together [F5], ours 30.

"A lost feedwater pump ends in a scram" (ADR 0012) is therefore true only for the last running pump. One pump gives 67 % of full flow, and the bypass takes about 40 %.

## 3. Other feed pump trips

| Trip | Tag | Source | In the simulator |
|---|---|---|---|
| All condensate pumps off | SNP | [F1] §10.4.7.5 | no: here the deaerator lies between them and carries on for minutes |
| Its own condensate pump off | W4 | [F3] §7.2.3.2 | no, same reason |
| Low suction pressure, 195 psig (14.5 bar) | W4 | [F3] | becomes low level of the deaerator |
| High-high level | W4, SNP | [F3], [F1] | yes |
| Safety injection | W4, SNP | same | not in the model |
| High discharge pressure, oil, vacuum, overspeed, bearing | W4, SNP | same | no: pumps are electric and fixed speed |

- Those plants have no deaerator, so their pumps draw straight from the condensate pumps.
- **Deaerator low-low: 10 %** (A). Below the warning at 30 %, with about 50 t left: 1.5 minutes at 30 % power (DER). It trips both feed pumps.
- **A trip or not?** An empty deaerator already gives the pumps nothing, without damage. The trip adds a clear cause in the log, and pumps that do not start again by themselves when water returns.
- No trip was found for the condensate pumps on hotwell level. Seabrook has only alarms, low-low included [C3].

### Feedwater isolation

A high-high level shuts the feedwater valves as well as tripping the pumps [F4]. So does **a scram with the coolant average below 564 °F (295.6 °C)** (W4 [F4], [F3]). At Vandellós II a test shows it: the main pumps tripped on it after a turbine trip [T4].

The average without load is 291.7 °C, so in the simulator nearly every scram would shut the main feedwater and leave 30 kg/s. Automatic control already closes the valve after a scram. **Proposed: leave it out.**

Callaway also shuts it at **low-low level**, so that the auxiliary feedwater cannot flow away through the main lines (SNP, bases of the technical specifications [P5]). The model has no such lines, and a feed pump that is started again is the quickest way back. **Proposed: leave it out too.**

## 4. Start-up feed pump

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Seabrook, start by itself | when both feed pumps trip | SBK | [C3] §10.4.12.5 |
| Same, blocked | by high-high level or safety injection | SBK | same |
| Same, flow control | bypass valves on the level signal, by hand or automatic | SBK | [C3] §10.4.12.2 |
| Auxiliary feedwater, start | level low-low; both feed pumps lost; one lost above 80 % power | W4 | [F5] §5.7.3.1 |
| Same, Callaway | low-low level in any steam generator; trip of both feed pumps | SNP | [F1] §10.4.9.2.3 |
| Same, flow control | valves hold a set level by themselves after an automatic start | W4 | [F5] §5.7.3.3 |

Seabrook now keeps that pump switched off from its automatic start at power, after a change of its power supply.

- **Start on a trip, not on "off".** In cold shutdown, hot standby and at 1 % power both feed pumps are off on purpose (ADR 0015). So: when a trip stops the last running feed pump, or at low-low level. A pump the operator stops counts through the level.
- **Fixed flow does not work** (SIM). 30 kg/s of water at 12 °C takes 37 MW only to reach boiling, and 81 MW to become steam. Ten minutes after a scram from 10 % the plant makes about 20 MW, pumps included. The level then climbs 0.9 % a minute to 100 %, and the cold water cools the coolant. Hot standby boils off only about 5 kg/s.
- **On and off at a level does not work either:** stopped once at 33 %, the steam generators are dry about 2.8 hours later, unless it starts again.
- **Proposed:** an AUTO for its flow, from **one controller for both paths**. It asks for one flow; the feedwater valve gives it when a feed pump runs, and the start-up feed pump gives what is left, 0 to 30 kg/s. Two controllers on one level could work against each other.
- **Tried** (SIM): from 3 % low, the level is back within 0.5 % in about 5 minutes at hot standby and 10 minutes at 1 %. A feed pump started at 1 % takes the flow over at once, and the level stays on its program up to 5 % power. After a scram with the feed pump lost at the same moment, the lowest level is 30.5 % from 10 % power and 22.5 % from 30 %, and both return to 33 %.

## 5. Unattended

"The loop runs unattended in automatic" (ADR 0012) at every load needs:

| Load | Level held by |
|---|---|
| Hot standby to about 1.5 % | start-up feed pump in AUTO |
| Above that | feedwater valve in AUTO, a feed pump running |

- The hand-over stays a step of the operator: start a feed pump. With both in AUTO the flows then change over by themselves (section 4).
- The feedwater valve in AUTO can also hold 1 %, where it stands about 1 % open. The coarse knob was why ADR 0015 kept the feed pumps out there; a controller has no such limit.
- The start of a feed pump is not automatic in any source.

## 6. How the numbers were calculated

A throwaway calculation outside the repo, 27 December 2026, with `levelAt`, `programmedLevelAt` and the feedwater curve of the engine and steps of 0.1 s. Simplified: constant steam pressure, coolant and metal as one mass of 2000 MJ/K, decay heat from the table in [reference-plant.md](reference-plant.md) after a long run at that power, feedwater never below 105 °C, always enough water in the deaerator. Load steps set the steam flow directly.

- Steam pressure moves in the engine, and the cooling by cold water is not in the calculation. Times are good to perhaps 20 % (ASM).
- The lost feed pump of section 2 has the start-up feed pump fully on, without level control.
- The feed pumps and the feedwater valve were not yet in the engine. The gains have to be checked again there.

## Choices for the owner

1. **Setpoints of one source: 11.5 and 69 %?** Or Wolf Creek, 23.5 and 78 %, which probably needs a program of about 50 % and new warnings. Recommended: the first.
2. **Controller: simple or full?** Recommended: simple (section 1).
3. **AUTO for the start-up feed pump too?** Without it the loop is not unattended below about 1.5 % power. Recommended: yes (section 4).
4. **When does the start-up feed pump start by itself?** Recommended: a trip of the last feed pump, or low-low level; not at high-high level. In AUTO only.
5. **What does high-high level do?** Recommended: trips both feed pumps, stops the start-up feed pump and shuts the feedwater valve, until the level is below 60 % (A). The operator starts the pumps again.
6. **Can a tripped pump start at once?** ADR 0015 says pumps can always be switched on. Recommended: refused while the cause stands, with the reason on the status LCD; no separate reset.
7. **Deaerator low-low trip at 10 % (A)?** Recommended: yes.
8. **Main feedwater shut after every scram, as in the real plant?** Recommended: no (section 3).
9. **Scram on steam flow above feedwater flow, and the bypass limit on low level?** Recommended: both to epic 3, as neither can be noticed now.
10. **"Lost feedwater pump" in ADR 0012:** read it as the last running one? Recommended: yes. The golden scenario stops the only feed pump at 30 %.
11. **Default at the start of a preset:** AUTO for both? Recommended: yes, as ADR 0012 says. The golden scenarios of M2.3 then switch to manual first.

## Scenarios that change

- **Feed pumps stopped at 10 %** (edge, #120): ends with the steam generators dry. With the scram and the start-up feed pump in AUTO it no longer does; it becomes the lost feed pump of ADR 0012.
- **Condensate pumps stopped** (edge): now expects an empty deaerator and then no feedwater. The low-low trip stops the feed pumps at 10 % instead, and a scram follows.
- The dry session limit needs a scenario of its own, with the start-up feed pump off.

## Gaps

1. Sizewell B: level program, setpoints, feed pump trips, deaerator trips. [S1] names the systems, without values.
2. The level program of Wolf Creek and Callaway. If it is 50 %, their setpoints form a set of their own.
3. The label of one gain in [P1] (section 1).
4. Any trip on deaerator level: a search found one mention, in training text for a fossil plant, without a value.
5. Cooling down on the steam relief valves takes far more than 30 kg/s. Whether the level then holds has to be tried in the engine.
6. Wolf Creek's scram on low-low level itself: [P2] gives the value for auxiliary feedwater. That both are the same is assumed.

## How the sources were read

[F1], [F3], [F4], [F5], [C3], [P2], [P3], [P4] and [P5] were turned into text and the named sections read, on 27 December 2026. Table 3 and Fig. 2-5 of [P1] and the page of [P2] were read as pictures, as the text of the scans is bad. The figures of [F4] were not seen. Not opened: chapter 7 of the Callaway and Wolf Creek reports.

## Sources

- **F1**, **F3**, **F4**, **F5** as in [condensate-and-feedwater.md](condensate-and-feedwater.md#sources)
- **C3** Seabrook, as in [condenser-and-hotwell.md](condenser-and-hotwell.md#sources)
- **S1** as in [reference-plant.md](reference-plant.md#sources)
- **T4** Vandellós II, turbine trip, as in [steam-and-bypass.md](steam-and-bypass.md#sources)
- **P1** NUREG/IA-0092, Yonggwang 2, Table 3 and Fig. 2-5 (T5 of [steam-and-bypass.md](steam-and-bypass.md#sources)): <https://www.govinfo.gov/content/pkg/GOVPUB-Y3_N88-PURL-gpo73876/pdf/GOVPUB-Y3_N88-PURL-gpo73876.pdf>
- **P2** NRC, Wolf Creek amendment 126, August 1999, Table 3.3-4: <https://www.nrc.gov/docs/ML0220/ML022050031.pdf>
- **P3** Callaway, supplement for the steam generator replacement, September 2005: <https://www.nrc.gov/docs/ML0526/ML052630485.pdf>
- **P4** Callaway, licensee event report 2002-005: <https://www.nrc.gov/docs/ML0211/ML021140579.pdf>
- **P5** Callaway, amendment request on the start of auxiliary feedwater, March 2010, with bases B 3.3.2: <https://www.nrc.gov/docs/ML1008/ML100880430.pdf>
