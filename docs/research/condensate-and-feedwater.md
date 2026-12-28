# Condensate and feedwater

Research for M2.3 and open questions 2, 4, 6 and 9 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md), 27 December 2026.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. AP marks the Westinghouse two-loop design with passive safety of [F2], a different plant, used only for how a deaerator is built into a Westinghouse secondary side. Conversions are DER.

## Verdict

- **Chain:** hotwell → condensate pumps → deaerator level valve → deaerator → feed pumps → heater (stand-in) → feedwater control valve → steam generators. A small pump from the storage tank feeds them beside it.
- **Deaerator:** true to Sizewell B, but no size, pressure or trip value was found for it. All are (A).
- **Level:** the real level program rises with power while the water mass falls. So the level cannot be the mass alone. Making it mass against a load-dependent reference gives shrink and swell almost for free.
- **Feed pumps:** the sister plants drive them with steam turbines. Electric is proposed.
- **Feedwater temperature at low load** clashes with a warm deaerator: see section 3.

## 1. Pumps and valves

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Condensate pumps | 3, motor, 7,266 gpm (458 L/s) each, 1,285 ft (392 m); 2 carry full power | SNP | [F1] Table 10.1-1, §10.4.7.2.2 |
| Feed pumps | 2 × 67 %, turbine driven, 17,620 gpm (1,112 L/s), 2,387 ft (728 m) | SNP | [F1] |
| Heater drain pumps | 2, about a third of the feed pump suction flow | SNP, W4 | [F1], [F3] §7.2.2.3 |
| Start-up feed pump | 1, motor, 480 gpm (30 L/s), 1,820 ft (555 m), takes condensate, bypasses the low pressure heaters and main feed pumps | SNP | [F1] §10.4.7.2 |
| Control valves | per steam generator a main valve and a small bypass valve in parallel | SNP, W4 | [F1], [F3] |
| Low power | bypass valves by hand below about 20 to 25 %, then the main valves in automatic | SNP, W4 | [F1], [F3], [F4] |
| Feed pump speed | holds a pressure drop over the control valves, 45 to 195 psi (3 to 13 bar) from no load to full | W4 | [F4] §11.1.2.2 |

- Without heater drains in the model, the condensate pumps carry all the flow. 3 × 50 % (about 950 kg/s each) is what the AP design has [F2] (A).
- Both heads in series are about 1,100 m, about 90 to 100 bar with warm water (DER). That is enough above 76.3 bar.
- The start-up pump passes about 30 kg/s, about 2 % of full-load steam. At 10 % power 152 kg/s is needed (engine), so a main feed pump comes first.
- Sizewell B: "via the high pressure heaters" from the deaerators; pump count and drive not found [S1].

### Trips, for M2.4

| Trip | Value | Tag | Source |
|---|---|---|---|
| Feed pump: low suction pressure | 195 psig (14.5 bar) | W4 | [F3] §7.2.3.2 |
| Feed pump: its condensate pump trips | | W4 | [F3] |
| Feed pumps and turbine: steam generator level high | 69 % narrow range, also isolates feedwater | W4 | [F4] §11.1.3.1 |
| Feed pumps: all condensate pumps off | | SNP | [F1] |
| Scram and auxiliary feedwater: level low-low | 11.5 % | W4 | [F4] |
| Scram: steam flow above feed flow, with level at 25.5 % | 1.51 × 10⁶ lb/h | W4 | [F4] |

Deaerator level low has to trip the feed pumps (ASM): no source for a value.

## 2. Deaerator

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Sizewell B | feedwater system takes condensate from "the deaerators" | SZB | [S1] |
| Build | direct contact heater on a horizontal storage tank, one of the heaters in the train | AP | [F2] §7.2.3.7 |
| Level control | condensate valves hold the tank level; feed forward from feedwater flow | AP | [F2] |
| High level | dumps to the condenser | AP | [F2] |
| Heating at start-up | auxiliary steam, water above 200 °F (93 °C); also after a turbine trip | AP | [F2] |
| Pressure, HPR1000 | about 5.2 bar | search extract, page not opened | [F6] |
| Storage | at least 5 minutes of full load (CANDU); 416 to 580 m³ (VVER-1000) | search extracts, not opened | [F7] |

Proposed, all (A):

- **500 m³**, normal level 50 %. About 4 minutes of full load, 15 minutes at 30 % (DER).
- **Pressure is a result** of the water temperature, saturated. Heating comes from the stand-in heater, no steam is drawn from the steam generators.
- **Heated to 105 °C** (about 1.2 bar) at low load. At higher load it follows an extraction pressure, as the feedwater does, to about 165 °C (7 bar) at full load.

## 3. Heating

At the sister plants the condensate goes from about 49 to 182 °C in the low pressure heaters and to 227 °C in the high pressure ones (120, 360, 440 °F) [F3]. The model needs two steps only: deaerator, then one high pressure heater.

**Clash:** the curve of [ADR 0013](../adr/0013-free-steam-pressure-bypass-and-steam-valves.md) gives 59 °C at 1 % load and 122 °C at 10 %. A deaerator at 105 °C cannot feed water colder than itself. Either the feedwater is never colder than the deaerator (changes the bypass limit at low load and recorded runs), or the deaerator follows the curve down to cold, which leaves it without pressure or purpose at low load. The first is proposed.

