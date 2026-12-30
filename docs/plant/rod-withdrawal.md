# Withdrawing the rods

The preferred way to withdraw the rods: the shutdown banks first, fully, then the control banks in the rod sequence.

## Shutdown banks

They are withdrawn fully before the control banks start, and stay out until the reactor is shut down. This is a hard rule: no control bank or group can be withdrawn unless all shutdown banks are fully out. Insertion is never blocked.

## Control banks: the rod sequence

With the sequence selected, one lever drives all the control banks in the order A, B, C, D. The next bank joins when the one before is at 56 % withdrawn, and both move together until the first is fully out. The operator does not switch banks.

| Lever held "out" | A            | B            | C            | D            |
| ---------------- | ------------ | ------------ | ------------ | ------------ |
| A moves alone    | 0 → 56 %     | 0 %          | 0 %          | 0 %          |
| A and B          | 56 → 100 %   | 0 → 44 %     | 0 %          | 0 %          |
| B alone          | 100 %        | 44 → 56 %    | 0 %          | 0 %          |
| B and C          | 100 %        | 56 → 100 %   | 0 → 44 %     | 0 %          |
| C alone          | 100 %        | 100 %        | 44 → 56 %    | 0 %          |
| C and D          | 100 %        | 100 %        | 56 → 100 %   | 0 → 44 %     |
| D alone          | 100 %        | 100 %        | 100 %        | 44 → 100 %   |

Holding "in" runs the same pattern backwards.

A bank does little at the start and end of its travel. The overlap lets the next bank take over while the one before fades out.

## Whole steps

Rods come to rest on a whole step only. A step that has started is finished in the direction the rods were going; they never go back. This holds however a movement ends: letting go of the lever, a second press or switching Latch off, choosing other rods, a withdrawal block, or leaving the page or the window. A lever pushed the other way waits for that step before the rods turn. A scram is the exception: the rods drop.

## Taps

A tap is a press shorter than 0.3 s of plant time (assumed). It moves its rods exactly one step, at both rod speeds. A longer press moves the rods for as long as the lever is held; on fast they may wait on the first step until the 0.3 s have passed. With Latch on, a click is no tap: it leaves the lever engaged and the rods run until stopped. Another selection before the next engine step disengages it again, and nothing moves.

- Every tap counts, in both directions, and they are carried out in the order made. Two quick taps out give two steps; out then in returns to the start. So does a longer press made while its rods finish an earlier step: it owes a step of its own.
- A tap moves the rods selected when it was made, whatever is selected afterwards. It does not wait for rods it does not move.
- A lever held on rods with taps waiting follows after those taps.
- A tap that cannot move its rods any further is used up.
- Waiting taps are cleared by a second press on a latched lever, switching Latch off, leaving the page or the window with Latch on, and a scram. Letting the lever go does not clear them, and neither does leaving the page or the window with Latch off. The board has no button of its own to cancel them. A step that has started is still finished, except in a scram.
- A withdrawal block drops the waiting taps out it applies to; they do not run once it lifts. Taps in are never blocked.

The critical and power presets stand on the whole step nearest to critical. Each holds the boron concentration that balances it there, within a fraction of a ppm of 825 (ADR 0010).

## On the board

- Positions are shown in percent withdrawn. The real plant counts 228 steps per bank; the overlap is 100 steps.
- The board presents the sequence as the preferred way to withdraw.
- The core display shows the shutdown and control banks apart, with a line per rod. While a rod group moves, the next dash on each of its rods blinks.
- Rod control stands beside the core display: first pick a bank, then group 1 or 2. SC, SD and SE have one group, so the bank is enough.
- A rod speed switch in rod control: normal is the real speed, fast moves the rods ten times as quickly at the same playback speed. Fast is a simulator convenience; a scram drop is not affected, and every preset starts on normal.
- The lever springs back as on the real board. With the Latch button in rod control on, one press starts the rods and the next stops them. Latched rods also stop at a block, at the end of travel, on a new selection, and when the operator leaves the page or the window. Latch is a simulator convenience, and every preset starts with it off.
- An LCD in the style of `../steamboiler`, in rod control, shows the next group to withdraw in the preferred order. It only advises.
- A general status LCD says why withdrawal is blocked or a command was refused. The blocks that stop every rod are one message.
- Nothing is selected automatically: no preset selects the sequence, a bank or a group, and the LCD never changes the selection.
- The operator stays free to move a single rod group. Using the sequence is not enforced: nothing is blocked for leaving it. Only the shutdown bank rule above is.

The overlap, step count and order are those of a Westinghouse four-loop plant (`docs/research/reference-plant.md`).
