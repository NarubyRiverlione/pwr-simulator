# Steam and bypass

Research for M2.1 and open question 1 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md), 25 December 2026.

## Verdict

- **Bypass capacity: 40 % of full-load steam flow.** The assumption in ADR 0012 is right for the SNUPPS sister plants. It is 12 valves in 4 groups of 3, or about 64 kg/s per valve.
- **Pressure setpoint: 76.3 bar (1092 psig)**, which holds the coolant at 291.7 °C. The current 76 bar agrees.
- **Relief valves: one per steam generator, opening at 78.6 bar (1125 psig)**, together about 16 % of full-load flow.
- **Safety valves: five per steam generator, the first at 82.7 bar (1185 psig).** The reseat pressure was not confirmed. The upper two settings and the capacity have been since ([condenser and hotwell research](condenser-and-hotwell.md), section 8).
- **Nothing specific to Sizewell B was found** beyond the fact that it has all three. The values are those of its sister plants.
- **Point to watch:** taking 5 % more steam without moving the rods cools the coolant by about 3 to 4 K. That brings it close to the point where a real plant shuts the bypass (289.4 °C).

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, PWR, DER, ASM. **SNP\*** marks a SNUPPS value seen only in a text extract of the safety report, not on the opened page (see "How the sources were read"). Pressures are absolute in bar.

## 1. Bypass capacity

The bypass valves are called turbine bypass, steam dump or condenser dump valves in US documents.

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Capacity | 40 % of full steam flow; the plant can then lose 50 % load without a scram, with the rods taking 10 % | SNP\*, W4 | Callaway [T1], Wolf Creek [T2], [T3] §11.2.1 |
| Basis of the 40 % | "valve wide open" flow in the SNUPPS reports, slightly more than full-load flow | SNP\* | [T1], [T2] |
| Total flow | about 760 kg/s | DER | 40 % of 1908 kg/s (3425 MW, 70 bar, feedwater 227 °C) |
| Valves | 12 | SNP\*, W4 | [T1], [T2], [T3] |
| Groups | 4 of 3 valves, opening one after another and closing in reverse. The first group is the cooldown group | W4 | [T3] §11.2.2 |
| Flow per valve | about 64 kg/s | DER | 760 / 12 |
| Upper limit for one valve | 113 kg/s at 76.3 bar (895,000 lb/h at 1106 psia), so that one stuck valve cannot overcool the core | W4 | [T3] §11.2.1 |
| Pressure at which the 40 % is rated | not stated: "some maximum defined steam pressure" | | [T3] |
| Opening time, quick opening | 2 to 3 s | W4 | [T3] §11.2.2.5 |
| Same, Vandellós II | 3.9 s, from tests on each valve | PWR | [T4] §5.1 |
| Opening or closing time, modulating | 5 s, a model input | PWR | [T4] §5.1 |

Do not use 12 × 113 kg/s as the capacity: that is 71 % of full flow. It is a limit, not a rating.

Capacity differs between plants: 30 % in the Vandellós II model [T4], and 64 % at Yonggwang 2, which also dumps to the atmosphere [T5].

## 2. Bypass control

A selector switch chooses one of two modes [T3].

| Mode | When | Works on |
|---|---|---|
| **Steam pressure** | hot standby, start-up, loading the turbine to 10 to 15 %, cooldown | steam header pressure against a setpoint the operator can change |
| **Average temperature** | above about 15 % power, on the turbine | coolant average temperature, after a load rejection or turbine trip |

**M2.1 needs only the steam pressure mode.** Both average temperature controllers act on turbine signals, so they belong to epic 3.

### Steam pressure mode

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Setpoint, no load | 76.3 bar (1092 psig), coolant about 291.7 °C (557 °F) | W4, PWR | [T3] §11.2.2.1, [T5] Table 4 |
| Controller | proportional plus integral | W4 | [T3] |
| Proportional gain | 1 % of bypass capacity per psi, or 14.5 % per bar | PWR | [T5] Table 4 |
| Integral (reset) time | 180 s | PWR | [T5] Table 4 |
| Check on the gain | an error of 100 psi (6.9 bar) opens all four groups | W4 | [T3]; the same as 1 % per psi |
| Manual | the operator sets the valve opening directly | W4 | [T3] |
| Cooldown | lower the setpoint in automatic, or open the valves by hand | W4 | [T3] |

The integral part means that pressure returns to the setpoint at any steady load within the capacity.

### Average temperature mode, for epic 3

