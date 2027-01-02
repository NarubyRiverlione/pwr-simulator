# Turbine run-up: isolation valves, speed control and trips

**Status: accepted, built in M3.2.** The golden runs `run-up` and `turbine-trip` and the edge scenario `run-up-without-power` show it, and the chapter "Turbine run-up" of the procedure. Decided by the owner on 30 December 2026, for M3.2 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md) ([#175](https://github.com/NarubyRiverlione/pwr-simulator/issues/175), [#176](https://github.com/NarubyRiverlione/pwr-simulator/issues/176), [#177](https://github.com/NarubyRiverlione/pwr-simulator/issues/177), [#178](https://github.com/NarubyRiverlione/pwr-simulator/issues/178), [#179](https://github.com/NarubyRiverlione/pwr-simulator/issues/179), [#180](https://github.com/NarubyRiverlione/pwr-simulator/issues/180), [#181](https://github.com/NarubyRiverlione/pwr-simulator/issues/181)). Changes [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md), which put off the isolation valves and planned another speed control, and [ADR 0020](0020-turbine-support-systems.md), whose oil pumps and turning gear now have to follow a rotor at speed. Values and sources are in [the research](../research/turbine-run-up.md); (A) marks an assumed value.

M3.2 takes the turbine from the turning gear to 3000 rpm on steam from the reactor, holds it there without load, and lets it coast down after a trip.

## Main steam isolation valves

- **One switch for the four**, OPEN and SHUT, with 5 s of travel. The steam relief and safety valves are before them; the bypass, the turbine and the gland steam after them, as in a Westinghouse plant.
- **Shut at cold shutdown, open in every other preset.** The operator opens them in the heat-up, before the gland steam, and shuts them in the cool down, after it. Forgotten in the heat-up, there is no gland steam and so no vacuum. The recorded runs from cold are recorded anew; the owner approved that.
- **With them shut** the bypass keeps its mode and opening but passes nothing, and the glands lose their seal. In automatic the bypass holds the opening it had, instead of opening further on the rising pressure. Unless the valves are fully open, the bypass limit and "Room left" read 0 % and the two bypass warnings stay off (owner).
- **No warming valves and no automatic closure.** Its signals are those of a broken steam line and come with the faults.

## Speed control

- **The operator** resets the turbine and picks a speed: 500, 1500 or 3000 rpm, or the overspeed test. **The speed control** moves the turbine valve, ramps at 300 rpm/min (A) and holds the speed. So a run-up takes 10 minutes. With the generator on the grid no speed can be picked, and the valve passes the flow of the load control ([ADR 0022](0022-generator-and-load.md)).
- **No turbine valve by hand**, the one system without a manual mode. Holding 3000 rpm takes about 1.1 % of valve opening, and 0.4 % more ends in the overspeed trip. "By hand" in ADR 0012 means here that the operator resets, picks the speeds and decides when.
- **The stops at 500 and 1500 rpm are optional and do nothing to the plant.** They are there because real controls have them, and give the procedure a place for its checks.
- **No metal temperature and no critical speeds.** Thermal stress can come with the faults.
- **One turbine valve** stands for the stop, throttle and governor valves: flow = opening × 1743 kg/s × pressure / 70 bar (A).
- **Overspeed test:** accepted only from 3000 rpm. It ramps on until the trip, which cannot be seen otherwise before there is load to lose. "From 3000 rpm" is within 5 rpm (A), also for a moment while the rotor coasts down through it after a RESET. Trimmed 5 rpm in the direction of its speed offset ([ADR 0022](0022-generator-and-load.md)) the turbine is up to 5.4 rpm off and the test is refused; nobody needs that trim for it (owner, 1 January 2027).
- **Run-up without reactor power is allowed.** From hot standby the turbine takes 51 MW against about 14 MW of pump heat: the coolant cools, the bypass shuts, rod withdrawal is blocked and "Pressurizer pressure low" comes on, as the plant really cools down (owner, 1 January 2027). The procedure runs up from about 10 % power.

## Turbine

- **Two sections**, each with an efficiency on the drop at constant entropy: 0.77 for the high pressure and 0.73 for the low pressure turbine (A), which reproduce a published heat balance. The pressure between them is 12.5 bar × flow / 1743 kg/s, never below the condenser. Since M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md), [#197](https://github.com/NarubyRiverlione/pwr-simulator/issues/197)) steam is extracted at 26.5, 7 and 4 bar (A), a moisture separator takes 95 % of the water between the turbines, and the low pressure turbine drains 7 % of its inlet to the condenser (A), with an efficiency that falls with the moisture (A). The reheater is not built yet.
- **Rotor:** 6 GJ at 3000 rpm (A).
- **Losses:** 18 MW at 3000 rpm (A), of which 17.3 MW is windage, as the cube of the speed, and the rest a bearing friction of 1/6 rpm each second. So holding 3000 rpm takes about 20 kg/s.
- **Coast-down: about 80 minutes.** The friction alone gives the 30 s from 5 rpm that is built. The operator can reset and run up again on the way down.

## Trips

A trip shuts the turbine valve at once, clears the chosen speed, opens the generator breaker ([ADR 0022](0022-generator-and-load.md)) and stays until RESET. The bypass takes the steam back. Above 50 % reactor power it scrams the reactor ([ADR 0022](0022-generator-and-load.md)).

| Trip | Setpoint |
|---|---|
| By hand | |
| Overspeed | 3300 rpm (A) |
| Condenser pressure | 254 mbar (A) |
| Lube oil pressure | 0.4 bar above the atmosphere (A) |
| Reactor scram | |
| No cooling water pump running | |
| Isolation valves shut | |

- **The last two are there for the model.** It does not raise the condenser pressure when steam arrives without cooling water, so the vacuum trip would not see it; this trip can go once it does. No real plant was found that trips on shut isolation valves, but the speed control would open the valve wide behind them, and opening them again would throw full steam on the rotor. The valves count as shut for it from the moment their switch is at SHUT, and as open again once it is at OPEN.
- **The scram trips the turbine already now.** Without load the operator could do it, but with load it is needed within seconds, and M3.3 should not take away a habit.
- **RESET is refused**, with the reason, while the cause of a trip stands, and with the rotor below 5 rpm: "rotor not on turning gear". Without that rule the turbine could roll from standstill without jacking oil in the 40 minutes or so that the vacuum outlives the seals. With several causes it names one, the next once that is solved (owner, 1 January 2027): rotor not on turning gear, overspeed, condenser pressure, lube oil pressure, scram, no cooling water pump, isolation valves shut.
- **Every preset starts tripped**, so RESET is the first step of a run-up.
- **"Turbine trip" is a red alarm** with the first cause, as the turbine is critical to the working of the plant (owner). It comes on only when a protection trips a turbine that was reset, the overspeed test included, and its condition ends on RESET. A trip by hand gives the lamp and a line in the event log. The tripped lamp shows the state, also at the start, so that no alarm is lit from the start ([ADR 0007](0007-protections-alarms-and-session-limits.md)).

## Changes to ADR 0020

| System | Change |
|---|---|
| Lube oil pump | OFF, STANDBY, ON. STANDBY starts it below 0.8 bar (A); started so, it does not stop by itself (A) |
| Shaft oil pump | new, on the rotor, without a control: gives 1.1 bar from 2700 rpm |
| Jacking oil pump | needs lube oil pressure, 0.3 bar (A), instead of the lube oil pump. Stops above 600 rpm with its switch left ON, and starts again below it |
| Turning gear | lets go above 5 rpm with its switch left ON and engages again when the rotor comes to rest. Without oil it trips only while engaged, or when it has to engage |

**Coasting down without lube oil costs only the warning "Lube oil pressure low" while the rotor turns** (owner, 30 December 2026). Once it stands still without oil, the turning gear trips, the gland steam shuts by itself, and with the seals open the vacuum is lost, each with its warning. In reality coasting down without oil destroys the bearings. This is a known gap: bearing damage and a DC emergency pump come with the faults.

## Board and procedure

- The isolation valves are in the "Steam" plate of "Steam generation". The run-up is on the page "Turbine".
- **Layout: two rows**, chosen by the owner on 30 December 2026 from three tried in [#175](https://github.com/NarubyRiverlione/pwr-simulator/issues/175). The support systems of ADR 0020 move into one row at the top, a plate each: "Lube oil pump", "Jacking oil pump", "Turning gear", "Gland steam" and "Condenser". Below it the run-up from left to right: "Turbine trip" with the lamp, TRIP, RESET and the first cause; "Turbine speed" with the choice of speed; "Turbine valve" with its opening and the steam flow. It fits at 1920 and 1280 px without scrolling. Not chosen: four plates in the column Shaft, which fits too, and a drawing of the steam path across the lower half.
- **SCRAM, TRIP and the OPEN of the generator breaker sit under a clear safety cover**, the one of "Start" ([ADR 0018](0018-xenon-and-a-random-power-history.md)), decided by the owner on 2 January 2027 in [#194](https://github.com/NarubyRiverlione/pwr-simulator/issues/194). It lifts by itself for the pointer, the keyboard focus and the press, so one click, tap or key press stays enough. Only SCRAM has the yellow and black hazard frame, or it would stop standing out. ARM and RESET have no cover.
- **The speed buttons** read 500, 1500 and 3000, without the unit, and OVERSPEED TEST. The reading is named "Turbine speed" on every page, no longer "Rotor speed".
- **The shaft oil pump** has no lamp or reading of its own: the lube oil pressure shows it. The overviews show only the major components, not the support systems (owner).
- The procedure gets the isolation valves in chapters 1 and 7, and chapter 6 "Turbine run-up" from the 10 % preset; the cool down is chapter 7 since. Chapter 5 stays; M3.3 decides on it. Since M3.3 it is gone and "Turbine run-up" is chapter 5 ([ADR 0022](0022-generator-and-load.md)). Since M3.4 the cool down is chapter 8, after "To 100 %".
- The secondary overview has a lamp by the low pressure turbine that reads "Tripped" or "Reset", as on the page "Turbine".

## Considered options

- **A metal temperature** with a slow run-up from cold and a penalty: rejected, more waiting. It would have given the hold points a use.
- **One button for 3000 rpm with a HOLD, or only 3000 rpm:** rejected for the stops of a real control.
- **57 kg/s without load:** shows more on the board, but no source supports 47 MW of losses.
- **A coast-down of 44 minutes:** rejected, it changes the 30 s that is built, and nobody has to wait for either.
- **A yellow warning for the turbine trip**, as "Feed pumps tripped" is: rejected by the owner.
