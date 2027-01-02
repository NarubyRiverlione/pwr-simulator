# Extraction steam and full power

**Status: accepted, built in M3.4 ([#196](https://github.com/NarubyRiverlione/pwr-simulator/issues/196) to [#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203)).** Decided by the owner on 31 December 2026, for M3.4 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md). Built with [#196](https://github.com/NarubyRiverlione/pwr-simulator/issues/196) (prototype), [#197](https://github.com/NarubyRiverlione/pwr-simulator/issues/197), [#198](https://github.com/NarubyRiverlione/pwr-simulator/issues/198), [#199](https://github.com/NarubyRiverlione/pwr-simulator/issues/199), [#200](https://github.com/NarubyRiverlione/pwr-simulator/issues/200), [#201](https://github.com/NarubyRiverlione/pwr-simulator/issues/201), [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202) and [#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203). Changes [ADR 0007](0007-protections-alarms-and-session-limits.md) (a scram more), [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md) (the feedwater curve, and only the pressure mode of the bypass), [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md) (heating from outside), [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md) (the start-up feed pump) and [ADR 0022](0022-generator-and-load.md) (the stop at 60 % and what 100 % turbine load is). Each of them holds until the ticket that changes it is built. Values and sources are in [the research](../research/extraction-steam-and-full-power.md) ([#174](https://github.com/NarubyRiverlione/pwr-simulator/issues/174)); (A) marks an assumed value.

M3.4 heats the feedwater with steam from the turbine, dries and reheats the steam between its sections, and takes the plant to 100 %.

## Feed heating

- **One low pressure heater, the deaerator and one high pressure heater**, on extraction steam of the turbine. A real plant has six or seven stages; they give the operator nothing to do. The stand-in heater goes.
- **Extraction pressures** at full load: 26.5 bar for the high pressure heater, 7 bar for the deaerator and 4 bar for the low pressure heater (A), each in proportion to the turbine flow.
- **The drains run into the deaerator** on pressure, without heater drain pumps; those of the low pressure heater run into the condenser. No level control and no controls for the operator.
- **At low load the deaerator heating stays from outside**, by its switch, up to 105 °C. It stands for auxiliary steam: at cold shutdown the plant has none of its own. Above about 17 % turbine load the extraction takes over by itself.
- **On the bypass, without the turbine,** the feedwater is only as warm as the deaerator.

## Turbine

- **100 % turbine load is 1743 kg/s** to the high pressure turbine, no longer 1908: the reheater takes 164 kg/s of the main steam.
- **The moisture separator** works by itself and takes 95 % of the moisture.
- **The reheater is one switch**, "Reheater steam", OFF or ON, and rises to full in 10 minutes (A); a real one takes an hour. Its steam follows the flow of the turbine, so a trip ends it. It is worth little output, about 7 MWe; what it does is keep the exhaust dry. Yellow warning "Exhaust moisture high" from 13 % (A), which ends at 12 % (A).
- **Reheater steam** (#198): the flow is what the heat to 263 °C asks, about 164 kg/s at full load and a little more for each kg of low pressure flow at part load, as the pressure between the sections is lower there. OFF takes the share down over 10 minutes, as ON takes it up. Without turbine steam (trip, shut isolation valves, no load) the share is gone at once, and with the switch still on it rises from nothing once steam flows again; a turbine reset leaves the switch. A preset starts with it OFF.
- **The moisture warning stands on load until the reheater is on**, from about 23 % turbine load: accepted by the owner on 31 December 2026.
- **Output at 100 %: about 1217 MWe** gross as calculated, not fitted to the figures of Sizewell B, of which no heat balance was found.
- **The stop at 60 % goes** (done, #202). No new limit on the rate: the procedure says 3 %/min from 60 %.

## Bypass on the coolant temperature

- **A selector PRESSURE / TEMPERATURE**, worked by the operator: TEMPERATURE after loading above 15 %, PRESSURE before a cool down.
- **Why not the pressure on load:** the steam pressure falls as the load rises, so on load it is below the no-load setpoint. After a load drop a bypass on the pressure stays shut until the pressure is back up at that setpoint, while the coolant already heats up. The coolant average above its reference temperature shows at once that the reactor makes more heat than the turbine takes. At low load, in hot standby and in a cooldown the bypass itself sets the steam pressure, so there it works on the pressure.
- **On load** it opens on the coolant average above the reference temperature: dead band 2.8 K, 6.8 %/K, tripping open at 5.9 and 9.1 K. **With the turbine tripped** it opens on the coolant average above the no-load temperature: no dead band, 3.2 %/K, tripping open at 7.7 and 15.4 K.
- **It opens by itself, without arming or reset.** The valves must move within seconds. Arming guards against a failed signal, which the model does not have. The valve keeps its 5 s of full travel, so a half trips open in 2.5 s.
- **Trip open** is half the valve at the first point and all of it at the second, as two of the four groups of a real plant each. It lets go 1 K below the point (A), so that the valve does not flicker.
- **Turbine tripped** is the trip as built, until RESET: a reset turbine, also at speed with the breaker open, counts as not tripped, with its own load in the reference temperature.
- **Switching:** to PRESSURE the valve does not jump; to TEMPERATURE, and from MANUAL, the opening follows from the temperature alone, at the speed of the valve. A trip-open point is forgotten while the valve does not work on the temperature.
- **Accepted: after a turbine trip in TEMPERATURE the steam relief valve stays open** until rods go in or PRESSURE is picked. The bypass settles half open, as the coolant stays short of the 15.4 K at which all of it opens. The settings are sourced and a real plant puts rods in; the Watch list of the chapter "To 100 %" says so. Decided by the owner on 31 December 2026 (Q199.1).
- **"Bypass at its limit" on TEMPERATURE** (#202): in automatic on the temperature the valve has no use for the pressure setpoint, so the warning is on as soon as the valve is fully open; the pressure is then not looked at. In manual and on PRESSURE it stays: fully open with the pressure above the setpoint. "Near its limit" is unchanged.
- **A large load drop** is a step from 100 to 50 % turbine load, the design value of a real plant: no scram and no steam relief valve.
- **Its limit on low steam generator level is not in M3.4** but a "Nice to have": in the one case with such a level it changes nothing that shows.

## Protection and feedwater

- **New scram:** steam flow above feedwater flow by more than 756 kg/s, with the steam generator level below 25.5 %. Without a startup block; the scram at 11.5 % stays. With both feed pumps lost at 100 % it acts at 18 s instead of 31 s. The source is a Westinghouse plant; whether Sizewell B has it was not found.
- **The start-up feed pump gives 60 kg/s** (A) instead of 30. The 30 was enough after a scram from full power, as no steam generator runs dry, but the level stayed off the scale for two hours. It is now about half an hour.
- **Delta T at full power becomes 33.8 K** (A), from 32.7 K, which was taken without a turbine. To be checked on the built engine.

## Presets and scenarios

- **The preset "100 % power" comes back** on the board, on turbine load with the bypass shut.
- **Balanced** (#202): the coolant average is on its reference, 309.0 °C, and the steam pressure follows, 70.35 bar. The reactor then makes 99.98 %. With exactly 100 % the pressure would be 69.9 bar, below what the turbine valve needs to pass full load, as 1 MW is about 0.7 bar. 1216 MWe, delta T 33.79 K, fuel 850 °C, 578 ppm of boron.
- **`hold-power-100` runs again** and expects the warning "Cold shutdown margin low", which is true at that boron. [#172](https://github.com/NarubyRiverlione/pwr-simulator/issues/172) looks at the warning itself.
- **The procedure gets the chapter "To 100 %".** The way down is not in it; the owner dropped it on 2 January 2027 ([ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md)).
- **A scenario makes a large load drop with a command of its own,** which steps the turbine load. It is for scenarios only and not on the board: the operator still has at most 5 %/min, and OPEN is refused above 10 %. Decided by the owner on 31 December 2026 (Q174.12).

## Layout on the board

Chosen by the owner on 31 December 2026 from the prototype [#196](https://github.com/NarubyRiverlione/pwr-simulator/issues/196), at 1920 and 1280 px.

- **Page "Turbine":** a plate "Reheater" as the fourth of the lower row, after turbine trip, turbine speed and turbine valve. It has the lamp and the switch, and under them the low pressure turbine inlet temperature and the exhaust moisture side by side, the moisture with a scale that is yellow from 13 %. The plates are tight at 1280 px: in the prototype the overspeed test button and the turbine steam flow wrapped to a second line.
- **Page "Steam generation":** the bypass plate keeps Automatic and Manual. The bypass opening and the opening by hand stand side by side, and below them two columns: PRESSURE above the pressure setpoint and its knob, TEMPERATURE above the reference temperature and the difference with its scale. All readings stay in view and in place, whatever is selected.
- **Secondary overview:** the low pressure heater between the condensate pumps and the deaerator valve, the high pressure heater between the feed pumps and the feedwater valve as now, and the separator and reheater under the turbines, each with its outlet temperature. The steam to the reheater is drawn, with a valve that is green when it is on. The extraction steam and the separator drain are short arrows that name the other end, not lines across the diagram. The deaerator, the feed pumps and the high pressure heater move a little to the left for it. Since [#208](https://github.com/NarubyRiverlione/pwr-simulator/issues/208) the overview shows of all this only the two heaters and the reheater, without temperatures ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).
- **Two scales were too short.** "Heat to steam generators" ended at 60 % and runs to 150 % (A) since #202, so that at full power the needle and both zones are on it. "Difference" ended at 6 K, while the bypass trips open at up to 9.1 K on load and 15.4 K with the turbine tripped; it runs to 18 K since #199.

## On the built engine

The load drop and lost feed figures of the research come from a throwaway engine with a simplified turbine. Run again on the built one ([#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203)), from the preset 100 % power:

| Case | Built | Research |
|---|---|---|
| Load 100 to 50 %, no operator | no scram, no steam relief valve, bypass full, reactor near 96 %; the pressurizer relief valve opens for a moment | the same, reactor near 90 % |
| Load 100 to 40 %, no operator | no steam relief valve, reactor near 88 % | relief stays open, reactor near 83 % |
| Load 100 to 40 %, rods in after 1 or 5 minutes | no scram, no steam relief valve, bypass shut 2.6 minutes after the rods start | no scram, relief open 1 and 5 minutes |
| Both feed pumps lost | scram after 18 s, level off the scale 19 minutes, above 11.5 % after 27, least water 138 t | scram after 18 s; 28 and 35 minutes and 107 t with the later scram, which gives 26 t less |
| One feed pump lost | scram on low level after 95 s | after 97 s |
| Reheater off | moisture 15.2 %, 1105 MWe for 1216 at the same turbine load, reactor 91 % | moisture 15 %, 7 MWe less for the same heat |

- **After a load drop the reactor stays higher** than in the research and the relief valve stays shut at 40 %: the built reheater takes main steam beside the turbine, which the trial engine did not have, so more heat leaves at the same load and the steam pressure peaks at 77.7 bar, below the 78.6 bar of the relief valve.
- **The level comes back sooner** after lost feed, as the scram on feedwater below steam flow leaves about 30 t more water than the research had.
- **The reheater** is worth about 110 MWe at the same turbine load because the reactor then gives less; for the same heat it is worth a few MWe, as in the research.

Decided by the owner on 31 December 2026, after the build (#203):

- **Chapter 7 dilutes before the load goes up**, with 1500 L of water, and not only when bank D nears the top. Without it bank D can reach 100 % before the load does (Q203.1).
- **The diagram of the complete plant leaves out the drains** of the heaters and the separator, as it is full. The extraction steam is on it (Q203.2).

## Considered options

- **Six or seven heaters, with drain pumps:** rejected, more parts and no work for the operator. The drain pumps can come later as an extension.
- **Main steam for the deaerator at low load:** rejected, it moves that step to later in the heat-up.
- **No reheater:** rejected, it is the one step M3.4 gives the operator on the turbine side.
- **A start-up feed pump of 111 kg/s,** as the real auxiliary pumps: not chosen, 60 kg/s takes most of the waiting away.
- **Taking the stop at 60 % away first:** rejected, the output would read far too high and the work above 60 % would be done twice.
- **On the page "Turbine", a third row in the order of the steam, or a drawing of the steam path:** not chosen.
- **On the bypass plate, readings that change with the selector, or one selector PRESSURE / TEMPERATURE / MANUAL:** not chosen, as the difference is then out of view before the change to TEMPERATURE.
- **Extraction lines drawn in full on the overview:** not chosen, they cross the bypass and the steam to the reheater.