| Quantity | Load rejection | Turbine trip | Source |
|---|---|---|---|
| Compares the coolant average with | the programme for the turbine load | the no-load value | [T3] |
| Dead band | 2.8 K (5 °F) | none | [T3], [T5] |
| Gain, share of capacity | 6.8 % per K (3.8 % per °F) | 3.2 % per K (1.79 % per °F) | [T5] |
| Groups 1 and 2 open at once at | 5.9 K (10.7 °F) | 7.7 K (13.8 °F) | [T3] |
| Groups 3 and 4 open at once at | 9.1 K (16.4 °F) | 15.4 K (27.7 °F) | [T3] |
| Armed by | a load drop of more than 10 %, or faster than 5 % per minute | the turbine trip | [T3] |

### Interlocks (W4, [T3] §11.2.2.4)

| Interlock | Effect |
|---|---|
| Condenser available: enough vacuum and at least one cooling water pump running | otherwise all bypass valves stay shut |
| Coolant average below 289.4 °C (553 °F) in two of four loops | all bypass valves shut. The operator can bypass this, but only for the 3 cooldown valves |
| Steam generator level below 11.5 % for 5 minutes | the other 9 valves shut |

The first comes with M2.2 and the third with M2.4. The second fits M2.1.

## 3. Relief valves

In US documents: atmospheric relief valves (ARV) or steam generator PORVs.

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Number | 1 per steam generator, 4 in all | SNP\* | [T1], [T2] |
| Setpoint | 78.6 bar (1125 psig) | SNP\* | Wolf Creek [T2] |
| Same, SNUPPS model | about 79.3 bar (1150 psia) | SNP | [S4] §3.3 |
| Capacity each | 74.9 kg/s at 76.3 bar (594,642 lb/h at 1107 psia) | SNP\* | [T2] |
| Same at low pressure | 6.8 kg/s at 6.9 bar (54,000 lb/h at 100 psia) | SNP\* | [T2] |
| All four | 300 kg/s, about 16 % of full-load flow | DER | |
| Control | air-operated, modulating on steam line pressure, shut on loss of air | SNP\* | [T1], [T2] |
| Use | cooldown when the condenser is not available | SNP\* | [T1], [T2] |
| Gain, stroke time | not found | | |

Sizewell B has "power-operated relief valves" and "main steam safety valves" after the bypass [S1]. No numbers for them were found.

## 4. Safety valves

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Number | 5 per steam generator, 20 in all, spring-loaded | SNP\* | [T1], [T2] |
| Settings 1 to 3 | 82.7 / 83.5 / 84.4 bar (1185 / 1197 / 1210 psig) | SNP\* | Callaway [T6] |
| Settings 4 and 5 | 85.3 / 86.1 bar (1222 / 1234 psig) | SNP | [condenser and hotwell research](condenser-and-hotwell.md), section 8 |
| Tolerance as left | ±1 % | SNP\* | [T6] |
| Accumulation: pressure above the setting at rated flow | 3 % | SNP\*, W4 | tables of [T1] and [T2]; the rule is in [T7] |
| Capacity | all 20 together at least full-load flow, about 95 kg/s each | ASM | the plant figures are in Table 10.3-2 of [T1] and [T2], not read |
| Reseat | about 5 % below the setting | ASM | not found |

The steps line up: setpoint 76.3, relief valves 78.6, first safety valve 82.7 bar.

## 5. Behaviour to test against

### More steam without moving the rods

The rule is that reactor power ends up equal to the steam taken, at a lower coolant temperature. The Callaway shutdown account describes it [S15; extract only this time], and so does the NRC review plan for increased steam flow (extract only). No published numbers were found for a case without rod movement.

The table is therefore **DER**: a steady-state balance with this engine's own moderator and Doppler curves at 825 ppm, 555 K fuel temperature rise at full power and 150 MW/K. It starts with 76.3 bar in the steam generators.

| Reactor power | Coolant average | Steam pressure |
|---|---|---|
| 10 → 12 % | 294.1 → 292.7 °C | 76.3 → 74.3 bar |
| 10 → 15 % | 294.1 → 290.6 °C | 76.3 → 71.3 bar |
| 10 → 20 % | 294.1 → 287.0 °C | 76.3 → 66.5 bar |
| 30 → 35 % | 298.6 → 295.6 °C | 76.3 → 71.8 bar |

Use it as an estimate for a test, not as a source. At other boron concentrations the figures change.

**Turned round:** with the bypass holding pressure in automatic, withdrawing rods raises power at constant pressure. The coolant average then rises by 2.2 K per 10 % power: 294.1 °C at 10 %, 298.6 °C at 30 %.

### Plant tests (Vandellós II, PWR)

This is a Westinghouse three-loop plant of 2775 MWt with Model F steam generators, the type of the reference plant. Its no-load temperature is also 291.7 °C. Both tests were on 27 February 1988. Values marked ~ are read off a graph.

**Turbine trip with scram from 100 %** [T4]:

