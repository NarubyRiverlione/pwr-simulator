# Idea: planning a power change

**Status: the start of an idea, 29 December 2026. Not a ticket, not decided, nothing to build yet.**

## Where it comes from

Xenon makes a large change of power impossible with the rods alone. That is as it should be, and it feels good to operate. But the operator should be able to plan the change ahead. Power curves for the approved ways to raise power were the inspiration.

It would be another view for the middle subpanel of the reactor panel, beside the core display, the 1/M plot and the xenon graph ([#155](https://github.com/NarubyRiverlione/pwr-simulator/issues/155)). Together they make that subpanel a place to work.

## The risk

A view that answers "with X ppm and the rods at Y, what power do I get?" is a simulator inside the simulator. The operator would try values until it looks right and copy them across.

So the plan says **what the operator intends to do**, not how to do it.

## Sketch

```
power %
 100 |                    ┌──────── planned
  50 |          ┌────────/
  15 |────/────┘      ···· actual, drawn as time goes
     └──────────────────────────── plant time
```

- **The operator draws the plan:** hold points, and ramps between them within an allowed rate.
- **The view adds the xenon:** a second curve with what the xenon does if the plan is followed. It shows the dip on the way up and the peak after coming down.
- **The rest stays the operator's:** how much boron, how far the rods, when to start diluting. The boron calculator ([#154](https://github.com/NarubyRiverlione/pwr-simulator/issues/154)) does the litres.
- **The operator flies the plan:** the actual power is drawn over it, which shows where they fell behind.

This also gives the operator something to measure themselves against, which the simulator hardly offers yet.

## Rods and boron together

The plan should nudge the operator to use both rods and boron to reach a target, not to pull all rods out and only then dilute.

The following is general knowledge of Westinghouse plants, without a checked source:

- **Rod insertion limit:** the control banks stay above a line that rises with power. It keeps rod worth in reserve to shut down, and limits uneven power and the damage from an ejected rod.
- **No matching upper limit:** at full power the rods are almost completely out.
- **Axial flux difference:** the power stays balanced between the top and the bottom of the core, within a band. This stops an operator from handling a power change with rods or boron alone.

In the simulator:

- **Insertion limit:** easy, it needs only the rod position and the power. It bites mostly on the way down, where the operator then has to borate.
- **Axial band:** needs a core with a top and a bottom. The core is a single point, so this is a big model change.
- **Stand-in:** a recommended rod band against power in the plan view, beside the insertion limit. Marked (A), as our own guideline and not plant physics. The view shows when the rods are outside it, and blocks nothing.

## Possible steps

First research the real limits: the insertion limit, the axial flux difference band and the ramp rates. Then:

1. The planned line and the actual line, without any physics.
2. The xenon curve for the planned power.

## When

Probably with epic 3. The plant now reaches about 30 % on the bypass, so there is little to plan. It fits load following ([#142](https://github.com/NarubyRiverlione/pwr-simulator/issues/142)): the grid asks for a load and the operator plans how to get there. By then the xenon graph will have been used, and it will be clearer what is missing.

## Open questions

- What ramp rates and hold points do real plants use, to protect the fuel? A few percent per hour comes to mind; no source checked. Needs research.
- Does the board enforce the allowed rate, warn, or only show it?
- Is the plan only for power, or also for when to borate and dilute?
- Does the xenon curve follow the plan alone, or restart from the xenon there is now? The second shows a value the board otherwise never shows ([ADR 0018](../adr/0018-xenon-and-a-random-power-history.md)).
- Does the 1/M plot or the core display still need to be in view while flying the plan?
