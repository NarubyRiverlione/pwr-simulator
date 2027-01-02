# Look: the computer console

A prototype of 2 January 2027. The owner calls it the alternative they were looking for, and keeps the board on `dev` as it is: this is an alternative beside it, not its successor. No ticket follows from it until the owner asks for one.

**The question:** what if the plant is operated from a computer screen, and not from a desk with switches, knobs and lamps?

![The plant at full power](images/console-normal-1920.png)

## The idea

The board on `dev` imitates a desk: the operator goes to the page with the switch and turns it. Here the operator points at a part of the plant, or types what it has to do. The example is a digital control room such as that of the AP1000, also a Westinghouse plant.

| Board on `dev` | Console |
|---|---|
| Eight pages | One screen; the diagram zooms |
| Every control always in view | The controls of the selected component |
| Turn a knob until the value is right | Type a target |
| A lamp or alarm says that a limit is reached | A warning says when it will be |
| A value on an LCD | A value with its trend and its limits |

## The screen

- **Top:** five main readings, each with an arrow for its trend, the plant time and playback speed, the horn, and SCRAM.
- **Left, what needs attention:** the limits the plant is heading for, the alarms and the last events.
- **Middle:** the plant diagram, and the command line under it.
- **Right:** the selected component.
- **Bottom:** the trends.

Nothing but lists scrolls, at 1920 x 1080 and at 1280 x 720.

## The plant diagram

The whole plant as one flow diagram, from the reactor to the grid. Dashes run through the pipes in three paces, by the flow. Water stands at its level in the vessels, and the rods stand in the core where they are.

A click selects a component. The wheel zooms, a drag moves, and five buttons go to the plant, primary, steam, feedwater and turbine. Closer in, more readings appear.

![Zoomed in on the feedwater](images/console-zoom-1280.png)

The four steam generators and their loops are drawn as one, as the engine calculates them.

## Controls

**Choice:** buttons side by side, the present one lit: "Stopped" and "Start". What stops the plant or a part of it asks for a second click, "Confirm stop", within 4 seconds. SCRAM works at the first click.

**Target:** the present value, a field for the new one, steps down and up, and "Set", which takes no number outside the range. Where automatic control has the valve, the field makes way for the reason and the button "Take manual".

**Command line:** `/` or Ctrl or Cmd with K goes to it. The first letters of each word are enough: `sta fe 1` is "start feed pump 1". Each proposal says what is now and what it becomes, or why it cannot be done. Enter sends it, Tab completes it, and Esc leaves. The answer, also a refusal by the engine, stands at the right.

![A load of 80 % typed, before Enter](images/console-command-1280.png)

The side panel and the command line are made from the same list, so that they can do the same things.

## Warning before a limit

The console takes the rate at which a reading changes and says when it reaches its scram or trip limit at that rate, if that is within 150 seconds.

![One feed pump stopped at full power](images/console-warning-1920.png)

With one feed pump stopped at full power it warns within about 12 seconds, with some 80 seconds left. In the engine that plant scrams 95 seconds after the stop.

- It is a straight line from readings already shown, not a calculation of the plant, so it stays within ADR 0001. It can be wrong while the plant swings.
- To keep a passing swing out, it takes the rate over 3 and over 8 seconds and uses the slower.
- Primary pressure gives no warning while pressure control is on, as that turns the swing by itself.

## Colours

| Colour | Use |
|---|---|
| Near-black blue-grey | Ground `#0b1016`, panels `#10161d` |
| Bright grey | What runs or is open |
| Dim grey | What is at rest |
| Cyan `#5cc8f5` | What is selected or can be worked |
| Blue | Water, and the first line of a trend; the second is green |
| Amber `#ffb224` | Warning |
| Red `#ff5247` | Alarm as serious as a scram, limit, SCRAM |

Amber and red are for trouble only. The aim is a screen that is grey and blue in normal operation, so that the first amber is seen at once. At full power it is not quite so: the warning "Cold shutdown margin low" stands from the start, and keeps the reactor amber.

![After a scram](images/console-scram-1920.png)

## What works and what does not

| Part | In the prototype |
|---|---|
| Feed pumps, feedwater valve, start-up pump | Controls |
| Isolation valves, relief valve, bypass valve | Controls |
| Turbine: load, rate, hold, trip | Controls |
| Scram, acknowledge, playback speed | Controls |
| Reactor, pressurizer, coolant pumps | Readings only |
| Generator, condenser, deaerator | Readings only |
| Rods, boron, synchronising, support systems of the turbine | Not there |
| The procedure | Not there |

So it runs the plant on load, but cannot start it up or reset a scram.

## Findings

These are of the agent that built it, not of the owner:

- **The warning changes the game most.** The operator acts before the alarm and not after it. It would suit the board on `dev` too.
- **Typing is quicker than clicking** once the words are known. A new player has to find them.
- **Less tense.** A typed command has less weight than a handle that is turned.

## Still open

- A warning that belongs to normal operation, such as the cold shutdown margin at full power, should not colour the reactor once it is acknowledged.
- How rods and boron are worked: a target, such as a coolant average, or held as with the lever?
- The procedure could tick off its own steps and offer the next command. That was the idea, and is not tried.
- Whether both looks would exist beside each other in the app, chosen on the landing page. Both use the engine through the same commands and snapshots, so it is possible; each new control would then have to be built twice.
- Touch screens are not tried.

## To see it

Run `pnpm dev` and open `/prototypes/console/`. It starts at 100 % power.

The code is in `prototypes/console/`, with a page of its own, and uses the engine unchanged. It is not built into the published site. It is throwaway: it has no tests, and lint and the type check leave it out. Build it anew in `src/`, do not move it there.

The other alternative is [turn switches on a painted steel desk](turn-switches-and-steel-desk.md).
