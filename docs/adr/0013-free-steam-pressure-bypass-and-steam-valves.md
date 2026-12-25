# Free steam pressure, with a bypass valve and steam relief and safety valves

**Status: accepted, being built in M2.1. Built so far: the free steam pressure, the bypass valve in automatic with its setpoint and in manual, and the knob that sets both.** Replaces the steam generator parts of [ADR 0003](0003-three-presets-and-steam-generator-pressure.md) and [ADR 0006](0006-primary-loop-pressurizer-and-steam-generator.md). Values and sources are in [the research](../research/steam-and-bypass.md); (A) marks an assumed value.

Until now the steam generator held a set pressure and made whatever steam flow that took. In M2.1 the pressure becomes a result: the valves set the steam flow, and the pressure follows from the heat that arrives, the steam that leaves and the feedwater that enters. Feedwater stays automatic, and the steam that leaves is gone from the model.

## Steam generator

- The four stay one, now with water and steam in a **fixed volume**. The steam in the generators and lines takes about 400 m³ (A). Without it the pressure would move 30 to 50 % too fast; the engine already does the same for the pressurizer, so it costs little.
- The flow through a valve is its opening times its rated flow, in proportion to the absolute steam pressure. A valve therefore passes less as the pressure drops: the bypass takes 40 % of full power at 76.3 bar, 26 % at 50 bar and 5 % at 10 bar.

## Bypass valve

- **One valve, 0 to 100 %**, passing 40 % of full-load steam flow (about 760 kg/s) at 76.3 bar (A: the pressure of the rating is not published). The real 12 valves open group by group, so together they act as one.
- **Automatic** holds a pressure setpoint: 76.3 bar at the start, adjustable from 5 to 76.3 bar (A). **Manual** holds an opening. To manual, the valve keeps the opening it had; to automatic, the controller starts from that opening and the setpoint has not changed. Neither switch makes the valve jump.
- **Low temperature shut-off:** below a coolant average of 289.4 °C the bypass shuts, so that an open valve cannot overcool the core. In automatic it opens again by itself from 290.4 °C (A). In manual the opening goes to 0 and stays there until the operator opens it, or the plant would swing between open and shut. The status LCD gives the reason; there is no alarm, as it would stand all through cold shutdown.
- **Override:** can be switched on at any time and stays on until switched off. While the coolant is below the shut-off temperature it allows a quarter of the capacity, the cooldown group of the real plant; above it, the full range.
- Only the pressure mode is built. The average temperature modes work on turbine signals and come with epic 3.

## Steam relief and safety valves

- **Steam relief valves:** the four as one, automatic, opening gradually from 78.6 bar to fully open at 80.6 bar (A). Together they pass about 16 % of full-load flow. Hand control comes with M2.2, where the bypass can be blocked and they are the only way to cool down.
- **Steam safety valves:** five steps at 82.7, 83.5, 84.4, 85.3 and 86.1 bar (the last two A), automatic only. Each step opens at once and closes 5 % below its setting (A). Together they pass full-load flow (A).
- The pressurizer has such valves too, so the names always say which: steam relief valve, pressurizer relief valve, and the same for the safety valves.

## Board

- A page for the secondary loop, laid out like the primary loop panel: gauges on the wall, controls on the desk. Its title is "Steam", short enough to keep SCRAM on the first row of the header at 1280 px.
- **"Room on the bypass" comes first**: the heat to the steam generators against the most the bypass can take at this pressure. In automatic the pressure stays flat until the valve is fully open, so a pressure gauge alone warns too late. The reactor page shows the same reading, as that is where rods are withdrawn.
- Setpoint and opening are changed with a **knob: LOWER, HOLD, RAISE**, faster the further it is turned, and it springs back to HOLD. There are no input fields. It works in real seconds, so a setpoint does not race away at a high playback speed.
- Alarms: yellow for **Bypass near its limit** (heat at 80 % of what the bypass can take, A), **Bypass at its limit** (fully open with the pressure above the setpoint) and **Steam relief valve open**; red for **Steam safety valve open**. The existing alarm becomes "Pressurizer relief or safety valve open".

## Considered options

- **Four valve groups:** rejected. They add controls but no behaviour, apart from the limit of the override.
- **No steam volume:** simpler, and at first recommended. Rejected because M2.1 rewrites this calculation anyway.
- **A main steam isolation valve:** put off to epic 3. In M2.1 the bypass is all there is behind it and never sticks, so it would only do what closing the bypass does.
- **A knob that stays where it is turned**, as in steamboiler: rejected. Forgotten, it runs the setpoint to its end.
- **A single bar of heat against all valves, or a strip on the reactor page:** tried in a prototype. The usual layout won, as it matches the other panels.

## Consequences

- The coolant average rises with power at constant steam pressure: about 299 °C at 30 %, where the falling pressure of ADR 0006 gave 297 °C.
- Hot standby sits at 291.7 °C, only 2.3 K above the shut-off and 3.7 K above the withdrawal block of ADR 0007. The margin is that of the real plant.
- With the override, the bypass takes only about 42 MW at 9 bar. That is enough for decay heat and all pumps after a run at 30 %, not soon after a long run at full power.
- No Sizewell B values were found. Values marked SNP\* in the research keep their (A) in code until they are checked on the page.
