# Protections follow a Westinghouse plant, and a session ends where the model stops being true

Scrams, their setpoints and the hand-operated startup blocks follow a Westinghouse four-loop plant (`docs/research/reference-plant.md`; the full list is in issue #8). The pressurizer level scram is left out, as that level is automatic. Three things are deliberately different:

- A short reactor period blocks rod withdrawal at 30 s and scrams at 15 s. A real plant trips on how fast flux changes; period is what the operator reads here.
- Rod withdrawal is blocked below 288 °C average coolant temperature, shutdown banks included, because without boron control the moderator coefficient of a cold core is positive. A scram during heat-up therefore inserts nothing.
- No control bank can be withdrawn until all shutdown banks are fully out. It is a hard rule with no alarm: a status LCD on the board says why.
- One scram reset, possible once all rods are in and no scram condition is true, with no separate relatching.

**Overpower delta T.** The scram "overpower delta T" trips when the hot leg is more than 109 % of delta T at full power above the cold leg, and the warning "Delta T high" comes on at 103 %, both (A). It guards the fuel against too much power, as the trip of that name in a Westinghouse plant does, and here also against too much power for the flow: below 10 % power the "coolant flow low" scram is off. It is always watched and has no startup block. A real setpoint varies with coolant temperature; this one is fixed. Delta T at full power is what the engine gives at full power and full flow, 33.8 K (A) at the start of the 100 % preset, so the warning is at about 34.8 K and the scram at about 36.8 K. It was 32.7 K until [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202), taken without a turbine, at a hotter coolant. The ticket (#89) expected 36 and 38 K, from an estimate of 35 K at full power.

**Steam generator level low.** The scram trips below 11.5 % of the narrow range, is always watched and has no startup block ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md), [research](../research/control-and-protection.md)). The scram reset is refused while the level is still below it. The level shrinks further after the scram and may read 0 % for a quarter of an hour.

**Feedwater below steam flow** ([ADR 0023](0023-extraction-steam-and-full-power.md), [research](../research/extraction-steam-and-full-power.md)). The scram trips when the steam flow is above the feedwater flow by more than 756 kg/s **and** the steam generator level is below 25.5 %; either one alone does nothing. It is always watched and has no startup block, and the scram on low level at 11.5 % stays. Steam flow is all the steam that leaves the steam generators, through the relief and safety valves too, as the flow instruments at their outlet see it. Feedwater is that through the feedwater valve: what the start-up feed pump adds does not pass those instruments, as auxiliary feedwater does not. It is the scram of a Westinghouse plant; no source shows whether Sizewell B has it. It has a lamp on the protections panel, lit while it is the first cause, and no band on the level gauge, as the level alone does not scram at 25.5 %. Decided by the owner on 31 December 2026 (Q200.1 to Q200.3): its lamp stays on the Protections panel, though no other scram has one; the level gauge does not show the 25.5 %, as the level alone does not scram there; and the start-up feed pump does not count as feedwater, as the flow instruments of the main feedwater do not see it.

**Turbine trip** ([ADR 0022](0022-generator-and-load.md)). A turbine trip above 50 % reactor power (A), whatever its cause, by hand included, scrams with the cause "turbine trip", as the bypass cannot take the steam. It acts on the trip and not on a turbine that stands tripped, so it is no scram condition that stands: it never refuses the reset. It has no startup block. Where a scram condition of the reactor stands at the moment of the trip, that one is the first cause; a scram trips the turbine, and each keeps its own first cause.

**Trips of the feed pumps** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)). A trip stops pumps and does not scram.

| Trip | At | What it does | Start again |
| --- | --- | --- | --- |
| Steam generator level high | above 69 % | stops both feed pumps and the start-up feed pump, and shuts the feedwater valve | below 60 % (A) |
| Deaerator level low | below 10 % (A) | stops both feed pumps | from 12 % (A) |

A tripped pump goes to OFF, and a start is refused while the cause stands, with the reason on the status LCD; there is no separate reset. At either trip the feedwater valve in manual loses its opening, and while the trip on high level stands the knob is refused. The yellow warning "Feed pumps tripped" names its cause, the first one if a second follows. It comes when a trip stops a running pump, and stands as long as a cause does, and after that until one of the three pumps runs again.

