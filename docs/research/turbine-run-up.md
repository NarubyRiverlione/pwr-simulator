# Turbine run-up

Research for M3.2 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md) ([#170](https://github.com/NarubyRiverlione/pwr-simulator/issues/170)), 30 December 2026. It follows [turbine-and-support-systems.md](turbine-and-support-systems.md) and [turbine-support-systems.md](turbine-support-systems.md). ADR 0020 is taken as it will be built, gland steam included, and the oil and turning gear as the code runs them up and down ([#169](https://github.com/NarubyRiverlione/pwr-simulator/issues/169)).

**Decided on 30 December 2026 in [ADR 0021](../adr/0021-turbine-run-up.md):** the open questions as recommended. The ADR adds what this research left open: RESET is refused below 5 rpm, the overspeed test is accepted only from 3000 rpm, and a trip by hand gives no alarm.

## Verdict

- **Main steam isolation valves:** one switch for the four, shut at cold shutdown. Relief and safety valves before them; bypass, turbine and gland steam after them, as in a Westinghouse plant [M71]. No automatic closure until the faults.
- **Run-up:** the operator resets the turbine and picks a speed; a speed control moves the valve. 500, 1500 and 3000 rpm, at 300 rpm/min: **10 minutes**, 1 minute at 10× playback.
- **No metal temperature, no critical speed effect.**
- **Holding 3000 rpm takes about 22 kg/s** of steam, 51 MW or 1.5 % of full power (A). Run up from about 10 % reactor power on the bypass, which gives the steam up by itself.
- **Turbine:** section efficiencies of 0.77 and 0.73 reproduce the published balance.
- **Coast-down:** about 80 minutes (A). Its low end is the 30 s from 5 rpm that is built. Nobody has to wait for it.
- **Trips:** by hand, overspeed 3300 rpm, condenser 254 mbar, no cooling water, lube oil 0.4 bar, isolation valves shut, scram.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. **GEN** is the generic four-loop plant of [H1], **CANDU** the course [C1] on an 1800 rpm wet steam turbine. **(A)** marks a value that we choose. Pressures are absolute unless marked gauge.

## 1. Main steam isolation valves

| Quantity | Westinghouse plant | Tag | Source |
|---|---|---|---|
| Valves | one per steam line, stop-check, with a check valve behind it and a 3 inch bypass valve beside it | W4 | [M71] 7.1-1, 7.1-7, 7.1-8 |
| Before them | a relief valve and five safety valves per line, steam to the auxiliary feed pump turbine | W4 | [M71] 7.1-1 |
| After them, on the common header | turbine, steam dump (our bypass), gland steam, reheaters, feed pump turbines, air ejectors | W4 | [M71] 7.1-2 |
| Bypass valve beside them | warms the pipes and evens out the pressure before the main valve opens | W4 | [M71] 7.1-8 |
| Shut by | high-high containment pressure; or high steam flow with low steam pressure or low-low coolant average | W4 | [M71] 7.1-7 |
| Closing time | 5 s | W4 | [M71] 7.1-7 |
| By hand | a control room switch per valve | W4 | [M71] 7.1-7 |
| Gland steam before start-up | from an auxiliary boiler | W4 | [M71] 7.1-8 |

Proposed (A):

- **One control for the four:** OPEN, SHUT, 5 s travel.
- **No warming valves.** The operator opens them early in the heat-up, with cold pipes, which is one new step. Cold shutdown starts shut, every other preset open.
- **No automatic closure.** All its signals are those of a broken steam line, which the model does not have. They come with the faults.
- **Gland steam after them**, as [M71]. Shutting them then loses the seals, and the warning "Gland seal lost" of ADR 0020 says so. [turbine-support-systems.md](turbine-support-systems.md) section 7 said it has to branch off before them; the manual shows otherwise.
- **Turbine trips when they are shut.** The speed control would open the valve wide with no steam behind it, and reopening would throw full steam on the rotor within seconds.

### What changes in ADR 0013

- The valves, put off there to epic 3, come in: bypass flow is nil with them shut. Relief and safety valves work as before.
- The bypass is not shut off by them as by the condenser: it keeps its mode and opening, and passes nothing.
- The plan there for the third column (speed modes free, ramp up and hold) is replaced by section 2.

## 2. Turbine valve and speed control

Both Westinghouse manual chapters run the turbine up in **speed control**: the operator latches (resets) the turbine, picks a speed and an acceleration, and the control moves the valves [M113 11.3-6 to 11.3-7], [M115 11.5-14, 11.5-15]. A trip stays in until the operator resets it [M113 11.3-6].

| Who | Does |
|---|---|
| Operator | TRIP and RESET; the speed to go to: 500, 1500, 3000 rpm or OVERSPEED TEST |
| Speed control | the turbine valve: the ramp, and holding the speed |
| Protections | shut the valve (section 6) |

- **One turbine valve** in the model (A), for the stop, throttle and governor valves. Flow = opening × 1908 kg/s × pressure / 70 bar (A), as the bypass valve. No load is then about 1.1 % open, so the LCD needs one decimal.
- **A trip selects no speed.** After the reset the operator picks one again, from any speed, also while coasting down [M115 11.5-8: a trip selects "close valves"].
- **Why the speed control is automatic:** ADR 0012 decides it. The model shows why: the whole no-load flow is 1.1 % of the valve, and the settled speed goes about as the cube root of the flow, so 0.4 % of opening more runs the turbine to the overspeed trip (DER).
- **No valve by hand** (A). See question 2.
- **OVERSPEED TEST** is a speed setting of the GE control [M115 11.5-7, 11.5-8]. It gives the operator a way to see the overspeed trip, which otherwise cannot happen before there is load to lose.

### Hold points and critical speeds

- **Sourced:** the GE control has 100, 800, 1500 and 1800 rpm, the middle two as optional stops [M115 11.5-7]. CANDU targets must lie outside the critical speeds [C1 module 11]. A large 3000 rpm set has critical speeds of several rotors within the run-up, passed quickly [B1, search extract only].
- **Proposed:** stops at 500, 1500 and 3000 rpm (A). No stop is required, and no minimum time: the operator may pick 3000 at once.
- **Critical speeds:** no figures for a comparable machine were opened. They change nothing unless the model has vibration, so none are proposed. See question 4.

## 3. Run-up rate and metal temperature

| Source | Slow | Medium | Fast | Set by |
|---|---|---|---|---|
| GE control, 1800 rpm [M115 11.5-8, 11.5-15] | 60 rpm/min, about 30 min | 90, 20 min | 180, 10 min | first stage shell temperature |
| CANDU, 1800 rpm [C1 module 11] | 30 to 45 min | 15 to 20 min | 5 to 10 min | turbine metal temperature |
| 518 MW fossil unit, cold [P1] | 25 to 50 rpm/min | | | metal temperature |

CANDU calls a turbine hot above 150 °C (up to 12 hours after a stop) and cold below about 90 to 100 °C (48 hours), and warns that a hot turbine run up slowly is cooled [C1 module 11]. GE also warms the valve chests and casing before rolling [M115 11.5-13, 11.5-14].

| Option | What the operator gets | To 3000 rpm | At 10× |
|---|---|---|---|
| **A. One rate, no temperature (recommended)** | picks speeds | 10 min at 300 rpm/min (A), the time of GE "fast" | 1 min |
| B. SLOW and FAST, no temperature | a choice without a consequence | 30 or 10 min | 3 or 1 min |
| C. One metal temperature: cold slow, hot fast, with a penalty | reads the temperature, picks a rate | cold 30 min, hot 10 min | 3 or 1 min |
| D. Cold start at a real rate, with warming | waits | 60 to 120 min (DER from [P1] rates at 3000 rpm) | 6 to 12 min |

A fits "not too much sitting and waiting" and follows ADR 0020, which left out rotor bow and time on turning gear. It teaches nothing about thermal stress: that can come with the faults, as C.

## 4. Turbine model

### Entropy

IF97 regions 1 and 2 give entropy from the same Gibbs functions as the engine's enthalpy: s = R (τ γτ − γ) ([water-properties.md](water-properties.md)). Region 2 needs its ideal gas part, ln π included. A throwaway script on the engine's coefficients reproduced s = 0.392295 kJ/(kg·K) at 300 K and 30 bar, and 8.52239 at 300 K and 35 mbar. The check values of the release become tests.

### Two sections

Each section expands at constant entropy to its outlet pressure and keeps a share of that drop. The pressure between them is 12.5 bar × flow / 1908 kg/s, never below the condenser (GEN gives 12 to 13 bar; in proportion to the flow [C1 module 1], except at very light load).

**Checked against the balance of GEN** [H1, page A12], with a throwaway script:

| Section | From | To | Efficiency (DER) |
|---|---|---|---|
| High pressure | 61.9 bar dry, 2785 kJ/kg | 13.3 bar, 2568 kJ/kg, 11 % moisture | **0.77** |
| Low pressure | 12.4 bar, 263 °C, 2963 kJ/kg | 95 mbar, 2381 kJ/kg, 8 % moisture | **0.73** |

Shaft power by hand, steam in less steam and drained water out: high pressure 391 MW against 398 MW published, each low pressure cylinder 284 MW against 281 to 286 MW, together 1243 against 1249 MW.

Proposed: **0.77 and 0.73 (A)**, at every load.

### Without the separator (M3.2)

Separator and reheater come in M3.4, so the low pressure turbine takes wet steam (DER, from 76.3 bar, with the efficiencies above):

| Condenser | Work, both sections | Exhaust moisture |
|---|---|---|
| 30 mbar | 801 kJ/kg | 24 % |
| 85 mbar | 727 kJ/kg | 23 % |
| 254 mbar | 641 kJ/kg | 21 % |

No real machine takes that much water at full load. At the flows of M3.2 it does no harm, and M3.4 removes it. Moisture also lowers efficiency and adds to overspeed after a trip [C1 module 1]; neither is modelled (A).

### Rotor

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Inertia constant, two-pole thermal units | 2.5 to 6 s | | [I1], from Kundur |
| A measured 3000 rpm unit | J = 59,759 kg·m², so 2.9 GJ at 3000 rpm | DER | [D1] |
| Ours | **6 GJ at 3000 rpm**: 5 s on 1200 MW | (A) | |
| Losses of that unit at rated speed | 13.3 MW; the turbine part is 1.5 % of its rating | | [D1] |
| Motoring a turbine at rated speed | 1 to 2 % of full power | | [C1 module 13] |
| Ours, at 3000 rpm | **18 MW**, 1.5 % of 1200 MW | (A) | |

The energy in the rotor is E = 6 GJ × (n / 3000)². Steam adds to it, and losses take from it: windage as n³ (17.3 MW at 3000 rpm) and a bearing friction that slows the rotor by 1/6 rpm each second (0.7 MW at 3000 rpm), both (A).

### Coast-down

| | |
|---|---|
| Sourced | 1800 rpm at full vacuum: half speed after about 28 min, near rest after 120 min; with the vacuum broken about 15 min [C1 module 5, figure 5.4, read off the graph] |
| Ours (DER) | 2700 rpm after 1 min, 600 rpm after 34 min, 100 rpm after 71 min, rest after 81 min |

- **The 30 s from 5 rpm that is built** is the friction term alone: 5 rpm at 1/6 rpm/s. Windage is nothing there. So one law covers both and nothing built changes.
- **Waiting:** none is needed. The operator can reset and run up again at any speed. 81 minutes is 8 at 10×.
- A shorter coast-down of 44 minutes follows from three times the friction, which makes the run-down from 5 rpm 10 s (DER).
- Broken vacuum does not shorten it (A). Windage growing with condenser pressure can be added later.

## 5. Steam, reactor and bypass

| State (DER) | Turbine flow | Heat | Share of full power |
|---|---|---|---|
| Holding 3000 rpm | about 22 kg/s | 51 MW | 1.5 % |
| Ramping at 300 rpm/min, near the top | about 45 kg/s | 105 MW | 3 % |
| Filling the rotor once | about 7 t in all | 6 GJ of work | |

A no-load flow of 3 % of full load, 57 kg/s and 132 MW, would mean losses of 47 MW (A): more to see on the board, and above what the sources give for losses.

- **Reactor power: about 10 %** before rolling. A Westinghouse plant has 10 to 15 % with the steam dump working when it synchronises [M115 11.5-15].
- **The bypass needs no action.** In automatic it holds 76.3 bar, so it closes by as much as the turbine takes: from about 152 kg/s at 10 % to about 106 during the ramp and 130 at 3000 rpm. Pressure, coolant average and reactor power stay.
- **With too little power** the turbine draws on stored heat. In hot standby there are about 14 MW of pump heat and little decay heat against 51 MW: the coolant falls about 0.8 K/min (2.9 GJ/K, A), the bypass shuts at 289.4 °C after about 3 minutes and rod withdrawal is blocked at 288 °C soon after. The turbine runs on. This needs no new protection: the warnings and the status LCD say it.
- **After a trip** at no load the bypass takes the 22 kg/s back within its 5 s of travel: coolant up by less than 0.5 K. Without the bypass the pressure rises to the relief valves at 78.6 bar: about 2 K (DER). After a run-up without reactor power the coolant is left cold, and pump heat warms it about 0.3 K/min.
- **Balances:** the turbine's flow counts in the load for the feedwater temperature and the programmed level; the condenser gets the exhaust with its lower enthalpy, mixed with the bypass steam; the shaft work goes into the rotor and its losses, which the energy balance has to name.

## 6. Trips and warnings

A trip shuts the turbine valve at once, selects no speed and stays until RESET. The reset is refused while the cause stands, with the reason on the status LCD. The reactor does not scram: that comes with load in M3.3. The bypass takes the steam back by itself.

| Trip | Setpoint | Real plants | Why not left to the operator |
|---|---|---|---|
| By hand | | [M113 11.3-5] | it is the operator |
| Overspeed | **3300 rpm**, 110 % (A) | 110 % mechanical, 111.5 % backup, GE [M115 11.5-3, 11.5-5]; about 111 % electric, mechanical higher, Westinghouse [M113 11.3-5, 11.3-6]; 110 to 112 % [C1 module 7] | seconds |
| Condenser pressure | **254 mbar** (A: Wolf Creek) | 268 to 370 mbar (19 to 22 inHg of vacuum) [M113 11.3-5]; 250 to 500 mbar [C1 module 5]; 254 mbar [condenser-and-hotwell.md](condenser-and-hotwell.md) | ADR 0012 decides it. From a lost vacuum there are many minutes, from lost cooling water seconds |
| No cooling water pump | | the bypass needs one too [M122 12.2-9] | 30 s to 3.5 min to a lost vacuum. **The model needs it:** without cooling water nothing condenses and the condenser pressure does not rise with the steam |
| Lube oil pressure | **0.4 bar** gauge (A) | 5 to 7 psig, 0.34 to 0.48 bar [M113 11.3-5] | the pressure runs down in seconds |
| Isolation valves shut | | not found as a trip | section 1 |
| Reactor scram | | [M113 11.3-4], [M115 11.5-5], [M122 12.2-10] | at load within seconds; at no load minutes, see question 6 |

- **Not taken** (A): thrust bearing, vibration, exhaust temperature, control fluid, the generator trips (M3.3), and high steam generator level, which also trips a real turbine [M113 11.3-5] but protects against water that the model does not carry over.
- **OVERSPEED TEST** ramps on until the trip.
- **Warnings:** "Turbine trip" is a red alarm that names the first cause and brings the playback to 1×. The yellow "Lube oil pressure low" (0.8 bar) and "Condenser pressure high" (135 mbar) warn ahead as they are. No new yellow warning.
- **No separate limit for running up.** CANDU wants 500 mbar to start and 80 mbar near full speed [C1 module 11]; a Westinghouse latch lets the turbine start with a poor vacuum and drops out at 167 to 234 mbar [M113 11.3-5]. One setpoint is enough (A).

### Between 169 and 254 mbar

With the seals lost and three vacuum pumps running (DER, [turbine-support-systems.md](turbine-support-systems.md) section 4):

| About | Condenser | What the operator sees |
|---|---|---|
| | 135 mbar | "Condenser pressure high" |
| 18 min after the seals | 169 mbar | the bypass shuts off, with its lamp and status LCD. The turbine runs on at 3000 rpm |
| just after | | steam pressure rises to 78.6 bar, "Steam relief valve open", coolant about 2 K up. The speed control holds the speed |
| 40 min after the seals | 254 mbar | "Turbine trip: condenser pressure". The rotor coasts down |

So there are about **20 minutes** to get the seals back. It is right that the turbine outlives the bypass: the trip protects the last blades, the block protects the condenser. The relief valves carry up to 16 % of full load. With all cooling water lost, bypass and turbine go at once.

## 7. Support systems during run-up and coast-down

| Speed | On the way up | On the way down | Who |
|---|---|---|---|
| above 5 rpm | turning gear lets go, switch left ON | | plant: by itself as the speed rises [C1 module 9] |
| 600 rpm | jacking oil pump stops | starts again | plant |
| 2700 rpm | shaft pump supplies the oil; operator puts the lube oil pump on STANDBY | below it the pressure falls and the standby pump starts | operator up, plant down |
| rest | | turning gear engages | plant |

| Automatic action | Why not left to the operator |
|---|---|
| Turning gear lets go | no operator can follow the rotor [C1 module 9] |
| Turning gear engages at rest | it could be left: the model has no rotor bow. Kept as decided in ADR 0020, and as real gears do |
| Jacking oil pump stops and starts | it could be left: there are 30 minutes and more. Kept as decided, and as real pumps do [C1 module 11] |
| Lube oil pump starts on STANDBY | the bearings lose their oil within seconds |

The order after a trip is that of [turbine-support-systems.md](turbine-support-systems.md) section 2: oil pumps, turning gear, gland steam as long as there is vacuum.

### Changes to ADR 0020

- **Lube oil pump:** OFF, STANDBY, ON. STANDBY starts it below 0.8 bar gauge (A). ON never stops by itself.
- **Shaft pump:** 1.1 bar from 2700 rpm (DER). A pump on STANDBY that runs does not stop by itself (A).
- **Jacking oil:** refused without lube oil *pressure*, not without the lube oil pump, as the shaft pump supplies too. It stops above 600 rpm with its switch left ON.
- **Turning gear:** lets go above 5 rpm and engages at rest with its switch ON. The refusal above 100 rpm stays.
- **Gland steam:** nothing changes, apart from the supply after the isolation valves. The rotor is never stopped while the turbine runs.
- **No DC emergency pump** and no bearing damage: they come with the faults. So OFF during a coast-down costs only the warning.

## 8. Board, presets and scenarios

Not tried in the browser. As for earlier pages, a throwaway prototype at 1920 and 1280 px before the tickets.

**Turbine page**, the same three columns, a plate per system, the lower half for the run-up:

| Oil | Shaft | Seals |
|---|---|---|
| Lube oil pump: OFF, STANDBY, ON; pressure | Turbine speed: rpm LCD with scale, red from 3300 | Gland steam |
| Jacking oil pump | Turning gear | Condenser pressure |
| **Turbine trip:** TRIP, RESET, lamp, first cause LCD | **Speed control:** 500, 1500, 3000, OVERSPEED TEST | |
| | **Turbine valve:** opening and steam flow | |

- **Steam generation:** the isolation valves in the "Steam" plate, OPEN and SHUT with a lamp.
- **Secondary overview:** the isolation valves on the steam line, the turbine valve opens up from greyed, a trip lamp on the turbine.
- The Shaft column gets four plates. At 1280 px that is the thing to try first.

**Start state**

| Preset | Isolation valves | Turbine | Valve | Lube oil, jacking oil | Turning gear |
|---|---|---|---|---|---|
| Cold shutdown | shut | tripped | shut | OFF | OFF |
| All others | open | tripped | shut | ON | ON, rotor at 5 rpm |

A real turbine is tripped before a start-up, and resetting it is the first step [M115 11.5-14]. The hidden 100 % preset waits for M3.3.

**Scenarios for "Done when"**

| Golden | Shows |
|---|---|
| `run-up`: from 10 %, reset, 500, 1500, 3000, hold 10 min | rated speed reached and held within 5 rpm (A); pressure and coolant steady; the bypass gives up the turbine's flow; water and energy balance |
| `turbine-trip`: trip by hand at 3000, leave it | the bypass takes the steam back; coast-down; jacking oil and standby pump start; turning gear engages |

Edge: overspeed test; seals lost at 3000 rpm, through the relief valves to the trip; cooling water lost; isolation valves shut at 3000; scram at 3000; lube oil pump OFF, then a trip; run-up from hot standby without reactor power.

Recorded runs change where the cold preset now needs the isolation valves opened. They are recorded anew only with the owner's approval.

## 9. Tickets

| # | Ticket | After |
|---|---|---|
| 1 | Main steam isolation valves: engine, board, cold preset, procedure step | |
| 2 | Entropy in the water module, and the two turbine sections as pure functions, tested against GEN | |
| 3 | Run-up: reset and trip by hand, speed control, turbine valve, rotor, steam and balances, the plates on the Turbine page | 1, 2 |
| 4 | Protective trips and the overspeed test | 3 |
| 5 | Coast-down support: standby and shaft oil pump, jacking oil, turning gear | 3 |
| 6 | Procedure, overview, golden scenarios, glossary | 4, 5 |

An ADR with the owner's answers comes before ticket 1.

## 10. For M3.3 and M3.4

- **Synchronising** is at rated speed with the reactor at 10 to 15 % [M115 11.5-15]; the control then changes from speed to load, starting at 5 % at 1 %/min [M113 11.3-8].
- **Overspeed control:** a Westinghouse plant shuts governor and intercept valves at 103 % (3090 rpm) and reopens them, and does so on a generator breaker opening at load [M113 11.3-3, 11.3-4]. It matters once there is load to lose.
- **Scram on turbine trip:** above 10 % power, or above 50 % with permissive P-9 [M122 12.2-7, 12.2-11], as ADR 0012 has it.
- **Bypass after a trip from load:** it changes to coolant average control [M122 12.2-9] (M3.4).
- **M3.4** needs the separator: without it the exhaust is 24 % water (section 4). Gland seals feed themselves at high load [turbine-support-systems.md](turbine-support-systems.md).

## Open questions

1. **Isolation valves: shut at cold shutdown, and gland steam after them?** Recommended: both. One step in the heat-up, and true to [M71]. The alternative, open everywhere and seals before them, changes no recorded run and leaves the valves without a use until the faults.
2. **A valve by hand beside the speed control?** Recommended: no. A Westinghouse run-up is in speed control, and by hand the valve is too coarse (section 2). Load in M3.3 gets its own control.
3. **Run-up rate and metal temperature?** Recommended: option A, 300 rpm/min, no temperature.
4. **Hold points and critical speeds?** Recommended: 500, 1500, 3000 rpm, no critical speeds. The alternative shades two ranges on the speed scale without any effect.
5. **No-load steam flow?** Recommended: 22 kg/s from 18 MW of losses (A). 57 kg/s shows more and has no source for its losses.
6. **Turbine trip on a scram already in M3.2?** Recommended: yes. At no load it could be left to the operator, as the coolant falls only about 0.5 K/min, but every real plant does it and at load it is needed within seconds.
7. **Coast-down of 80 minutes or 44?** Recommended: 80. It keeps what is built, and nothing waits for it.
8. **Turbine presets start tripped?** Recommended: yes, so that RESET is the first step of a run-up.

## Gaps

1. Sizewell B: nothing on isolation valves, speed control, run-up or trips.
2. A 3000 rpm wet steam turbine: no run-up rate, critical speeds, no-load flow or coast-down time.
3. Sections 5.8 and 11.3 named in #170: 5.8 is the auxiliary feedwater of the training simulator. 11.3 was read. Section 7.4 (the GE turbine) was not available.

## How the sources were read

On 30 December 2026. **[M71], [M113], [M115] and [M122]** were read from copies that the owner downloaded by hand, as nrc.gov refuses automated fetches: [M71] and [M113] as extracted text in full, [M115] and [M122] in the passages cited. Their figures were not seen. [C1] modules 1, 5, 7, 9 to 11 and 13, [H1] and [D1] were turned into text and searched; the passages cited were read, and of [H1] page A12 and of [C1] figure 5.4 also as drawn. Of [I1] only the table cited. [P1] was read as a web page. [B1] was seen only as a web search extract. Steamboiler was read for ideas, not for values or code. The calculations are this research's own, from a throwaway script (not committed).

## Sources

- **M71** NRC, Westinghouse Technology Systems Manual §7.1, *Main and Auxiliary Steam Systems*: <https://www.nrc.gov/docs/ML1122/ML11223A244.pdf>
- **M113** Same, §11.3, *Westinghouse Electrohydraulic Control System*: <https://www.nrc.gov/docs/ML1122/ML11223A295.pdf>
- **M115** Same, §11.5, *General Electric Electrohydraulic Control*: <https://www.nrc.gov/docs/ML1122/ML11223A298.pdf>
- **M122** Same, §12.2, *Reactor Protection System, Reactor Trip Signals*: <https://www.nrc.gov/docs/ML1122/ML11223A301.pdf>
- **C1** CANTEACH, course 234, *Turbine and Auxiliaries*: <https://canteach.candu.org/Content%20Library/20042401.pdf> (module *n* is `200424nn.pdf`)
- **H1** Sargent & Lundy, *Heat Balance Model Analysis*, SL-017758: <https://lwrs.inl.gov/content/uploads/11/2024/08/HeatBalanceModelAnalysis.pdf>
- **D1** Dragosavac, Mijajlov and Damjanac, *Estimation of the moment of inertia of a unit in a thermal power plant*, 2025: <https://asistent.ceon.rs/index.php/zeint/article/download/63014/29780>
- **I1** review of inertia and frequency control, arXiv 2004.02951: <https://arxiv.org/pdf/2004.02951>
- **P1** *New procedure speeds cold start, protects turbine*, Power Engineering, 1995: <https://www.power-eng.com/coal/new-procedure-speeds-cold-start-protects-turbine/>
- **B1** M. Banaszkiewicz, *Steam turbines start-ups*, 2014 (search extract only): <https://www.imp.gda.pl/files/transactions/126/126_12_.pdf>
