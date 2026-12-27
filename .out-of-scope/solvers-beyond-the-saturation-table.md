# Solvers beyond the saturation table

The pressurizer and the steam generator each solve for the temperature that fits their mass and energy (`settle()` in both modules), with the secant method on the saturation table. They are not made safe for states at or beyond the ends of that table, 20 and 370 °C.

## Why this is out of scope

A session ends when primary pressure reaches 190 bar (ADR 0007), and this is checked after every step. The solvers fail only well past that point: the pressurizer at about 207 bar and more with an extreme surge, the steam generator when forced to about 210 bar or down to 0.02 bar. The model does not claim to be true there.

Tested on 26 December 2026:

- The pressurizer alone, with random surges up to about 4,000 kg/s and stopped at 190 bar: 40 million steps without a failure, with at most 7 of the 20 tries used.
- The whole engine, 127 sessions of up to an hour with random commands: no failure, at most 3 tries, and never above 165.8 bar.

This is strong evidence, not proof.

A check for a slope of zero is not a real fix. Near the top of the table the energy no longer rises steadily with the temperature, so the secant method jumps around and leaves the table, even where a valid answer exists. A check would replace the crash with a wrong answer. A real fix is a bounded search, in code that runs in every step, for a state the operator cannot reach.

## When to look at this again

- The 190 bar limit is raised or removed.
- The pressurizer may fill completely, for example with charging and letdown (#56).
- The solver fails in a session, or in a golden or edge run.

A fix then covers both modules, not only the pressurizer.

## Prior requests

- #85: "Pressurizer: keep settle() finite at the ends of the saturation table"
