# Turbine support systems: oil, turning gear and gland steam

**Status: accepted, built in M3.1 ([#162](https://github.com/NarubyRiverlione/pwr-simulator/issues/162), [#163](https://github.com/NarubyRiverlione/pwr-simulator/issues/163), [#164](https://github.com/NarubyRiverlione/pwr-simulator/issues/164), [#165](https://github.com/NarubyRiverlione/pwr-simulator/issues/165)): the three systems with their interlocks and warnings, the air leak of open glands, the page "Turbine", the turbines on the secondary overview, the start-up in chapter 1 of the procedure and the way down in the chapter "Cool down" (chapter 8 since [#203](https://github.com/NarubyRiverlione/pwr-simulator/issues/203)), and the golden run `heat-up`, which ends with the turbine ready to roll.** Decided by the owner on 29 December 2026, for M3.1 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md). Changes [ADR 0014](0014-condenser-vacuum-and-hotwell.md), which counted the turbine glands as sealed and let the vacuum be pulled from cold. Values and sources are in [the research](../research/turbine-support-systems.md); (A) marks an assumed value.

The turbine needs oil on its bearings, a rotor that turns slowly and sealed shaft ends before it can roll. M3.1 gives the operator those three systems. The control and trip oil of the valves comes with the lube oil and has no control of its own.

## Controls and interlocks

The interlocks are enforced by the plant, as protections: a start that is not allowed is refused with the reason, and a protection puts the switch back to OFF or SHUT, where it stays until the operator acts.

| System | Operator | Refused | Stopped by |
|---|---|---|---|
| Lube oil pump | OFF, ON | | |
| Jacking oil pump | OFF, ON | without the lube oil pump (A) | the lube oil pump stopping (A) |
| Turning gear | OFF, ON | without lube and jacking oil pressure; above 100 rpm (A) | loss of either oil pressure |
| Gland steam valve | SHUT, OPEN | on a stopped rotor; without a condensate pump | the rotor stopping (A) |

- The turning gear cannot be stopped while gland steam is open (A). It turns the rotor at 5 rpm (A), to which it brings the rotor in 10 s (A), and from which the rotor runs down in 30 s (A) when the gear stops.
- The oil pressures run up and down in a straight line (owner, 30 December 2026, [#169](https://github.com/NarubyRiverlione/pwr-simulator/issues/169)): lube oil in 5 s up and 10 s down, jacking oil in 3 s both ways (A). The switches and lamps change at once. So the gear can start about 2 s after both pumps, and stops about 1 s after the jacking oil pump, on the jacking oil. Since [ADR 0021](0021-turbine-run-up.md) the jacking oil pump needs lube oil pressure and no longer the lube oil pump, so after the lube oil pump stops the gear now takes 7.3 s to stop.
- With these no order of switching leaves hot seal steam on a stopped rotor. So there is **no rotor bow and no minimum time on turning gear**.
- [ADR 0021](0021-turbine-run-up.md) changes the lube oil pump, the jacking oil pump and the turning gear for a rotor at speed.
- **No standby and no emergency oil pumps** in M3.1. A standby position comes in M3.2, when the rotor can coast down. There is no DC pump.
- The jacking oil pump stopping by itself above 600 rpm, and the turning gear letting go, come in M3.2.

## Gland steam and the vacuum

- **Seals are fed from main steam only**, without an auxiliary supply. They seal with the valve open and the steam generators at **8 bar** (A) or more, about 170 °C, below the temperature at which residual heat removal can take over. Since [ADR 0021](0021-turbine-run-up.md) the steam also has to pass the main steam isolation valves.
- **Open glands leak 1.5 kg/s of air** (A), sealed glands the 0.02 kg/s of ADR 0014. With three vacuum pumps the condenser then stays near 326 mbar, so the bypass stays shut.
- From cold shutdown the step of pulling the vacuum moves from the start of the heat-up to after gland steam. The recorded runs with a heat-up are recorded anew, with the owner's approval.
- Shutting the gland steam is the vacuum breaker.
- The seal steam is left out of the water and heat balance.

## Warnings

Yellow, in a new row "Turbine". All (A).

| Warning | Comes on |
|---|---|
| Lube oil pressure low | below 0.8 bar, clears at 0.9 bar, while the rotor turns |
| Turning gear tripped | a protection stopped it |
| Gland seal lost | gland steam shut by itself, or open with too little steam, while the condenser is below 500 mbar |

Decided by the owner on 1 January 2027:

- **"Gland seal lost" stands until the valve is opened again** after the gland steam shut by itself, also when SHUT is pressed, as "Turning gear tripped" does.
- **A quick start lights "Lube oil pressure low" for a moment**, as the turning gear can start from 0.3 bar and the warning is on below 0.8 bar. The procedure waits for the full pressure.
- **The tile reads "Lube oil low"**, short like the others; the tooltip and the event log have the full name.

## Board and presets

- **A new page "Turbine"** with the columns Oil, Shaft and Seals, on key 7. The placeholders "Turbine speed" and "Turbine valve" move to it from "Steam generation", and the turbine on the secondary overview opens it.
- **Layout: a plate per system**, chosen by the owner on 30 December 2026 from three tried in [#161](https://github.com/NarubyRiverlione/pwr-simulator/issues/161). Oil has "Lube oil pump" and "Jacking oil pump", Shaft has "Turbine speed", "Turning gear" and "Turbine valve", Seals has "Gland steam" and "Condenser". Each pressure stands under its own switch, and the lower half stays free for M3.2. Not chosen: one plate per column, and a drawing of the shaft line above the columns. For M3.2 the plates move into one row, without the columns ([ADR 0021](0021-turbine-run-up.md)).
- The bypass limit card on "Steam generation", which opened over the turbine placeholders, opens in the free room under the steam relief valve.
- **The secondary overview shows the turbine speed and a lamp for the "Turbine" warnings**, not the oil pumps or the gland steam valve (owner, 30 December 2026).
- **The gland steam pressure reads in mbar above the atmosphere**, about 100 when sealed and 0 when open (owner, 30 December 2026): in bar absolute, 1.10 and 1.01 are hard to tell apart. There is nothing in between, as it only shows whether the glands are sealed (owner, 1 January 2027).
- **Cold shutdown** starts with both oil pumps and the turning gear off, the gland steam and, since [ADR 0021](0021-turbine-run-up.md), the main steam isolation valves shut and the rotor stopped. **Every other preset** starts ready to roll: oil pumps and turning gear on, gland steam open.
