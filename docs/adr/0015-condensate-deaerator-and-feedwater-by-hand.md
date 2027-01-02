# Condensate, a deaerator and feedwater by hand

**Status: accepted. Built: the two overviews, the steam generator level with swell and shrink and its two warnings, the condensate pumps with the page "Condenser" in three columns, the deaerator with its valve, level, warnings and heating, the high pressure heater, the page "Feedwater" with the feed pumps, the start-up feed pump and the feedwater valve, which replaces the automatic feedwater, and the two golden scenarios of the milestone. Since then the page "Feedwater" has gone ([#133](https://github.com/NarubyRiverlione/pwr-simulator/issues/133), see "The page Feedwater goes").** Milestone M2.3. Replaces the automatic feedwater of [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md) and [ADR 0014](0014-condenser-vacuum-and-hotwell.md), and moves a part of M2.4 forward ([ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md)). Values and sources are in [the research](../research/condensate-and-feedwater.md); (A) marks an assumed value.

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
- **Cold shutdown is to start at 5 %** (A) instead of 33 %, decided on 1 January 2027 and not built yet ([#218](https://github.com/NarubyRiverlione/pwr-simulator/issues/218)): the operator fills the steam generators with the start-up feed pump, about 56 t in 16 minutes, before the reactor coolant pumps start. Not empty, as that would end the session and the heat transfer does not know uncovered tubes. No source was found for the level in a cold plant.
- **No feedwater enters at 100 %**, from either path (A). The trip on high level comes well before that ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)).

## Pumps

- **Three condensate pumps**, each 50 % of full-load flow (A).
- **Two electric feed pumps**, each 67 % of full-load flow, the size at Sequoyah. There they are driven by steam turbines.
- **One start-up feed pump**, electric, 60 kg/s (A), on or off, with a knob for its flow from 0 to 60 kg/s in steps of 0.1. It was 30 kg/s until M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md), #201). Hot standby boils off about 5 kg/s and 1 % power about 18 kg/s.
- All run at a fixed speed, start and stop at once and can always be switched on. Without water in front of it a pump passes nothing, and takes no damage. **Changed in M2.4** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)): a feed pump or the start-up feed pump cannot be switched on while its trip stands.
- **Reject needs a running condensate pump.** It shares the capacity of the pumps with the deaerator, which goes first.

## Feedwater valve

- By hand only, with a knob in steps of 0.1 %. **Changed in M2.4** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)): automatic or manual. Fully open it passes 120 % of full-load flow (A), and never more than the running feed pumps give.
- The flow does not depend on the steam pressure (A).
- Below about 2 % power the start-up feed pump does the work. Handing over to the feed pumps is a step of the start-up.

## Deaerator

- A tank of **500 m³** (A), normal level 50 %: about 4 minutes of full load.
- **Its valve has a switch: AUTO, OPEN, SHUT**, like makeup and reject. Only the level of the steam generators is held by hand.
- Fully open the valve passes 120 % of full-load flow (A), never more than the condensate pumps give. In AUTO it passes what the feedwater draws, and opens by that whole flow more for each 10 % the level is under 50 %, less for each 10 % over (A). A rule on the level alone, as for makeup and reject, could not be in balance at 50 % at every load.
- A full deaerator takes no more condensate; an empty one gives the feed pumps nothing.
- **Deaerator heating is switched on or off.** At low load it holds 105 °C from outside with at most 100 MW (A), which warms a half-full tank from 12 °C in about 16 minutes. Since M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md)), with the turbine loaded it also takes the exhaust of the high pressure turbine and the drains, and from about 17 % turbine load the extraction pressure gives more than 105 °C: 122 °C at 30 %, 165 °C (7 bar) at full load. The changeover needs no action; a band of 5 K (A) keeps it from flickering.
- The load is that of the steam generator level, with its lag. Above about 17 % load the heating gives what the condensate coming in takes, and at most 100 MW on top for the tank (A). It never cools.
- **The pressure is a result**: that at which the water boils, and atmospheric while it is below 100 °C (A).
- The heat comes from outside, as no steam is drawn from the steam generators for it.

## High pressure heater

