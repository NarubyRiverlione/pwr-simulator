# The operating procedure is on the board

The reference cards gave only parts of how to run the plant: the heat-up in seven steps and tables of limits. Nothing led the operator from hot standby to power. The board now has the **procedure** ([#139](https://github.com/NarubyRiverlione/pwr-simulator/issues/139)): a chapter for each preset, from cold shutdown to about 30 % on the bypass. Since M3.3 they go from cold shutdown to the grid, and since M3.4 to 100 % turbine load.

## Decisions

- **The name is "Procedure".** Not "manual", which is a mode of the valves.
- **It floats over the page**, opened by the button in the header, and stays open over page changes. The operator drags it by its title onto controls that the step does not need. It was first a column beside the page, which got narrower; the owner changed that on 29 December 2026, as rows of controls wrapped and the page was squeezed.
- **One place for the text:** `docs/plant/procedure.md`. The board reads that file and shows it as written, so it calculates no physics ([ADR 0001](0001-browser-only-behind-commands-and-snapshots.md)).
- **Each chapter** has a start, numbered steps, what to watch and an end. It starts from a preset that can be loaded.
- **Steps are ticked by the operator.** The board does not tick them: it would have to judge the plant. The ticks are forgotten at a preset load, which also shows the chapter of that preset.
- **The reference card "Heat-up" is gone**, as chapter 1 covers it. The other reference cards stay.
- **Turbine run-up** is chapter 5, from the preset 10 % power to 3000 rpm ([ADR 0021](0021-turbine-run-up.md), [#181](https://github.com/NarubyRiverlione/pwr-simulator/issues/181)). A load of that preset shows it.
- **Synchronising and load** is chapter 6, from the end of chapter 5 to 60 % turbine load and back to an open breaker ([ADR 0022](0022-generator-and-load.md), [#187](https://github.com/NarubyRiverlione/pwr-simulator/issues/187)). The chapter "To about 30 % on the bypass" went, as a plant with a turbine is not run that way.
- **To 100 %** is chapter 7, from 60 % turbine load, the end of the load part of chapter 6, to 100 % ([ADR 0023](0023-extraction-steam-and-full-power.md), [#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203)). No preset starts it: a plant that goes on leaves chapter 6 after its load part. A load of the preset 100 % power shows this chapter at its end.
- **Cool down** is chapter 8, from hot standby to cold shutdown, added with the turbine support systems ([#165](https://github.com/NarubyRiverlione/pwr-simulator/issues/165)). It starts from the preset hot standby, as chapter 2 does; a preset load shows chapter 2. Its setpoint is lowered by hand, about 20 times, a tenth every 10 minutes (owner, 1 January 2027). It leaves the cooling water pumps, a condensate pump, the deaerator heating and the start-up feed pump running, as its End list says, while the preset "Cold shutdown" has them off.
- **After a scram** comes later. The way down from 100 % was dropped by the owner on 2 January 2027 ([ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md)).

## Proof

- A golden test follows each chapter from its preset with only the actions it names, taking a step as done when its reading shows, up to its end state without a scram.
- A unit test compares the figures of the text with the engine.
