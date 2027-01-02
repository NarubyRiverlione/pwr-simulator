# Xenon, and a random power history at the start

**Status: accepted, built in M2.6.** Decided with the owner on 29 December 2026 in [#141](https://github.com/NarubyRiverlione/pwr-simulator/issues/141). Fills in M2.6 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md). Data and sources are in [the research](../research/xenon.md), what it means for the operator in [docs/plant/xenon.md](../plant/xenon.md); (A) marks an assumed value.

Without xenon every start-up is the same. With iodine and xenon in the core, and a history that the operator did not choose, the critical position is no longer known beforehand.

## Model

- Iodine and xenon are two values in the state, in pcm of the xenon they are or will become, with the equations of section 3 of the research. They follow the fission power, without decay heat.
- R = 3.5 (A), 2850 pcm at steady full power, half-lives 6.57 h for iodine and 9.10 h for xenon.
- No samarium, and no xenon swinging between parts of the core.

## Power history

- The **power history** is the power before the scram and the hours since. Iodine, xenon and decay heat all follow from it.
- The draw is made outside the engine, which gets the history with the preset that it loads. The engine stays without randomness ([ADR 0001](0001-browser-only-behind-commands-and-snapshots.md)).
- Cold shutdown, hot standby and critical get a draw on the board, unless the landing page asks otherwise. In the engine they are clean unless a history is passed in, so tests and scenarios draw nothing.
- **Range:** 30 to 100 % power (A). 2 to 72 hours for hot standby and critical, 12 to 72 hours for cold shutdown (A).
- **The power presets** have the steady xenon of their power, in scenarios too, and are balanced with boron: about 80 ppm less at 10 %.
- **Critical** keeps its rods where they are and solves the boron, as if the operator had already diluted. After a high peak that is about 410 ppm.
- "Restart" after a session ends keeps the history, and keeps having none. Picking a preset on the landing page or after a session draws a new one.
- **Hidden URL parameter:** `?xenon=off` starts every preset without xenon, the power presets too, and `?xenon=80,6` fixes the history at 80 % and 6 hours. Off is about the start only: xenon then builds up as normal. It takes 0 to 100 % and any hours, also outside the drawn range, as it is for testing: `?xenon=100,0` on cold shutdown gives more decay heat than residual heat removal can take.

## Landing page

Added with [#149](https://github.com/NarubyRiverlione/pwr-simulator/issues/149), which lifts "no choice of history on the board" of #144. The app opens on it, and no plant time passes before "Start".

- The preset, and for cold shutdown, hot standby and critical the history: **"Surprise me"** (default, the draw), **"Choose"** (power and hours, within the ranges of the draw) or **"No xenon"**, a start without a past. A power preset keeps the steady xenon of its power.
- `?xenon=` stays. "Surprise me" follows it; it does not fill in the "Choose" fields, as it takes values outside their ranges.
- Without a session, the address of a page shows the landing page, and "Start" opens that page. The board's keys do nothing there.
- "Back to main" in the header ([#167](https://github.com/NarubyRiverlione/pwr-simulator/issues/167)) opens the landing page and pauses the plant. "Back to session" returns to the session as it was; only "Start" replaces it.
- "Plant guide" opens the text for new players ([#151](https://github.com/NarubyRiverlione/pwr-simulator/issues/151)) as a full page. As with the procedure ([ADR 0019](0019-operating-procedure-on-the-board.md)), the text is written in one place, `docs/plant/guide.md`, and shown as it stands. The header gets no button.

The layout of both pages ([#168](https://github.com/NarubyRiverlione/pwr-simulator/issues/168), chosen on a prototype):

- **All plates are as wide as the window**, and the landing page fits 1920 × 1080 and 1280 × 720 without scrolling. From top to bottom: a header with the title, the version and one sentence of welcome; the plant diagram ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md), [#123](https://github.com/NarubyRiverlione/pwr-simulator/issues/123)) with "Plant guide" in its empty top left corner; one plate with the exercises and the text of the chosen one, the preset and the history below them, and "Start" in a column of its own on the right, with "Back to session" above it.
- **"First start-up" is preselected**, so that "Start" alone is a goal to try. A choice that is no exercise is told to be a start of the player's own.
- **Nothing moves or changes size with a choice.** What does not apply keeps its room, hidden and out of reach.
- **"Start" sits under a clear cover** in a hazard frame, which lifts for the pointer and the focus and never takes a click itself. Three controls of the plant have the same cover ([ADR 0021](0021-turbine-run-up.md)).
- **The guide fills the window** beside its list of chapters, in two columns, or three from 1600 px. The list is a table of contents that stays in view; chapter 3 folds its components in and out. "To the diagram" stands beside "Back".
- **Where the pages differ from the prototype they stay as built** (owner, 1 January 2027): the header on one line at the left, the chapter titles of the guide centred, a blue bar beside the chapter in view, and the frames of the preset and the history stretched at 1920 px. Only the text for a start of your own gets the sentence "Choose an exercise to get one." ([#211](https://github.com/NarubyRiverlione/pwr-simulator/issues/211)).
- **The privacy notice** opens from the header. It names who is responsible for the site (#211). To opt out it points to "Do Not Track" and to a content blocker, without a switch of its own: that would have to store something on the device, which the notice says is not done (owner, 1 January 2027).

## Board

- Two readouts on the reactor panel, "Power before scram" and "Hours since scram", fixed at their values from the start, and one line in the event log when the preset loads. Without a history they read "—".
- **The board never shows the xenon**, as a control room has no meter for it. The engine gives iodine and xenon in its snapshot, for tests.

## Cold shutdown margin

A reactor that was diluted against xenon can become critical cold, with all rods in, once the xenon has decayed.

- **Warning "Cold shutdown margin low"** when the core, cold, with all rods in and without xenon, would be less than 1000 pcm (A) subcritical at the present boron: below about 680 ppm. It clears at 1100 pcm (A). It is always watched, rods in or out.
- 1000 pcm is the cold shutdown requirement of a Westinghouse plant as far as known; no source was checked.
- The procedure (#139) gets a line about it, and in "Approach to critical" a table of what xenon is worth in ppm for a given history.

## Considered options

- **Drawing an amount of xenon instead of a history:** rejected. It says nothing about iodine, and so not whether xenon is still rising.
- **No history for cold shutdown:** rejected. The app opens there, so a normal session would have no challenge.
- **Critical made with rods instead of boron:** rejected. The rods hold about 1800 pcm, xenon up to about 5000.
- **A warning only in the procedure:** rejected. The board gives no other way to see the trap.
- **Samarium:** rejected. In a session of hours to days it hardly moves.

## Consequences

- Scenarios that stay at power for hours, or change power, drift from their recordings. Each is recorded anew only with the owner's approval.
- The procedure is built first for a clean start; xenon is added to it in M2.6.
- The done-when of ADR 0012 stands: published steady values and peaks within 10 %.
