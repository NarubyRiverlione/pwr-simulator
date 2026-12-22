# Heat-up sequence from cold shutdown to critical

Research for [issue 3](https://github.com/NarubyRiverlione/pwr-simulator/issues/3).

## Answer

In a real PWR the reactor coolant pumps are started **while residual heat removal (RHR) is still connected**, at a pressure of at least about 25 bar. RHR is then taken out, the primary loop heats up, and only then does pressure go to the working 155 bar.

So "RHR off before pressurising starts" does not match the real order if it means pressurising from low pressure. It is right if it means **before pressure rises above the RHR limit** (about 30 bar).

## Sources and reference plant

- No public Sizewell B heat-up procedure or figures were found in web searches.
- The step order below is the NRC's generic Westinghouse four-loop training manual (NRC HRTD). It is a training text, not a plant procedure.
- The French figures are from IRSN, [Éléments de sûreté nucléaire, chapter 20](https://recherche-expertise.asnr.fr/sites/default/files/documents/larecherche/publications-documentation/collection-ouvrages-irsn/Element%20s%C3%BBret%C3%A9%20REP%20chapitre%2020.pdf), pp. 596-602. IRSN gives its standard-state values as indicative for **1300 MWe** units.

Short names used below:

- **HRTD 19**: [Section 19.0, Plant Operations](https://www.nrc.gov/docs/ML1122/ML11223A342.pdf)
- **HRTD 17**: [older Chapter 17, Plant Operations](https://www.nrc.gov/docs/ML0230/ML023040268.pdf)
- **HRTD 3.2**: [Reactor Coolant System](https://www.nrc.gov/docs/ML1122/ML11223A213.pdf)
- **HRTD 5.1**: [Residual Heat Removal](https://www.nrc.gov/docs/ML1122/ML11223A219.pdf)
- **HRTD 8.1**: [Rod Control](https://www.nrc.gov/docs/ML1122/ML11223A252.pdf)

Conversions from psig and °F are mine, and bar values converted from psig are absolute. IRSN marks some of its bar values as absolute, but not the pump minimums of 25 and 27 bar.

## Westinghouse order

| # | Step | Conditions | Source |
|---|------|------------|--------|
| 0 | Cold shutdown: RHR removes decay heat, pumps off, pressurizer water-solid (full of water, no steam) | Below 200 °F (93 °C), typically 150-160 °F (66-71 °C); 320-400 psig (23-29 bar) held by charging and letdown | HRTD 19 pp. 19-1, 19-2, 19-12 |
| 1 | Pressurizer heaters on; form the steam bubble and lower the level to 25% | Water at 428-448 °F (220-231 °C); pressure stays 320-400 psig | HRTD 19 pp. 19-3, 19-12 |
| 2 | Start the reactor coolant pumps one at a time | At least 320 psig (23 bar), with seal injection | HRTD 19 pp. 19-3, 19-4 |
| 3 | Stop the RHR pumps once all reactor coolant pumps run | RHR stays connected to take out the water that expands | HRTD 19 pp. 19-4, 19-13 |
| 4 | Heat up on pump heat and decay heat | About 50 °F/h (28 °C/h) with four pumps | HRTD 19 pp. 19-3, 19-4 |
| 5 | Isolate RHR from the primary loop | Before 350 °F (177 °C) | HRTD 19 pp. 19-6, 19-13 |
| 6 | Let pressure rise as the pressurizer temperature rises | Heaters and spray go to automatic at 2235 psig (155 bar) | HRTD 19 pp. 19-6, 19-7 |
| 7 | Hot standby; steam dumps hold the temperature | 557 °F (292 °C), 2235 psig | HRTD 19 pp. 19-7, 19-14 |
| 8 | Withdraw shutdown banks fully, then control banks to critical | Minimum temperature for criticality 551 °F (288 °C) | HRTD 19 pp. 19-7, 19-8, 19-15 |

HRTD 17 (pp. 17-1, 17-2) is more direct about the start: the solid plant is **pressurised from 50-100 psig to about 400 psig with RHR in service**, the pumps start at 400-425 psig, and the bubble is drawn afterwards, with the coolant at 250-300 °F. HRTD 19 (pp. 19-3, 19-4) also describes a start from a nitrogen-filled pressurizer: the steam bubble forms from about 6 psig, the heaters raise the pressure to 320 psig with RHR running, and then the pumps start.

So the variants differ in where they begin and in bubble and pump order, but in all of them the pumps reach their pressure with RHR connected.

## French order

IRSN ch. 20 (pp. 596-598) lists standard states, not a procedure. Reading them from cold to hot (my inference):

1. Cold, RHR cooling, loop closed and water-solid: up to 31 bar and 90 °C.
2. Intermediate, RHR cooling, still water-solid: up to 180 °C and 31 bar.
3. Intermediate, steam bubble in the pressurizer, still at RHR conditions.
4. RHR isolated, cooling on the steam generators.
5. 160-295 °C and 27-139 bar, inside an allowed pressure-temperature domain.
6. Hot shutdown, then approach to critical by boron dilution, then critical.

Here the bubble comes much later than in the Westinghouse order: it must not be held below 120 °C coolant (p. 602).

## Limits

| Limit | Value | Source |
|---|---|---|
| Pumps may not run below | 25 bar (27 bar above 160 °C) | IRSN p. 602 |
| Pump number one seal, minimum pressure difference | 275 psid (19 bar), said to be reached at 400 psig. HRTD 19 allows 320 psig | HRTD 3.2 p. 3.2-19; HRTD 19 p. 19-3 |
| No pump needed below | 70 °C | IRSN p. 602 |
| Do not connect RHR above | 31 bar (IRSN); 425 psig, about 30 bar (HRTD) | IRSN p. 602; HRTD 5.1 p. 5.1-4 |
| RHR suction valves close by themselves at | About 585 psig (41 bar) | HRTD 5.1 p. 5.1-4 |
| Heat-up rate, maximum | 100 °F/h (56 °C/h), for both the loop and the pressurizer | HRTD 19 p. 19-12 |
| Pressurizer to spray temperature difference | 320 °F (178 °C) maximum | HRTD 19 p. 19-12 |
| Pressurizer to hot leg difference | 110 °C maximum | IRSN p. 601 |
| Primary to secondary pressure difference | 110 bar maximum | IRSN p. 602 |
| Control rod mechanisms need | At least 4.5 bar | IRSN p. 602 |

**Pressure-temperature limits.** The vessel steel can crack in a brittle way when cold, so allowed pressure rises with temperature. The curves depend on the heat-up rate and on how much the vessel has been irradiated; there is also a separate minimum temperature for criticality (HRTD 3.2 p. 3.2-25, which refers to Figure 3.2-26). No numeric curve was extracted.

**Heaters.** 1794 kW, able to heat the pressurizer at about 55 °F/h (31 °C/h) (HRTD 3.2 pp. 3.2-8, 3.2-9).

## Rods

- Shutdown banks are withdrawn by hand before criticality and stay fully out. Control banks take the reactor critical (HRTD 8.1; HRTD 19 p. 19-15).
- Control banks withdraw in the order A, B, C, D and insert in reverse. Successive banks normally overlap by 100 steps: B starts when A reaches 131 (HRTD 8.1 pp. 8.1-8, 8.1-9).
- One step is 5/8 inch. Manual control bank speed is normally 48 steps/min, shutdown banks 64 steps/min (HRTD 8.1 pp. 8.1-5, 8.1-6).
- The US procedure withdraws the shutdown banks early, around 200 °F, and relies on boron for shutdown margin (HRTD 19 p. 19-13). An estimated boron concentration sets where the control banks will be at criticality (p. 19-15).

## What this means for the MVP

These are recommendations, not decisions.

### Conflict 1: RHR off before pressurising

The pumps need about 25 bar, and RHR is still connected when the plant gets there. And if "off" means heaters and spray idle, nothing holds the pressure while the pumps start. So the RHR rule has to apply to **raising pressure above about 30 bar**, not to the pressure switch itself. This changes the rule as agreed and needs the user's decision.

Two ways to do it:

- **A (recommended).** The Cold shutdown preset starts at about 27 bar with the steam bubble formed, pressure control on and holding, RHR running and pumps off. The operator starts the pumps, turns RHR off, and the plant heats up and pressurises. It skips water-solid operation and bubble formation, and the preset should say so.
- **B.** The preset starts at low pressure with a bubble, as ADR 0003 says. The operator switches pressure control on, it raises pressure to about 27 bar with RHR running (about 4 hours at 31 °C/h of pressurizer heating, my estimate), then pumps start and RHR goes off. It shows one more real step and departs further from the agreed rule.

In both, a coolant at 50 °C with a bubble at 27 bar (saturation about 228 °C) sits at the Westinghouse 320 °F limit and well outside the French 110 °C limit and 120 °C bubble rule.

Merging "stop the RHR pumps" and "isolate RHR" into one switch is a further simplification. The real plant does them hours apart.

### Conflict 2: an on/off pressure switch that aims straight at 155 bar

If the automatic control heads for 155 bar as soon as the pumps run, the pressurizer goes from 228 °C to about 345 °C in about 3.8 hours at 31 °C/h. The coolant, starting near 50 °C and heating at 28 °C/h, is then only near 155-160 °C (my estimate). The difference of about 185 °C breaks IRSN's 110 °C limit, and real practice holds RHR-level pressure until the coolant is near 177 °C.

**Simplification:** keep the single switch, and let the automatic controller choose the setpoint from the coolant temperature: hold about 27 bar until 177 °C, then raise it towards 155 bar. From 177 °C the coolant needs about 4.1 hours to reach 292 °C and the pressurizer about 3.8 hours to reach 345 °C, so the difference stays near 50 °C (my estimate).

### Other points

- **Pressurizer level.** Water expands during heat-up and the real plant lets it out through letdown. With no letdown modelled, the level needs to be held automatically.
- **Heat source.** ADR 0003 says the heat comes from the pumps. The real plant also uses decay heat; leaving it out is consistent with a fresh core. HRTD 3.2 gives a 6000 hp pump drawing 5997 kW cold and 4540 kW hot (p. 3.2-32).
- **Duration.** At 28 °C/h, going from 50 °C to 292 °C takes about 9 hours, so faster playback matters.
- **Rods without boron.** With negative temperature feedback and no boron, the cold core is at its most reactive. Keep all banks in until hot, then withdraw the shutdown banks, then the control banks, with criticality at or above 288 °C. The fixed core reactivity must keep the cold core subcritical with all rods in.
- **RHR protection.** A simple real interlock is available: the RHR suction valves cannot be opened above about 30 bar (425 psig).

## Open

- A numeric pressure-temperature curve.
- French heat-up rate limit and French 900 MWe rod bank names and overlap. The rod figures here are Westinghouse.
- Any Sizewell B specific figure.
