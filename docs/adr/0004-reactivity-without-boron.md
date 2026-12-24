# Without boron, a fixed excess stands in for it

Boron holds down about twice the reactivity of all the rod banks, so leaving it out of the MVP without a replacement would leave the rods unable to shut the reactor down. The core therefore has a fixed excess of +1800 pcm, counted from hot (292 °C), zero power, all rods out. It stands for a fixed concentration of about 825 ppm, and the moderator coefficient follows that concentration, not 0 ppm. The excess is a tuning choice, sized so that full power is still reachable; the boron milestone replaces it. Since ADR 0010 the excess follows from a boron concentration, which each preset holds; the critical and power presets differ from 825 ppm by a fraction, as their rods stand on whole steps.

Each bank has its own worth, because a single-point core cannot work one out: control banks D, C, B and A are worth 788, 1203, 1171 and 548 pcm, and the shutdown banks 2332 pcm together. A bank's inserted worth is `W × (z − sin(2πz) / 2π)`, with `z` the inserted fraction and `W` its worth. A group's worth is its bank's worth in proportion to its clusters, and the shutdown total is divided over SA to SE in the same way. This is assumed: real worth also depends on where the clusters sit. The clusters per bank and group are in `docs/research/rod-banks.md`. The values come from the BEAVRS benchmark, a similar core and not Sizewell B; sources are in `docs/research/reference-plant.md`. The reasoning and the state-by-state balance are in issue #5.

## Consequences

- With all rods in, the core is subcritical cold (about −3100 pcm) and hot (about −4200 pcm).
- Below about 200 °C the moderator coefficient is positive: warming the coolant raises reactivity. Whether rod withdrawal is blocked until the coolant is hot is decided with the protections (#8).
- A worth per bank holds only for the fixed bank order and overlap.