The relief and safety valves of the pressurizer act on their own and never stick, and so do the steam relief and safety valves ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)). Their alarms are "Pressurizer relief or safety valve open", "Steam relief valve open" and "Steam safety valve open".

The warning "RHR on, no heat-up" comes on when the fourth reactor coolant pump starts while residual heat removal is in service: it takes out up to 30 MW and the pumps add 14 MW, so the coolant stays at 50 °C, and nothing else on the board says so. It waits for the fourth pump because residual heat removal belongs on in cold shutdown, and a warning that is lit from the start gets ignored. It is a prompt and not a fault: a real start-up runs both for a while. Switching residual heat removal off or a pump stopping ends it; the condition is on or off, so it has no clearing point. The order of the two actions tells a heat-up from a cooldown (#113, decided on 27 December 2026): residual heat removal taken into service with four pumps running raises nothing, and nor does a preset that starts that way. The order is judged from the loaded preset on. Two cases are accepted: in a cooldown on residual heat removal, a pump stopped and started again raises the warning; in a heat-up, residual heat removal switched back on by mistake with four pumps running gives none.

The warning "Cold shutdown margin low" is on when the core, cold (50 °C), with all rods in and without xenon, would be less than 1000 pcm (A) subcritical at the present boron, below about 680 ppm ([ADR 0018](0018-xenon-and-a-random-power-history.md)). It is always watched, rods in or out, and has no scram or block.

The withdrawal block on a short period comes and goes about once a second while the lever is held against it, as the period lengthens when the rods stop. The block follows the period, but the status LCD and the alarm hold it until the lever is let go, so that it is one alarm and not a hundred. The coolant cold alarm likewise stands from the try until the lever is let go.

Decided on 26 December 2026: **an alarm on a measured value has a clearing point** a little back past its setpoint, so that a value that hovers there gives one alarm. After a scram with the bypass shut, the primary pressure went 149.84, 150.09 and then 147.8 bar, and "Pressurizer pressure low" came twice within 7 s. The clearing points are all assumed (A):

| Alarm | Comes on | Clears |
| --- | --- | --- |
| Pressurizer pressure low | below 150 bar | at 151 bar |
| Pressurizer pressure high | above 160 bar | at 159 bar |
| Margin to boiling low | below 15 K | at 16 K |
| Coolant flow low | below 95 % | at 96 % |
| Power high | above 103 % | at 102 % |
| Startup scram near, source range (A) | 50 000 counts/s or more | at 45 000 counts/s |
| Startup scram near, intermediate range (A) | 2.0e-4 A (20 % power) or more | at 1.9e-4 A (19 %) |
| Startup scram near, power range low setting (A) | 20 % power or more | at 19 % |
| Delta T high | above 103 % of delta T at full power | at 102 % |
| Neutron level rising while shut down | 2 × the lowest count rate | at 1.8 × |
| Cold shutdown margin low | below 1000 pcm | at 1100 pcm |
| Coolant off programme | more than 2.8 K off the reference temperature | below 2.0 K off |

The warnings of the condenser, the hotwell and the storage tank have theirs in [ADR 0014](0014-condenser-vacuum-and-hotwell.md), those of the steam generator and deaerator levels in [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md).

- "Coolant off programme" ([ADR 0022](0022-generator-and-load.md)) is watched only with the generator breaker closed and the bypass shut. The bypass counts as shut below 0.5 % opening and as open again from 1 % (A), so that the warning does not come and go while it closes.
- A valve alarm has none: it follows its valve, and comes back as new when the valve opens again, also after it was acknowledged. Its name states a fact about the valve, and a second opening is news. Holding "Steam relief valve open" until 78.1 bar was rejected: after that same scram it would have said so for over two minutes with the valve shut.
- **Pressure warnings in a normal run are kept** (owner, 1 January 2027), as they are true: "Pressurizer pressure low" in every cool down, and "Pressurizer pressure high" after a turbine trip at 20 % turbine load, at 160.6 bar at most, without a scram or an open valve.
- The scram alarm follows the scram, and the short period and coolant cold alarms already wait for the lever. Scram setpoints are not affected.
- An alarm that is no longer watched, such as low flow at 10 % power or less, ends at once.
- The band on a gauge stays at the setpoint, without a mark for the clearing point. The alarm can therefore still be on with the needle just back in the green.

A session ends when the coolant outlet reaches boiling, the average fuel temperature reaches 1400 °C (assumed, standing for the hottest spot melting) or primary pressure reaches 190 bar (general knowledge, not in the research). Boiling ends it at once, not by way of fuel temperature: the model keeps the coolant liquid (ADR 0006) and cannot show what happens next.

It also ends with **"Steam generators dry"** when the four hold less than a quarter (A) of their water at no load: less than 55 t of 220 t, the water alone and not the steam with it. The heat transfer of the model does not know that tubes are uncovered ([ADR 0014](0014-condenser-vacuum-and-hotwell.md)). The value reads as tonnes of water left.

A reset is refused while any scram condition that is armed and not blocked is true, not only the first cause, and the status LCD names it. Accepting it would scram again at once.

The status LCD shows a withdrawal block for as long as it applies, so it is never blank in cold shutdown: the operator sees why before trying. The blocks that stop every rod are one message, its causes in the order scram, coolant, period; the blocks of the control banks and of the bypass are messages of their own. The last refusal comes first, and a refused rod movement that a standing block already says is not shown twice, so at most four messages stand. The LCD has a fixed height: two columns of three rows on a big screen, one column of four rows on a laptop (#171). A gauge shows a band only while its protection is active.

While a startup scram is not blocked, its gauge has three zones: block available, warning and scram, on the source range, the intermediate range and, for the low setting, reactor power. The block zone runs from the block point and is blue, as nothing is warned of there and yellow only means warning (#192). The yellow zone runs from the warning point, the red one from the setpoint. All come and go with the block of their scram. One warning, "Startup scram near", serves all three: it is on while any of them is at or past its warning point and not blocked. Each keeps its own clearing point, so one that has come on does not make another one, between its clearing point and its warning point, count as on. The warning points are assumed (A), at half the source range setpoint and at 20 % for the two others. The 103 % warning and the 109 % scram on reactor power are apart from this. On the logarithmic scale of the intermediate range the yellow zone is only about 2 px wide, so the needle covers it when the warning comes on. That is accepted (31 December 2026): the warning itself calls the operator, and a shorter scale or a minimum width, which would draw a zone off its values, was rejected. The intermediate range has its own gauge, reactor power on a logarithmic scale from 10⁻⁶ % (assumed, about the shutdown level). It reads detector current in amps, in powers of ten, as on a Westinghouse-type plant (#157): 100 % power is 1e-3 A, linear (assumed), so the scale starts at 1e-11 A and the scram at 25 % is at 2.5e-4 A. Below 1e-10 A it reads 0 A. The gauge has no numbers on its scale, as the LCD gives the value (1 January 2027). This is the board only: the engine, the setpoints and the scenarios stay in %. A gauge of its own means that its block point is apart from zero and reactor power stays linear for the 103 % alarm and the 109 % scram.

**The block point of the source range stays at 1 × 10⁻⁴ % power (A)**, which reads 1.0e-9 A and is 10 000 counts/s. The Westinghouse table has 1e-10 A for it, the permissive P-6 ([research](../research/reference-plant.md), section 9). Decided by the owner on 1 January 2027: at 1e-10 A it would be at 1000 counts/s and at the lowest current that the gauge reads, and the procedure would change. The conversion to amps is assumed too, so the difference says little.

Blocking "source range high" also takes the high voltage off the source range detectors, as in a real plant, so the source range is off for as long as the block stands: the board reads OFF, not 0, which would read as no neutrons, and its scale is grey with no needle and no bands, as green would read as in order. The scale keeps its place so that the other readings do not move. The engine still calculates the count rate, for the protection, the scenario reports and the CSV.

Besides the gauges with a setpoint in the protections table, the reactor period has a scale: logarithmic from 5 s to 1000 s, with an infinite or negative period at the long end, as only a short positive period is a warning. Hot leg, cold leg, fuel temperature and level have none.

The power scrams act on reactor power as the neutron level gives it (see the glossary), so they ignore decay heat, as the power range detectors of a real plant do.

After a session ends, the pages, the event log, acknowledge and loading a preset still work, and every other command is refused. A panel across the middle of the board names the limit, the plant time and the value reached, shows the last ten log entries, oldest first, an acknowledge after the end included, and offers to restart the preset or choose another, with the other presets as buttons in the panel itself. Folded away it leaves a one-line bar with the limit, so that a frozen board does not pass for a pause or a fault.
