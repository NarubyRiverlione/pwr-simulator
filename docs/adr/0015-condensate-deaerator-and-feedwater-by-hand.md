# Condensate, a deaerator and feedwater by hand

**Status: accepted, not built yet; the layout of the board is still open.** Milestone M2.3. Replaces the automatic feedwater of [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md) and [ADR 0014](0014-condenser-vacuum-and-hotwell.md), and moves a part of M2.4 forward ([ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md)). Values and sources are in [the research](../research/condensate-and-feedwater.md); (A) marks an assumed value.

Until now matching feedwater came by itself out of the hotwell. In M2.3 it goes through pumps, a deaerator and a valve, and the operator holds the level of the steam generators by hand.

## The path of the water

- **Main path:** hotwell → condensate pumps → deaerator valve → deaerator → feed pumps → high pressure heater → feedwater valve → steam generators.
- **Start-up path:** condensate storage tank → start-up feed pump → steam generators. It passes neither the deaerator nor a heater, so its water is at 12 °C.
- Both may run at once; their flows add up.

## Steam generator level

- The four stay one, with **one level and one feedwater valve**.
- **Level = programmed level + (mass − mass at this load) / 0.5 t per %** (A), with the mass per steam generator. The programmed level rises from 33 % without load to 44 % at 20 % load and stays there. The mass at this load falls from 55 t without load to 45 t at full load (A), as before.
- The load is the steam flow against that of full load, with a lag of 10 s (A).
- This gives **swell and shrink**: from 0 to 10 % load the level rises about 7.5 % before any water is added, and a scram from 30 % drops it from 44 to about 27 %.
- The scale is the narrow range, and the reading stops at 0 and 100 %. Below 0 % there is still water: 38.5 t each without load, while the session ends at 13.75 t ("Steam generators dry").
- **No feedwater enters at 100 %**, from either path (A). The trip on high level comes with M2.4.

## Pumps

- **Three condensate pumps**, each 50 % of full-load flow (A).
- **Two electric feed pumps**, each 67 % of full-load flow, the size at Sequoyah. There they are driven by steam turbines.
- **One start-up feed pump**, electric, 30 kg/s (A), on or off, with a knob for its flow from 0 to 30 kg/s in steps of 0.1. Hot standby boils off about 5 kg/s and 1 % power about 18 kg/s.
- All run at a fixed speed, start and stop at once and can always be switched on. Without water in front of it a pump passes nothing, and takes no damage.
- **Reject needs a running condensate pump.** It shares the capacity of the pumps with the deaerator, which goes first.

## Feedwater valve

- By hand only, with a knob in steps of 0.1 %. Fully open it passes 120 % of full-load flow (A), and never more than the running feed pumps give.
- The flow does not depend on the steam pressure (A).
- Below about 2 % power the start-up feed pump does the work. Handing over to the feed pumps is a step of the start-up.

## Deaerator

- A tank of **500 m³** (A), normal level 50 %: about 4 minutes of full load.
- **Its valve has a switch: AUTO, OPEN, SHUT**, like makeup and reject. Only the level of the steam generators is held by hand.
- A full deaerator takes no more condensate; an empty one gives the feed pumps nothing.
- **Deaerator heating is switched on or off.** At low load it holds 105 °C with at most 100 MW (A), which warms a half-full tank from 12 °C in about 16 minutes. Above about 17 % load the temperature follows an extraction pressure in proportion to the load (A): 122 °C at 30 %, 165 °C (7 bar) at full load, with the heat that takes.
- **The pressure is a result**: that at which the water boils, and atmospheric while it is below 100 °C (A).
- The heat comes from outside, as no steam is drawn from the steam generators for it.

## High pressure heater

- Automatic, without controls. It brings the water to the curve of ADR 0013 with a lag of 1 minute (A), also from a cold deaerator.
- It never cools: water from a deaerator warmer than the curve stays as warm. With a warm deaerator the main feedwater is thus **never below 105 °C**, where the curve gives 67 °C at 1 % power.
- **Feedwater heating** on the board is the heat of the deaerator and this heater together, and both count in the energy balance.