- Automatic, without controls. It brings the water to the curve of ADR 0013 with a lag of 1 minute (A), also from a cold deaerator.
- It never cools: water from a deaerator warmer than the heater's steam stays as warm. Since M3.4 the heater is on extraction steam ([ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md)), so with a warm deaerator the main feedwater is **never below 105 °C**.
- **Outside heating** on the board is the heat from outside into the deaerator. The heat of the extraction steam comes out of the turbine and is no term of its own in the energy balance.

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

All start with the level on its program and the flows in balance. **Changed in M2.4** ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)): the start-up feed pump is on STANDBY at 10 % and 100 %, and level control is in automatic.

## Board

Chosen by the owner from a throwaway prototype at 1920 and 1280 px (local branch `prototype/feedwater-board`, layout D). This is the board as built in M2.3; the pages have changed since, see "The page Feedwater goes" below.

- **A new page "Feedwater"**, between "Secondary loop" and "Condenser", in three columns:
  - **Feed pumps:** the deaerator level, the two pumps and their flow.
  - **Start-up feed pump:** the storage tank, the pump, the flow set and its knob.
  - **Steam generators:** the level with a mark for the programmed level on its scale, the programmed level, the feedwater temperature, and the feedwater flow beside the steam flow. Below it the feedwater valve: its opening and its knob.
- **The page "Condenser" gets three columns, one per vessel**, instead of the wall and desk of ADR 0014:
  - **Condenser:** its pressure and temperature, the vacuum pumps with the lamp of the condenser shut-off, and the cooling water pumps.
  - **Hotwell:** its level and the storage tank, makeup and reject, and the condensate pumps.
  - **Deaerator:** its level, temperature and pressure, its valve and its heating. Below it the feedwater heating.
- **The page "Secondary loop" stays as it is**, with the steam generator level added to the plate "Feedwater". The placeholder for the feedwater pumps goes. The lamp of the steam safety valves says how many are open, as the overviews do not.
- The deaerator level and the storage tank are on two pages, as they are what the pumps draw from.

### The page "Feedwater" goes