| Time | Steam pressure | Coolant average |
|---|---|---|
| 0 s | ~66 bar | 307.5 °C (580.7 K) |
| 6 s | ~75.5 bar, the peak | ~305 °C |
| 20 s | ~71 bar | ~294 °C |
| 100 s | ~71 bar | ~291 °C |

One relief valve was briefly asked to open.

**Load rejection from 100 to 50 %**, with rods and bypass in automatic [T8]:

| Time | Steam pressure | Coolant average |
|---|---|---|
| 0 s | ~66 bar | ~307 °C |
| 40 s | ~75 bar, the peak | ~312 °C |
| 300 s | ~70 bar | ~300 °C |

The bypass groups were asked to open one after another from 6.5 to 15.5 s, and to close from 70 to 138 s.

**SNUPPS calculation, scram without the bypass** [S4, scenario 1]: 70.5 to 81.4 bar (1023 to 1180 psia) within 10 s, relief valves open at 5 s, then steady at about 79.3 bar (1150 psia).

The last case can be tested in M2.1: scram at power with the bypass shut, and the relief valves hold the pressure below the first safety valve.

## 6. What the pressure model needs

### Valve flow

Flow through these valves is choked: it depends on the pressure before the valve, not after it, as long as the pressure after it is below about 58 % of that before (DER, below). For a condenser or the open air this always holds in the working range.

The Napier formula, as used to certify safety valves [T7]:

    W = 51.5 · A · P · K        W in lb/h, A in in², P in psia, K the discharge coefficient
    W = 146 · A · P · K         W in kg/s, A in m², P in bar (DER)

A calculation with IAPWS-IF97 (isentropic, water and steam in equilibrium) gives 141 to 146 for the constant from 7 to 85 bar, and a critical pressure ratio of 0.58 to 0.59 (DER). So **flow proportional to absolute pressure is good to about 3 %**. The two Wolf Creek relief valve capacities confirm it: 0.0908 for the flow ratio against 0.0903 for the pressure ratio.

The model therefore needs no area, only a rated point:

    flow = opening × rated flow × P / P rated

This has a consequence during cooldown: at 10 bar the whole bypass passes only about 5 % of full-load flow.

The percentages here are of steam flow. In heat the bypass takes more than 40 % of full power at 76.3 bar, about 44 %, as the feedwater at that flow is colder than at full load ([ADR 0013](../adr/0013-free-steam-pressure-bypass-and-steam-valves.md)).

### Water and steam in the steam generators

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Water mass at full load, Westinghouse Series 51 | 47.6 t (105,000 lb) | PWR | [T9] Table II |
| Same, Model D | 47.2 t (104,000 lb) | PWR | same |
| Model F | not found; the current 45 t (A) is close to its two relatives | ASM | |
| Model F at no load | not found; keep 55 t (A) | ASM | |
| Steam volume, steam generators and lines | not found; 400 m³ in all as a first guess | ASM | |

Gap 1 of the reference plant notes is therefore narrowed, not closed.

**How much the steam volume matters** (DER, at 76 bar with 220 t of water): with heat and steam flow apart by 1 % of full load (34 MW), pressure moves by

- 0.034 bar/s without any steam volume, as the model is now
- 0.026 bar/s with 400 m³
- 0.022 bar/s with 700 m³

The water sets the speed; the steam slows it by a quarter to a third. Leaving the steam volume out is an acceptable first model.

The pressure drop from steam generator to header was 1.5 bar at full load at Vandellós II (65.0 and 63.5 bar, [T4] Table II). It falls with the square of the flow, so at 40 % it is about 0.25 bar and can be left out.

## Gaps

1. Sizewell B's own bypass capacity and valve setpoints.
2. The safety valve reseat pressure. The upper two settings and the capacity were found later ([condenser and hotwell research](condenser-and-hotwell.md), section 8).
3. Relief valve controller gain and stroke time.
4. Model F water mass and steam volume, and the steam line volume.
5. Stroke times of the SNUPPS bypass valves, and the pressure at which the 40 % is rated.
6. A measured case of more steam without rod movement.

Table 10.3-2 in [T1] and [T2] has since closed gap 2, apart from the reseat pressure.

## Conflicts with current decisions

