# The operating procedure is on the board

The reference cards gave only parts of how to run the plant: the heat-up in seven steps and tables of limits. Nothing led the operator from hot standby to power. The board now has the **procedure** ([#139](https://github.com/NarubyRiverlione/pwr-simulator/issues/139)): a chapter for each preset, from cold shutdown to about 30 % on the bypass.

## Decisions

- **The name is "Procedure".** Not "manual", which is a mode of the valves.
- **It is a column beside the page**, opened by the button in the header, and stays open over page changes. The page gets narrower instead of being covered, so every control stays in reach; at 1280 px some plates wrap and a page scrolls further. A floating panel was rejected: at that width it covers the controls a step needs wherever it lies.
- **One place for the text:** `docs/plant/procedure.md`. The board reads that file and shows it as written, so it calculates no physics ([ADR 0001](0001-browser-only-behind-commands-and-snapshots.md)).
- **Each chapter** has a start, numbered steps, what to watch and an end. It starts from a preset that can be loaded.
- **Steps are ticked by the operator.** The board does not tick them: it would have to judge the plant. The ticks are forgotten at a preset load, which also shows the chapter of that preset.
- **The reference card "Heat-up" is gone**, as chapter 1 covers it. The other reference cards stay.
- **Power down and cool down, after a scram, and a chapter to 100 %** come later.

## Proof

- A golden test follows each chapter from its preset with only the actions it names, taking a step as done when its reading shows, up to its end state without a scram.
- A unit test compares the figures of the text with the engine.