## Warnings

All yellow, and all values (A). They were planned for M2.4, but a new warning is also what brings the playback speed back to 1×: at 10 % power without feedwater the level falls 1 % in about 13 s.

| Warning | Comes on | Clears |
| --- | --- | --- |
| Steam generator level low | below 25 % | at 27 % |
| Steam generator level high | above 60 % | at 58 % |
| Deaerator level low | below 30 % | at 32 % |
| Deaerator level high | above 70 % | at 68 % |

A **flooded hotwell** keeps its warning and has no further consequence: no source was found for one.

## Presets

| Preset | Condensate pumps | Feed pumps | Start-up feed pump | Deaerator |
| --- | --- | --- | --- | --- |
| Cold shutdown | off | off | off | 50 %, cold, heating off |
| Hot standby, critical, 1 % | 1 on | off | on, at the steam flow | 50 %, 105 °C, heating on |
| 10 % | 1 on | 1 on | off | 50 %, 105 °C, heating on |
| 100 % (hidden) | 2 on | 2 on | off | 50 %, 165 °C, heating on |

All start with the level on its program and the flows in balance.

## Board

Open: chosen from a throwaway prototype at 1920 and 1280 px. What has to find a place:

- **Secondary loop:** steam generator level, feed pumps, start-up feed pump and the knob of the feedwater valve.
- **Condenser:** condensate pumps; level, temperature and pressure of the deaerator, its valve and its heating.
- **Overview:** steam generator level and the deaerator.

## Names

They go into the glossary with the tickets that build them, as ADR 0012 says.

- **Condensate pump**: a pump that sends water from the hotwell to the deaerator.
- **Deaerator**: the heated tank between the condensate pumps and the feed pumps.
- **Deaerator valve**: the valve that lets condensate into the deaerator.
- **Feed pump**: a pump that sends water from the deaerator to the steam generators. _Avoid_: main feedwater pump
- **Start-up feed pump**: the small pump that feeds the steam generators from the condensate storage tank. _Avoid_: auxiliary feedwater pump, which names a safety system
- **Feedwater valve**: the valve that sets how much water of the feed pumps goes into the steam generators.
- **High pressure heater**: what warms the feedwater after the feed pumps.
- **Steam generator level**: how full the steam generators are, in percent of the narrow range.
- **Programmed level**: the level that belongs to the load.
- **Swell** and **shrink**: the rise of the level when more steam is taken, and its fall when less is, before the water in the steam generators has changed.

## Proof

- Golden: hold the level by hand at 10 % power for an hour.
- Golden: hand over from the start-up feed pump to the feed pumps while raising power.
- Edge: the feed pumps stopped at 10 % power. The level falls, the warning comes and the session ends with the steam generators dry.
- Edge: the condensate pumps stopped. The deaerator empties and then the feedwater stops.
- In every scenario the water and energy balances include the deaerator.

The scenarios that exist need a scripted operator for the level. Many recorded runs change; each is recorded anew only with the owner's approval.

## Considered options

- **Level as plain mass:** rejected. It would fall as power rises, against the real program, and leave out what makes the level hard to hold.
- **A small valve beside the feedwater valve for low load**, as in the real plant: left out. The fine steps and the start-up feed pump cover it.
- **Flow from the pressure difference between pump and steam generator:** rejected. No pump curves were found.
- **Turbine-driven feed pumps with speed control:** rejected. The valve does the work.
- **A deaerator that follows the feedwater curve down to cold:** rejected. It would have no pressure and no purpose at low load.
- **The deaerator level by hand until M2.4:** rejected. Two levels by hand is too much for one operator.
- **1 % power on the feed pumps:** rejected. The feedwater valve would stand at about 1 %, too coarse to hold a level.

## Consequences

- M2.4 needs control on three elements: level, steam flow and feedwater flow. It also brings the trips, the low level scram, and the start of the start-up feed pump by itself.
- The start-up feed pump moves water from the tank to the hotwell. On a long run the hotwell has to reject it, which takes a condensate pump.
- At low load the bypass limit changes with the warmer feedwater: below about 86 kg/s through the open valve.