The heating stays counted as heat from outside, split over the two heaters. The start-up pump from the storage tank would deliver 12 °C water, unheated.

## 4. Steam generator level

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Narrow range | the top 12 ft of a 48 ft wide range | W4 | [F4] §11.1.3.1 |
| Programmed level | 33 % at no load, rising to 44 % at 20 % power, then constant | W4 | [F4] §11.1.2.1 |
| Automatic control | three elements: level, steam flow, feed flow; level lagged, integral time 2 min | W4 | [F4] |
| Shrink and swell | a load rise first raises the level, a load drop lowers it | W4 | [F4] |
| Water mass against level | not found | | |

The engine holds 55 t per steam generator at no load and 45 t at full load (both A). If level were mass, it would fall with load, against the program.

Proposed (A): **level = programmed level + (mass − mass at this load) / 0.5 t per %.**

- At rest the level follows the program.
- More steam taken lowers the reference mass at once, so the level jumps up (swell), then falls if feedwater stays behind. A drop in load does the reverse (shrink). A short lag on the load keeps it from being a step.
- At no load: 0 % is 38.5 t, the low-low scram at 11.5 % is 44 t, the high trip at 69 % is 73 t. The "dry" session limit (13.75 t) lies far below.
- Manual control is workable: 10 kg/s of mismatch moves the four by 1 % in about 3 minutes (DER).

## 5. Auxiliary and start-up feedwater (question 6)

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Sizewell B | two motor driven and two turbine driven trains, two condensate storage tanks | SZB | [S1] |
| Westinghouse generic | two motor pumps of 440 gpm (28 L/s), one turbine pump of 880 gpm, from the storage tank | W4 | [F5] §5.7 |
| Start | level low-low, both main feed pumps lost | W4 | [F5] |
| Use at start-up | a start-up auxiliary pump typically feeds the steam generators early on | W4 | [F3] §7.2.4 |

Proposed: **one electric pump of 30 kg/s from the storage tank** (A), by hand in M2.3, starting by itself in M2.4. It covers heat-up, hot standby and decay heat after a lost feed pump.

## 6. Flooded hotwell (question 9)

No source on the consequence was found. From M2.3 reject needs a condensate pump ([condenser research](condenser-and-hotwell.md), section 4). Proposed: no physical consequence; the existing warning stays.

## Choices for the owner

1. **Level and shrink/swell** (before the tickets): the formula of section 4, or level as plain mass without program? Recommended: the formula. M2.4 then needs three-element control.
2. **Four steam generators stay one**, with one control valve? Recommended: yes, as now.
3. **Feed pumps: electric or steam turbine?** Recommended: electric, two of 50 % or more (A).
4. **Condensate pumps:** three of 50 %? Recommended: yes.
5. **Feed control:** one valve, or main plus bypass valve? Recommended: one, with a knob fine enough for low load.
6. **Feed pump speed control:** Recommended: none, fixed speed; the control valve does the work.
7. **Deaerator:** 500 m³, temperature as in section 2? Recommended: yes.
8. **Feedwater never colder than the deaerator?** Recommended: yes (section 3).
9. **Start-up pump in M2.3?** Recommended: yes (section 5).
10. **Presets:** which pumps run? Recommended: cold shutdown all off with a filled cold deaerator; hot standby on the start-up pump; 1 and 10 % on one condensate and one feed pump.

## Gaps

1. Sizewell B deaerator: size, pressure, count, trips. A paper on a Sizewell B based cycle (doi 10.1177/09576509231209003) could not be read on 27 December 2026: publisher refused, repository download failed.
2. Steam generator water mass against level.
3. Sizewell B feed, condensate and auxiliary pumps.
4. Pump curves, run-up times, minimum flows.

## How the sources were read

[F1] to [F5] came from the Internet Archive on 27 December 2026, turned into text; the named sections were read there, figures not seen. [F6] and [F7] are search results only.

## Sources

- **F1** Callaway final safety analysis report, chapter 10 (T1 of [steam-and-bypass.md](steam-and-bypass.md#sources))
- **F2** NRC manual §7.2, Condensate and Feedwater System, rev 0209: <https://www.nrc.gov/docs/ML1122/ML11221A149.pdf>
- **F3** NRC Westinghouse Technology Systems Manual §7.2: <https://www.nrc.gov/docs/ML1122/ML11223A246.pdf>
- **F4** Same, §11.1, Steam Generator Water Level Control: <https://www.nrc.gov/docs/ML1122/ML11223A293.pdf>
- **F5** Same, §5.7, Auxiliary Feedwater: <https://www.nrc.gov/docs/ML1122/ML11223A229.pdf>
- **F6** HPR1000 main feed pump trip analysis: <https://rdne.edpsciences.org/articles/rdne/full_html/2026/01/rdne20250019/rdne20250019.html>
- **F7** CANDU training text <https://canteach.candu.org/Content%20Library/19930205.pdf>; WWER-1000 deaerator sizing <https://www.osti.gov/etdeweb/biblio/5689835>
- **S1** as in [reference-plant.md](reference-plant.md#sources)
