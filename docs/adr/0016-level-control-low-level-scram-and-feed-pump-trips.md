# Level control, a low level scram and feed pump trips

**Status: accepted, built in M2.4 and validated by the owner on 28 December 2026: the low level scram ([#127](https://github.com/NarubyRiverlione/pwr-simulator/issues/127)), level control through the feedwater valve ([#128](https://github.com/NarubyRiverlione/pwr-simulator/issues/128)), the start-up feed pump on level control ([#129](https://github.com/NarubyRiverlione/pwr-simulator/issues/129)), the trips of the feed pumps ([#130](https://github.com/NarubyRiverlione/pwr-simulator/issues/130)), the start of the start-up feed pump from standby ([#131](https://github.com/NarubyRiverlione/pwr-simulator/issues/131)) and the golden scenarios ([#132](https://github.com/NarubyRiverlione/pwr-simulator/issues/132)).** Adds automatic control to the feedwater of [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md), and a scram to [ADR 0007](0007-protections-alarms-and-session-limits.md), which left the level scrams out. Answers what was left of open questions 4 and 6 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md). Values and sources are in [the research](../research/control-and-protection.md); (A) marks an assumed value.

In M2.3 the operator holds the level of the steam generators by hand. In M2.4 it can hold itself, the plant protects itself when the level goes wrong, and a small pump takes over when the feed pumps are lost.

## Level control

- **One controller for both paths.** It asks for one flow of feedwater:
  - steam flow + 3.3 % of full-load flow for each % the level is under its program, with an integral time of 200 s;
  - the level and the programmed level each reach it with a lag of 5 s.
- The gain and times are those of Yonggwang 2, a Westinghouse plant. The steam flow leads and the level corrects slowly, so that swell and shrink do not move the valve the wrong way.
- **The feedwater valve gives that flow while a feed pump runs.** It takes 5 s for its full travel (A), and is shut in automatic while no feed pump runs.
- **The start-up feed pump gives what is left**, 0 to 60 kg/s (A), 30 until M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md)). With a feed pump running that is nothing.
- **Each path is automatic or manual.** One in automatic gives what the controller asks less what the other gives by hand.
- A switch to automatic starts from the present flow, and the integral stops while no more or no less can be given.

## Controls

