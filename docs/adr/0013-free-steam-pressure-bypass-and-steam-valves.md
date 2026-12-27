# Free steam pressure, with a bypass valve and steam relief and safety valves

**Status: accepted, built in M2.1: the free steam pressure, the bypass valve in automatic with its setpoint and in manual, the knob that sets both, the steam relief and safety valves with their alarms, the feedwater temperature that follows the load, the low temperature shut-off with its override, and the two alarms of the bypass.** Replaces the steam generator parts of [ADR 0003](0003-three-presets-and-steam-generator-pressure.md) and [ADR 0006](0006-primary-loop-pressurizer-and-steam-generator.md). Values and sources are in [the research](../research/steam-and-bypass.md); (A) marks an assumed value.

Until now the steam generator held a set pressure and made whatever steam flow that took. In M2.1 the pressure becomes a result: the valves set the steam flow, and the pressure follows from the heat that arrives, the steam that leaves and the feedwater that enters. Feedwater stays automatic, at a temperature that follows the steam flow, and the steam that leaves is gone from the model.

## Steam generator

- The four stay one, now with water and steam in a **fixed volume**. The steam in the generators and lines takes about 400 m³ (A). Without it the pressure would move 30 to 50 % too fast; the engine already does the same for the pressurizer, so it costs little.
- The flow through a valve is its opening times its rated flow, in proportion to the absolute steam pressure. A valve therefore passes less as the pressure drops: the bypass passes 40 % of full-load steam flow at 76.3 bar, 26 % at 50 bar and 5 % at 10 bar. In heat that is about 44 %, 31 % and 7 % of full power, as the feedwater is then colder than at full load.

## Feedwater

- The feedwater is as warm as saturated water at the pressure of the extraction steam that heats it, and that **pressure is in proportion to the steam flow** (A): at full-load flow, 1908 kg/s, it is the saturation pressure of 227 °C, about 26.5 bar.
- **Never below 30 °C** (A), also without steam flow, and never above 227 °C (A), also above full load.
- The load is **all the steam that leaves the steam generators**, through any valve, and the temperature follows it at once. A heater with a lag comes with M2.3 and uses the same curve, but water from the warm deaerator is never below 105 °C ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).
- The **bypass limit** is worked out with the feedwater temperature of the flow through the fully open valve, not of the present flow.
- At 76.3 bar, a steady 1 % of full load gives about 59 °C and 14 kg/s, 10 % 122 °C and 152 kg/s, 30 % 164 °C and 497 kg/s.
- No published part-load feedwater temperatures were found for the reference plant in a short search, so the curve is derived. The proportion of extraction pressure to steam flow is the usual rule for a turbine; until epic 3 the bypass stands in for that flow.

## Bypass valve

- **One valve, 0 to 100 %**, passing 40 % of full-load steam flow (about 760 kg/s) at 76.3 bar (A: the pressure of the rating is not published). The real 12 valves open group by group, so together they act as one.
- **Automatic** holds a pressure setpoint: 76.3 bar at the start, adjustable from 5 to 76.3 bar (A). **Manual** holds an opening. To manual, the valve keeps the opening it had; to automatic, the controller starts from that opening and the setpoint has not changed. Neither switch makes the valve jump.
- **Low temperature shut-off:** below a coolant average of 289.4 °C the bypass shuts, so that an open valve cannot overcool the core. In automatic it opens again by itself from 290.4 °C (A). In manual the opening goes to 0 and stays there until the operator opens it, or the plant would swing between open and shut. The status LCD gives the reason; there is no alarm, as it would stand all through cold shutdown.
- **Override:** can be switched on at any time and stays on until switched off. While the coolant is below the shut-off temperature it allows a quarter of the capacity, the cooldown group of the real plant; above it, the full range.
- **Known limitation: the plant can swing around the shut-off temperature.** Seen with the override on, in automatic, at power, with the setpoint far below the present pressure: at 10 % power and a setpoint of 60 bar, the most the valve may open jumps between a quarter and the full range about every 7 s, with the coolant between 288.3 and 289.6 °C. The reactor follows the steam to about 17.5 % power, more than a quarter takes. It does not happen with the reactor shut down, as in a cooldown, nor at a setpoint of 70 bar. Automatic without the override cycles in the same case, between 288.1 and 291.1 °C about every 20 s.
- **Accepted: the controller lags a fast rise in power.** When power rises as fast as in the golden path, the steam relief valve opens before the bypass is fully open, and "Bypass at its limit" comes after it. "Bypass near its limit" is on by then, so the operator is warned in time.
- Only the pressure mode is built. The average temperature modes work on turbine signals and come with epic 3.

## Steam relief and safety valves