Decided by the owner on 28 December 2026 in [#125](https://github.com/NarubyRiverlione/pwr-simulator/issues/125), from a throwaway prototype with the controls of M2.4 (local branch `prototype/feedwater-page`, layout B). **Built** in [#133](https://github.com/NarubyRiverlione/pwr-simulator/issues/133). The page was half empty and repeated readings of the two beside it.

| Old page | New page | What it has |
| --- | --- | --- |
| Secondary loop | **Steam generation** | Four columns: steam and the steam generators; the feedwater valve and the start-up feed pump; the bypass; the steam relief valve and the placeholders of the turbine |
| Condenser | **Secondary loop** | Its three columns, now in rows that line up, with the feed pumps in that of the deaerator |
| Feedwater | gone | |

- **The operator holds the level from one page:** the level, the flows and both knobs are on "Steam generation". Only starting a feed pump is on the other page.
- **"Secondary loop" has three rows**, whose plates have the same height:
  - condenser, hotwell and deaerator;
  - vacuum pumps, hotwell valves and feedwater;
  - cooling water pumps, condensate pumps and feed pumps.
- Only the deaerator is taller than its row; with the feedwater plate it fills the first two.
- The feedwater plate shows the opening of the feedwater valve beside the feedwater heating, as a reading. Its knob is on "Steam generation".
- The storage tank and the deaerator level are on "Secondary loop" only.
- The bypass column of "Steam generation" is a little wider than the other three, so that its readings stand side by side and the page does not scroll at 720 px.
- The digits run from 1 to 6. The start-up feed pump and the feedwater valve on the secondary overview open "Steam generation", the feed pumps "Secondary loop".
- **"Secondary loop" changes its meaning.** In this ADR above, and in older ones, it is the page with the steam and the bypass.

### Two overviews

The single overview becomes two diagrams: it had no room for the whole path of the water, and the turbine of epic 3 has to fit as well.

- **The primary overview is the start page**, the secondary overview the second page. The header has a button for each, "Primary" and "Secondary", and the one shown is lit. Its page title is in the header, as on the other pages. Esc goes to the primary overview. Each page has a digit as shortcut, in the order of the arrow keys, from 1 (primary overview) to 6 (secondary loop); the page shows it in its top right corner.
- **A steam generator opens the page "Primary loop"** from the primary overview, and "Steam generation" from the secondary one, where its level, steam and feedwater are. Every other part with a panel opens that panel.

Beside the two stands the **plant diagram** ([#123](https://github.com/NarubyRiverlione/pwr-simulator/issues/123)): the complete plant **without readings**, on the landing page and at the top of chapter 3 of the plant guide, to show a new player how the parts fit together. It is no third overview: it has no values, lamps or colours of state and is not a page of the board, so nothing is shown twice. One primary loop stands for the four, pumps are drawn once with their number, and the pipes have the colour of what flows in them.

Since [#168](https://github.com/NarubyRiverlione/pwr-simulator/issues/168) it is an overview at a high level: **one turbine** for the high and low pressure turbine, and as **only valves makeup and reject**, which both open the text of the hotwell. The other valves are left out; the bypass stays as a pipe named "Bypass", which opens the text of the bypass valve. Steam is near-white with a dark edge and dark arrows. What is left out keeps its text in the guide. The separator and reheater, left out at first, came in with M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md)). Two simplifications are kept as on the overviews (owner, 1 January 2027): both lines of residual heat removal go to the reactor, and reject is drawn straight from the hotwell, though it needs a condensate pump.

Since [#152](https://github.com/NarubyRiverlione/pwr-simulator/issues/152) it also shows the **support systems of the turbine** ([ADR 0020](0020-turbine-support-systems.md)), small and close to it: the gland steam as a thin pipe from the main steam to both ends of the turbine, the turning gear as a wheel on the shaft, and the lube oil pump and the jacking oil pump with one line to the bearings. Oil has a colour of its own. The gland steam has no valve, the shaft oil pump is left out, and that the jacking oil needs the lube oil is only in the text. The secondary overview still leaves these systems out ([ADR 0021](0021-turbine-run-up.md)).

**Primary overview**

- The reactor is in the centre, with the pressurizer above it and residual heat removal below it. The four steam generators are in the corners, 1 and 2 on the left, 3 and 4 on the right.
- **Each loop is drawn on its own**, with straight pipes: hot leg on the outside, cold leg on the inside, both on the side of the steam generator, and the reactor coolant pump in the cold leg.
- **Each vessel has two readings inside:** the reactor its power and fuel temperature, the pressurizer its pressure and level, the steam generators their level and steam pressure.
- Outside them are the hot legs, the cold legs, delta T and the coolant flow, once for all four loops, and the margin to boiling. **The margin stays because it is a limit** that cannot be read from the other values. The coolant average goes: it follows from the hot and cold legs, and the pages "Primary loop" and "Reactor" have it.
- **Simplified on purpose:**
  - The engine calculates the four loops as one. The four steam generators show the same values and light their lamps together; only the pumps differ.
  - The pressurizer is drawn on the reactor, where the real one is on the hot leg of one loop.
  - Both lines of residual heat removal are drawn on the reactor, where the real ones run from the hot legs and to the cold legs.

**Decided on 2 January 2027, not built yet** ([#216](https://github.com/NarubyRiverlione/pwr-simulator/issues/216)): the secondary overview shows where to act, the primary one where the primary is heading.

- **Primary pressure and steam pressure get a trend** over the last 10 plant minutes, at every playback speed. It is information only, without a warning of its own. More trends would make the page too busy.
- **Each trend is one large screen with a scale in bar and the change as a number**, chosen by the owner from a prototype. Primary pressure is at the left of the pressurizer. A plain line beside the LCD, and a small line without a number under it, were tried and not chosen.
- **The steam generator level and steam pressure show once**, at the left between steam generators 1 and 2, as the four always read the same. That makes room for the trend. The four vessels stay, without readings. The reactor and the pressurizer keep theirs inside, so this is not the layout with all readings outside the vessels that was rejected.

**Secondary overview**

Redrawn in [#208](https://github.com/NarubyRiverlione/pwr-simulator/issues/208), chosen by the owner on 31 December 2026 from a prototype. **The overview shows where to act or look, the panel of the component has the details.** With a readout in every part it was too busy, and the readouts left no room for shapes other than boxes.

- **A readout stays only when the plant is steered on it:** steam pressure, reactor power, steam flow, feedwater flow, bypass valve, turbine valve, turbine speed, turbine load, electrical output, and "Off reference": how far the coolant average is off the reference temperature. That last one is yellow while the warning "Coolant off programme" stands, so not with the breaker open or the bypass open, when it says nothing (owner, 31 December 2026).
- **The levels are strips with a pointer** in the steam generators, deaerator, hotwell and storage tank, and the condenser pressure is a lying bar: yellow from the warning, red from the trip or scram, by the zones of the panels. The water in the vessels stands at the real level.
- **Each component has a shape of its own**, and the pipes have the colours of the plant diagram. The steam relief and safety valves vent straight up, with a plume while they are open. The generator breaker is a switch symbol in the line to the grid.
- **Left out:** the separator, the steam to the reheater with its valve, the extraction steam and the drains, and the temperatures of the heaters, deaerator, separator and reheater. The heaters work by themselves, so there is nothing to act on. The separator outlet temperature is on no other page either, for the same reason (owner, 31 December 2026).
- The four steam generators are one vessel. The reactor power is beside it, so that the main value of the other half is in sight.
- **The steam line runs from there to the turbine.** The steam relief and safety valves branch off upwards, and the bypass goes round the turbine into the condenser.
- **What epic 3 brings is greyed out with "Not installed yet":** the isolation valve, the turbine valve, the high and low pressure turbine with the separator and reheater between them, the generator and the grid. The diagram keeps its shape and shows why all steam takes the bypass. The isolation valves, the turbine valve and both turbines have since come in ([ADR 0021](0021-turbine-run-up.md)), here and in the diagram of the complete plant. The generator and the grid came in with M3.3 ([ADR 0022](0022-generator-and-load.md)), the reheater with M3.4 ([ADR 0023](0023-extraction-steam-and-full-power.md)).
- **The whole path of the water is on it:** condenser, hotwell, condensate pumps, deaerator valve, deaerator, feed pumps, high pressure heater and feedwater valve, and the start-up feed pump on its own line from the storage tank. Also the storage tank with makeup and reject, the cooling water pumps and the vacuum pumps.
- The deaerator gets a lamp for its warnings; those of the steam generator level use the lamp of the steam generators. The lamps of the bypass valve, condenser, hotwell and deaerator are on this overview only; from the start page their alarms show in the header.

**On both**

- **A component with a shape of its own has the digit of its page on its upper left corner**, as a small key cap, so that the shortcut can be read where it is needed ([#209](https://github.com/NarubyRiverlione/pwr-simulator/issues/209)). Single pumps and valves are too small for it, and the plant diagram has none, as a click there opens a text.
- **Valves show their state by colour**, green when open and grey when shut, as the pumps do. The steam relief and safety valves and the feedwater valve have no LCD; the bypass valve and the turbine valve have their opening.
- **All LCDs have one width**, but for that of residual heat removal, which needs more.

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
- **Primary overview** and **secondary overview**: the two pages with a diagram of a part of the plant, from which each panel opens. They replace "Overview" in the glossary.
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
- **Other layouts of the board**, tried in the prototype. Everything on "Secondary loop" and "Condenser", as ADR 0012 had it: rejected, as the feedwater controls crowd the first page. "Secondary loop" as a wall and desk around the level: rejected, as it has to scroll at 1280 × 720 and leaves no place for the turbine.
- **Other ways to do without the page "Feedwater"**, tried in the prototype of #125. All feedwater on the page with the steam: rejected, as it leaves no room for the turbine and the card "Bypass limit" runs off a 720 px high screen. A page "Steam generators" instead, with the steam relief valve: not chosen, as it saves no page and takes the relief valve away from the bypass.
- **One overview for the whole plant**, first accepted here: replaced. It had to leave out the condensate pumps, the heater, the storage tank and the pumps of the condenser.
- **The single overview as start page, with the two diagrams as detail:** rejected. It would draw everything twice.
- **All readouts of the secondary overview in one strip under the drawing:** tried in the prototype of #208 and rejected.
- **The primary overview with diagonal loops, or with all readings outside the vessels:** tried in the prototype and rejected.
- **1 % power on the feed pumps:** rejected. The feedwater valve would stand at about 1 %, too coarse to hold a level.

## Consequences

- M2.4 brings level control, the trips, the low level scram, and the start of the start-up feed pump by itself ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)).
- The start-up feed pump moves water from the tank to the hotwell. On a long run the hotwell has to reject it, which takes a condensate pump.
- At low load the bypass limit changes with the warmer feedwater: below about 86 kg/s through the open valve.
