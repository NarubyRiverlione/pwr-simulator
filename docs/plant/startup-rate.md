# Startup rate

How fast to let power rise during a startup. Operators steer by the startup rate or the reactor period, which they read directly; the reactivity follows from it.

| Startup rate    | Period     | Reactivity     | Use                  |
| --------------- | ---------- | -------------- | -------------------- |
| 0.3 decades/min | about 87 s | about +75 pcm  | comfortable          |
| 0.5 decades/min | about 52 s | about +110 pcm | typical upper target |
| 1 decade/min    | about 26 s | about +175 pcm | common hard limit    |

For a normal startup, aim for about +50 to +100 pcm.

The startup rate and use columns are general industry practice from memory, not checked against a plant procedure; limits differ per plant. The period and reactivity columns follow from the simulator's kinetics, for a steady climb well above the neutron source.

## In the simulator

- A period below 30 s blocks rod withdrawal and below 15 s scrams the reactor, so 1 decade/min cannot be held.
- Block "source range high" above 1.0e-9 A on the intermediate range, 1 × 10⁻⁴ % power (10 000 counts/s). It scrams at 100 000 counts/s.

On the board this is a reference card: the "?" button on the Neutrons subpanel of the reactor page opens it below that subpanel.