- **Feedwater valve:** Automatic or Manual, as the bypass valve. The knob is always there and works in manual; in automatic the engine refuses it ([#138](https://github.com/NarubyRiverlione/pwr-simulator/issues/138)).
- **Start-up feed pump, the pump:** OFF, STANDBY or ON, as the vacuum pumps. On standby it starts by itself and then runs until the operator switches it.
- **Start-up feed pump, the flow:** Automatic or Manual. The knob works in manual.
- **With the pump OFF the two buttons and the knob of its flow do nothing.** The engine refuses the mode and the flow and says that the pump is off, and neither button is lit. It keeps the mode, which lights again on STANDBY or ON. So the operator first chooses STANDBY or ON, then the mode.
- **Starting a feed pump stays a step of the operator.** With both paths in automatic the flow then changes over by itself.

## Low level scram

- **Scram "steam generator level low" below 11.5 %**, always watched, without a startup block. The scram reset is refused while the level is still below it.
- The value is from the same manual as the programmed level. The warning at 25 % comes about 38 s earlier when all feedwater is lost at 30 % power.
- The level shrinks further after the scram and may read 0 % for a quarter of an hour. That is the model of ADR 0015: below 0 % there is still water.
- "Steam generators dry" stays as the session limit. It is reached only when the start-up feed pump gives nothing either.

## Trips of the feed pumps

| Trip | At | What it does | Start again |
| --- | --- | --- | --- |
| Steam generator level high | above 69 % | stops both feed pumps and the start-up feed pump, and shuts the feedwater valve | below 60 % (A) |
| Deaerator level low | below 10 % (A) | stops both feed pumps, and shuts the feedwater valve if it is in manual | from 12 % (A) |

- **A tripped pump goes to OFF** and stays there until the operator starts it. The start-up feed pump, if it was on, goes to STANDBY.
- **A start is refused while the cause stands**, with the reason on the status LCD; the trip on high level refuses the knob of the feedwater valve too. There is no separate reset. This changes "can always be switched on" of ADR 0015.
- The valve in manual loses its opening, as the bypass valve does at a shut-off, so that nothing springs back.
- **New warning "Feed pumps tripped"**, yellow, with its cause. It comes only if one of the three pumps was running, the start-up feed pump included. A trip that stops no running pump it acts on gives none. A second cause while it stands does not change the cause shown, as for a scram. It stands as long as the cause does, and after that until one of them runs again: else it would go out at 60 %, and at 10 % power the level would fall for about 7.5 minutes without feedwater and without a warning.
- 10 % of the deaerator is about 1.5 minutes at 30 % power.

## Start of the start-up feed pump

On STANDBY it starts:

- when the trip on deaerator level stops a running feed pump;
- when the steam generator level is below 11.5 %.

And then:

- **Its flow goes to automatic**, whatever it was. A knob left at 0 would make the start useless.
- It does not start while the trip on high level stands, and that trip does not start it.
- **On ON with its flow in manual**, the low level puts the flow in automatic too, once, as the level drops below 11.5 %. Else ON would protect less than STANDBY. The operator can take it back at once; OFF keeps the pump out. The same holds for a pump that standby started and the operator then took to manual.
- **There is no hysteresis at 11.5 %:** each new drop below it puts the flow back to automatic.
- **Feed pumps switched off by hand do not start it at once**, as they are off on purpose in hot standby. The low level does.

## Presets

| Preset | Feedwater valve | Start-up feed pump | Its flow |
| --- | --- | --- | --- |
| Cold shutdown | automatic | OFF | automatic |
| Hot standby, critical, 1 % | automatic | ON | automatic |
| 10 %, 100 % (hidden) | automatic | STANDBY | automatic |

The pumps themselves are as in ADR 0015.

## Board

The page "Feedwater" went before these controls were built ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md), [#133](https://github.com/NarubyRiverlione/pwr-simulator/issues/133)). The page names below are the new ones.

- **Page "Steam generation":** the choice between Automatic and Manual on the plates "Feedwater valve" and "Start-up feed pump", and STANDBY on the pump. In automatic a line above the knob says that level control holds the level, as the steam relief valve says where it opens; in manual the line stays empty, so that the knob does not move.
- **Page "Secondary loop":** a lamp on the plate "Feed pumps" says that they tripped.
- **Scales:** red below 11.5 % and above 69 % for the steam generator level, red below 10 % for the deaerator level.
- **Secondary overview:** the start-up feed pump shows standby as the vacuum pumps do, and the feed pumps get a lamp for the trip.
- **The reference card with the scrams** gets the new one.
- **The reference card "Heat-up" gets seven steps instead of eight:** step 6 becomes "Start-up feed pump ON", after which level control holds 33 %, and step 8, "Start-up flow = steam flow", goes. The card has since made way for the procedure ([ADR 0019](0019-operating-procedure-on-the-board.md)).

## Names

They go into the glossary with the tickets that build them.

- **Level control**: what holds the steam generator level at its program, through the feedwater valve and the start-up feed pump.
- **Pump trip**: a pump stopped by its protection. Not used for a scram.

## Proof

- Golden: hot standby, 1 % and 10 % power untouched for an hour. The level stays within 1 % of its program.
- Golden: from 1 to 30 % power with level control in automatic. The operator starts a feed pump and touches nothing else of the feedwater; no warning on the level.
- Golden: **the only feed pump lost at 30 % power.** The scram comes, the start-up feed pump takes over, and the level returns to its program. This is the "done when" of ADR 0012: with a second feed pump running, one lost pump does nothing, as one gives 67 % of full flow.
- Edge: the feedwater valve left open by hand, until the trip on high level.
- Edge: the condensate pumps stopped at 10 % power. The deaerator trips the feed pumps, the start-up feed pump starts but gives too little, and a scram follows. This replaces the empty deaerator in the scenario of M2.3.
- Edge: feed pumps stopped with the start-up feed pump OFF. The session still ends with the steam generators dry. This replaces "feed pumps stopped" of M2.3.

The golden scenarios of M2.3 by hand, `level-by-hand` and `feed-hand-over`, first switch to manual. In every other scenario level control takes over from the scripted operator, who only starts a feed pump where more than 30 kg/s is needed. Recorded runs that change are recorded anew only with the owner's approval.

## Considered options

- **The setpoints of Wolf Creek, 23.5 and 78 %:** rejected. They probably belong to another level program, and the scram would come 4 s after the warning.
- **The full controller of the plant**, with a second controller on steam flow less feedwater flow: rejected. In the model the valve gives what it is set to, so measuring the flow adds nothing, and the level settles later.
- **A controller for each path:** rejected. Two on one level can work against each other.
- **The start-up feed pump at a fixed 30 kg/s after its start:** rejected. After a scram from low power that is more than the plant boils off: the level climbs to 100 % and the cold water cools the coolant.
- **The feedwater valve alone at every load, without automatic flow for the start-up feed pump:** rejected. The pump could then not take over by itself.
- **Main feedwater shut after every scram, or at low level**, as in the real plants: left out. The controller closes the valve by itself after a scram, and a restarted feed pump is the quickest way back.
- **Feed pumps tripped when all condensate pumps are off**, as at Callaway: rejected. That plant has no deaerator to draw from.
- **A scram on steam flow above feedwater flow:** left to epic 3. It needs a difference of about 760 kg/s, the whole bypass.
- **The bypass held to a quarter when the level is low for 5 minutes:** left to epic 3. After a scram the bypass needs less than that.

## Consequences

- The loop runs unattended at every load the bypass allows, and the operator can take over each path by hand.
- **Asked for epic 3:** is 30 kg/s enough after a scram from full power with both feed pumps lost? **Answered in M3.4** ([research](../research/extraction-steam-and-full-power.md), section 8): enough, no steam generator runs dry. On the built engine, with the 60 kg/s of [#201](https://github.com/NarubyRiverlione/pwr-simulator/issues/201) and the scram on feedwater below steam flow, the level is off the scale for about 19 minutes, above 11.5 % again about 27 minutes after the loss, and the water never falls below 138 t; dry is 55 t ([#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203)). The auxiliary pumps of a real plant give about 111 kg/s.
- **The colder coolant with 60 kg/s is accepted** by the owner on 31 December 2026 (#201): after a scram from 30 % with lost feed pumps the coolant dips to about 275 °C, against 285 °C with 30 kg/s. The level is back above 11.5 % after about 13 minutes instead of 27, the coolant is back above 288 °C after about 55 minutes in both cases, and the operator can limit the dip with the flow by hand.
- ADR 0007 gets the scram, the pump trips and the new warning when they are built. The pressurizer level scram stays out, as that level is automatic.
- **The gains hold in the engine** ([#128](https://github.com/NarubyRiverlione/pwr-simulator/issues/128)); they were first tried in a calculation at constant steam pressure.
- **Still to try:** a cooldown soon after a long run at high power, with more decay heat. Cooling down on the steam relief valves from the hot standby preset at 28 K/h draws at most 17.6 kg/s of steam (`relief-cool-down`), so there the start-up feed pump is enough.