- **Steam relief valves:** the four as one, automatic, opening gradually from 78.6 bar to fully open at 80.6 bar (A). Together they pass about 16 % of full-load flow. Hand control came with M2.2 ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)), where the bypass can be blocked and they are the only way to cool down.
- **No flow below the atmosphere:** at a steam pressure of 1.013 bar or lower the relief valves pass nothing, whatever their opening; above it the flow fades in over the first 0.001 bar (A) and is from there in proportion to the absolute pressure ([#111](https://github.com/NarubyRiverlione/pwr-simulator/issues/111)). The opening, its lamp and the alarm follow the valve, not the flow. No air flows in: that is left out. The fade-in is there for a heated plant that sits at the atmosphere with the valve open: with a plain cut-off the pressure holds, but the steam and feedwater flow on the board switch between 0 and about 4 kg/s several times a second. With it they stay at what the heat boils off.
- **Steam safety valves:** five steps at 82.7, 83.5, 84.4, 85.3 and 86.1 bar (1185, 1197, 1210, 1222 and 1234 psig), automatic only. Each step opens at once and closes 5 % below its setting (A).
- Each step has its own flow, for the four steam lines together: 405, 416, 427, 441 and 454 kg/s, about 2144 kg/s in all. Each is rated at 3 % above its own setting. The 3 % is taken on the gauge pressure in psig and then converted to absolute bar: 85.2, 86.0, 86.9, 87.8 and 88.6 bar. The flow is in proportion to the absolute pressure, so the first step passes about 393 kg/s when it opens at 82.7 bar. Settings and flows are those of the sister plants ([research](../research/condenser-and-hotwell.md), section 8, [#110](https://github.com/NarubyRiverlione/pwr-simulator/issues/110)).
- The pressurizer has such valves too, so the names always say which: steam relief valve, pressurizer relief valve, and the same for the safety valves.

## Board

- A page for the secondary loop, in three columns: steam and feedwater, with a placeholder for the feedwater pumps; the bypass valve with the room on the bypass below it; the "Feedwater" plate reads the feedwater flow and temperature; and placeholders for the turbine speed and the turbine valve, which come with epic 3. It was first laid out like the primary loop panel, with gauges on the wall and controls on the desk. Its title is "Secondary loop". Every page gives its title the same width in the header, over two lines if needed, so the status LCD keeps its width and SCRAM stays on the first row at 1280 px.
- **Plan for the third column in epic 3**, after the turbine panel of steamboiler: *Turbine speed* has the speed with its scale, the speed modes free, ramp up and hold, a lamp for synchronised, and buttons for the run-up points. *Turbine valve*, below it, has the opening, the steam flow to the turbine and a knob like that of the bypass valve, which works only in free, as the controller moves the valve in the other modes. Still open: the rated speed and the run-up points, which need a source; another name for the mode "hold", as the knob has a HOLD position too; and the place of the turbine trip and its reset.
- **"Room on the bypass"** sits below the valve it is about: the heat to the steam generators against the most the bypass can take at this pressure. In automatic the pressure stays flat until the valve is fully open, so a pressure gauge alone warns too late. The reactor page does not show it (the owner removed it on 2026-12-26); there the two bypass alarms give the warning.
- Setpoint and opening are changed with a **knob: LOWER, HOLD, RAISE**, faster the further it is turned, and it springs back to HOLD. There are no input fields. It works in real seconds, so a setpoint does not race away at a high playback speed. An arrow key held on it turns it a quarter, and after 1 s further, to a full turn after 3 s: a fixed speed would be too slow for the whole range or too coarse to set a value. A key press also gives one step at once (0.1 bar or 1 %), counted from what the board reads, so that every press shows: from 21.9998 %, which reads 22 %, up goes to 23 % and down to 21 %, and from 21.4 % up goes to 22 %. It stops at the end of the range, also where the board reads that end already (99.7 % up goes to 100 %). What the held key adds counts from 0.2 s on (A), so that a tap gives one step.
- In automatic, "Opening by hand" reads "—", as no such value is kept: manual starts from the opening the valve has. The setpoint is kept, so it stays visible in manual.
- Alarms: yellow for **Bypass near its limit** (heat at 80 % of what the bypass can take, A), **Bypass at its limit** (fully open with the pressure above the setpoint) and **Steam relief valve open**; red for **Steam safety valve open**. The existing alarm becomes "Pressurizer relief or safety valve open". The valve alarms follow their valve; the two of the bypass have a clearing point ([ADR 0007](0007-protections-alarms-and-session-limits.md)): "near its limit" clears at 78 % (A), "at its limit" when the valve is less than 98 % (A) of its allowed opening or the pressure is back at the setpoint. Neither comes on while the bypass is shut off: the status LCD gives the reason, and the steam relief valve alarm follows. "At its limit" is also off while the override limits the valve to a quarter, and ends when that limit starts: a normal cooldown would otherwise set it off at every step of the setpoint ([#96](https://github.com/NarubyRiverlione/pwr-simulator/issues/96)). With the full range allowed it works as described, the override on or off; "near its limit" also watches the quarter.

## Considered options

- **Four valve groups:** rejected. They add controls but no behaviour, apart from the limit of the override.
- **No steam volume:** simpler, and at first recommended. Rejected because M2.1 rewrites this calculation anyway.
- **A main steam isolation valve:** put off to epic 3. In M2.1 the bypass is all there is behind it and never sticks, so it would only do what closing the bypass does.
- **A knob that stays where it is turned**, as in steamboiler: rejected. Forgotten, it runs the setpoint to its end.
- **A single bar of heat against all valves, or a strip on the reactor page:** tried in a prototype. The usual layout with separate plates won, as it matches the other panels.

## Consequences

- The coolant average rises with power at constant steam pressure: about 299 °C at 30 %, where the falling pressure of ADR 0006 gave 297 °C.
- Hot standby sits at 291.7 °C, only 2.3 K above the shut-off and 3.7 K above the withdrawal block of ADR 0007. The margin is that of the real plant.
- With the override, the bypass takes only about 55 MW at 9 bar. That is enough for decay heat and all pumps after a run at 30 %, not soon after a long run at full power.
- No Sizewell B values were found. Values marked SNP\* in the research keep their (A) in code until they are checked on the page.