- **ADR 0012, "about 40 % (A, to be sourced)":** confirmed. The (A) can go.
- **ADR 0012, M2.1 done when "opening the bypass at power raises reactor power":** true, but the room is small. From 10 % power, about 5 % more steam takes the coolant from 294 to 291 °C, and a little more passes the 289.4 °C interlock. The rod withdrawal block of ADR 0007 (288 °C) follows just below. The test should ask for a few percent, or follow with the rods.
- **ADR 0003 and ADR 0006, pressure falling from 76 to 70 bar with load:** this no longer holds while the bypass controls. Pressure then stays at 76.3 bar at every load up to 40 %, and the coolant average at 30 % is 298.6 °C instead of about 297 °C. The falling line returns with the turbine in epic 3.
- **`steamGenerator.ts`, `PRESSURE_NO_LOAD = 76`:** 76.3 bar is the exact conversion of 1092 psig. With 76, the coolant sits about 0.3 K lower.
- **`steamGenerator.ts`, `PRESSURE_FULL_LOAD` and `PRESSURE_TIME_CONSTANT`:** both lose their purpose once pressure is a result. The first is also used for the feedwater enthalpy.
- **`steamGenerator.ts`, `MASS_FULL_LOAD = 45` (A):** supported by the two related models, still an assumption.

## Choices for the owner

Settled in [ADR 0013](../adr/0013-free-steam-pressure-bypass-and-steam-valves.md). Two went another way than recommended here: the steam volume is included (6), and the steam relief valves get their hand control in M2.2 (4).

1. **Bypass valves: one valve or four groups?** Recommended: one opening from 0 to 100 % in M2.1, rated 760 kg/s at 76.3 bar. The groups open in sequence, so the total behaves as one valve. They matter only for the cooldown interlock.
2. **The low temperature interlock (289.4 °C) in M2.1?** Recommended: yes, with its bypass switch, limited to a quarter of the capacity as in the real plant. It is what stops an open bypass from overcooling the core, and cooldown needs the switch.
3. **Pressure setpoint: 76.3 bar or keep 76?** Recommended: 76.3, adjustable by the operator, as cooldown works by lowering it.
4. **Relief valves: automatic only, or also by hand?** Recommended: both, as one control for all four. By hand they are the way to cool down without a condenser, which M2.2 needs.
5. **Safety valves in M2.1?** Recommended: yes, automatic only, as five steps, with the assumed values marked (A). Otherwise nothing limits the pressure when the relief valves are not enough.
6. **Steam volume in the model?** Recommended: leave it out at first and check against the plant tests above. Add it if pressure moves too fast.
7. **Average temperature mode of the bypass?** Recommended: leave it to epic 3, since it needs the turbine.

## How the sources were read

NRC's website refused automated downloads on 25 December 2026. Copies of [T1], [T2] and [T3] came from the Internet Archive. [T3] was read in full. Of [T1] and [T2] only search hits within the text and web search extracts were read, not the pages themselves: those values carry the tag SNP\*. [T6] was seen only as a web search extract. Section 7.1 of the NRC manual (main steam) was not read. Before a SNP\* value loses its (A) in code, check it on the page.

## Sources

- **T1** Callaway final safety analysis report, chapter 10, rev. OL-26 (extracts): <https://www.nrc.gov/docs/ML2306/ML23062A618.pdf>
- **T2** Wolf Creek updated safety analysis report, chapter 10, rev. 29 (extracts): <https://www.nrc.gov/docs/ML1620/ML16203A425.pdf>. Relief valve figures from an extract of the same chapter, revision not certain
- **T3** NRC Westinghouse Technology Systems Manual §11.2, Steam Dump Control System: <https://www.nrc.gov/docs/ML1122/ML11223A294.pdf>
- **T4** NUREG/IA-0108, turbine trip from 100 % at Vandellós II: <https://www.govinfo.gov/content/pkg/GOVPUB-Y3_N88-PURL-gpo74988/pdf/GOVPUB-Y3_N88-PURL-gpo74988.pdf>
- **T5** NUREG/IA-0092, net load trip test at Yonggwang 2, Table 4 for the controller settings: <https://www.govinfo.gov/content/pkg/GOVPUB-Y3_N88-PURL-gpo73876/pdf/GOVPUB-Y3_N88-PURL-gpo73876.pdf>
- **T6** NRC, Callaway amendment on safety valve tolerance (search extract only): <https://www.nrc.gov/docs/ML0216/ML021640293.pdf>
- **T7** National Board, NB-18, *Determination of Certified Relieving Capacities*: <https://www.nationalboard.org/SiteDocuments/NB18/DeterminationOfCertifiedRelievingCapacities.pdf>
- **T8** NUREG/IA-0107, load rejection from 100 to 50 % at Vandellós II: <https://www.govinfo.gov/content/pkg/GOVPUB-Y3_N88-PURL-gpo74986/pdf/GOVPUB-Y3_N88-PURL-gpo74986.pdf>
- **T9** *Review of Transient Modeling of Steam Generator Units in Nuclear Power Plants*, Table II, which takes its figures from another report: <https://www.osti.gov/servlets/purl/6764585>
- **S1, S4, S15** as in [reference-plant.md](reference-plant.md#sources)
