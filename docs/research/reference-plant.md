# Reference plant and its core constants

Research for [issue 2](https://github.com/NarubyRiverlione/pwr-simulator/issues/2), 22 December 2026.

## Verdict

**Use Sizewell B.** The French 900 MWe fallback is not needed (it was not researched).

Public data specific to Sizewell B is thin: layout, pressure, temperatures, pumps and steam generators, rod count. The model can still be built because Sizewell B is based on the Westinghouse SNUPPS design (Callaway, Wolf Creek), and a UK report states that the Wolf Creek nuclear steam supply system is "essentially the same as Sizewell 'B'" [S3]. So the reference is **Sizewell B, with gaps filled from SNUPPS and generic Westinghouse four-loop data**. Reactivity data (rod worths, temperature coefficient) comes from the BEAVRS benchmark, a different 193-assembly four-loop core [S9].

It is a believable plant, not a replica of Sizewell B's safety case.

## How to read the values

| Tag | Meaning |
|---|---|
| SZB | Sizewell B |
| SNP | SNUPPS sister plant (Callaway, Wolf Creek) |
| W4 | Generic Westinghouse four-loop (NRC training manual or benchmark) |
| PWR | Another PWR or general physics |
| DER | Derived here from the cited figures |
| ASM | Assumed. No source found or read. Replace or tune |

SI values are converted here. Pressures are absolute in bar.

## 1. Plant

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Core thermal power | 3411 MWt | SZB/SNP | [S4], [S8]; Sizewell figure also in an IET abstract (search result only, not opened) |
| Rating including pump heat | 3425 MWt | SNP | [S3]. The 14 MW difference is taken to be net pump heat (inference). The NRC table lists Callaway's *core* as 3425 [S8] |
| Loops, each with one pump and one steam generator | 4 | SZB | [S1] §1.3 |
| Fuel assemblies | 193, 17×17 | SZB | [S2]; [S8] Table 4.5-2 |
| Active height | 3.66 m | PWR | [S9] |
| Rod cluster control assemblies | 53 | SZB | [S1] §1.3.1 |

## 2. Primary loop

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Working pressure | 155 bar (2235 psig) | SZB | [S1], [S14] |
| Cold / hot leg at full power | about 290 / 325 °C | SZB | [S5] |
| Same, SNUPPS simulator | 292.5 / 325.8 °C (558.5 / 618.4 °F) | SNP | [S4] Table 3 |
| Average temperature, full power | 309 °C | DER | from [S4] |
| Average temperature, no load | 291.7 °C (557 °F) | SNP | Callaway [S15] |
| Core plus bypass flow | about 17,200 kg/s (9499 lb/s per loop) | SNP | [S4] Table 3, read as per loop. BEAVRS gives 17,080 kg/s with 5 % bypass [S9]. [S5] says "20 tons per second", a round journalistic figure |
| Pump capacity | 88,500 gpm (5.6 m³/s) each, 1200 rpm | W4 | [S10] Table 3.2-8 |
| Pump motor input | 6.0 MW cold, 4.54 MW hot, each | W4 | [S10] Table 3.2-9 |
| Pump coastdown | flywheel extends it by 22 to 30 s | W4 | [S10] §3.2 |
| Flow after pump trip | first-order, half flow in about 10 s | ASM | tune |
| Total coolant volume, pressurizer included | about 340 m³ (12,000 ft³) | DER | [S16] §17.2: 30,000 US gal is about one third of the volume |
| Coolant mass, hot | about 220 t (202 t loops, 18 t pressurizer water) | DER | volume above, approximate water densities |
| Coolant mass, cold, pressurizer excluded | about 290 t | DER | same |

Use IAPWS-IF97 (or a fit of it) for water and steam properties.

## 3. Fuel and heat transfer

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Uranium loading | 81.8 t | PWR | BEAVRS cycle 1 [S9] |
| UO₂ mass | 92.8 t | DER | 81.8 / 0.8815 |
| Cladding (Zircaloy) mass | about 19 t | DER | pin radii 0.400/0.457 cm [S9], 6.56 g/cm³ |
| cp UO₂ [J/kg·K], T in K | 162.3 + 0.3038 T − 2.391e-4 T² + 6.404e-8 T³ | PWR | [S12] §3.3 |
| cp Zircaloy | 252.54 + 0.11474 T | PWR | [S12] §3.3 |
| Fuel heat capacity (UO₂ + clad) | about 33 MJ/K | DER | |
| Fuel temperature rise, 0 to 100 % power | about 555 K (1000 °F) at start of life. The source says the effective (Doppler) temperature is lower than the average | W4 | [S13] §2.1.6.1 |
| Fuel-to-coolant conductance, lumped | about 6.3 MW/K (time constant about 5 s) | DER | 3411 MW over (fuel about 848 °C − coolant 309 °C) |

## 4. Neutron kinetics

Six delayed groups, start of cycle 1, β = 0.76 % (NEACRP PWR benchmark [S11] Table 2.2, tag PWR; read from a scan):

| Group | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Decay constant λ (1/s) | 0.0128 | 0.0318 | 0.1190 | 0.3181 | 1.4027 | 3.9286 |
| Share of β (sum 1) | 0.034 | 0.200 | 0.183 | 0.404 | 0.145 | 0.034 |

- End of cycle for comparison: β = 0.5211 % [S12] Table 2.3.1.
- Prompt neutron generation time: **2e-5 s (ASM)**. [S13] only gives an order of magnitude (about 1e-4 s lifetime).

## 5. Reactivity

### Temperature feedback

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Doppler coefficient, start of life | −1.75 pcm/°F at 570 °F to −1.26 at 1750 °F (−3.2 to −2.3 pcm/K) | W4 | [S13] Fig. 2.1-5 (read off graph) |
| Doppler-only power defect, 0 to 100 % | about −1200 pcm | W4 | [S13] Fig. 2.1-7 |
| Moderator coefficient at 1000 ppm boron | about 0 pcm/°F at 70 °F, +2.5 at 300 °F, −6.5 at 557 °F | W4 | [S13] Fig. 2.1-8 (read off graph) |
| Moderator coefficient at 0 ppm | about −1 cold to −30 at 570 °F | W4 | same |
| *Isothermal* coefficient, hot zero power, all rods out, 975 ppm | −1.75 pcm/°F (−3.2 pcm/K) | PWR | BEAVRS measured [S9] Table 22 |
| Same, bank D in / banks C and D in | −2.75 / −8.01 pcm/°F | PWR | same |

**Do not add Doppler to the BEAVRS isothermal values**: they already include it.

The two sources disagree at hot zero power: the generic curve at 1000 ppm plus Doppler gives about −8 pcm/°F, the measurement at 975 ppm −1.75. Suggestion: use the generic curves, at the boron level chosen below, because only they give the change with temperature that heat-up needs and they give clear feedback. Treat BEAVRS as a check and accept that the model is stronger than that core at hot zero power. This is a choice for the physics ticket.

### Rod banks

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Control bank worths D / C / B / A, inserted in sequence | 788 / 1203 / 1171 / 548 pcm (sum 3710) | PWR | BEAVRS cycle 1 measured [S9] Table 22 |
| Shutdown banks | 2332 pcm for the three measured (SE, SD, SC) | PWR | same. Two more banks were not measured in cycle 1 |
| Total used in the model | about 6000 pcm (3700 control, 2300 shutdown) | DER | a low, safe-side figure |
| All nine banks, cycle 2 (another core state) | 4733 pcm | PWR | [S9] Table 23 |
| Bank travel | 228 steps of 5/8 in (1.59 cm) | PWR, W4 | [S9], [S17] |
| Withdrawal order; insertion is the reverse | A, B, C, D | W4 | [S17] §8.1.5 |
| Overlap | 100 steps (BEAVRS uses about 115) | W4 | [S17]. Use 100 |
| Speed, manual | 48 steps/min (adjustable 8 to 72); shutdown banks 64 | W4 | [S17] §8.1.4 |
| Integral worth against position | S-shaped curve | W4 | [S13] Fig. 2.1-20 |
| Rod drop time at scram | 2.4 s | ASM | |

BEAVRS has 57 clusters and Sizewell B 53, so these worths are proxies.

### Boron (not in the MVP, but it sets the balance)

BEAVRS is critical with all rods out at **975 ppm** at hot zero power [S9]. Its step-by-step data gives 11 to 14 pcm per ppm (DER), so boron holds down roughly 10,500 to 13,500 pcm, about **twice the worth of the rod banks**. Without boron in the model and without a replacement term, the rods could not shut the reactor down.

So the "fixed core value" of ADR 0003 must stand for a **fixed boron concentration**, and the moderator curve must match it, not the 0 ppm curve.

**It must be sized for full power.** Going from hot zero to full power costs:

| Part of the power defect | pcm | From |
|---|---|---|
| Doppler | about −1200 (−1450 if the coefficient of Fig. 2.1-5 is applied to the 555 K rise) | [S13] Fig. 2.1-7 |
| Moderator, coolant average 557 → 588 °F | about −350 (−500 up to 599 °F, with constant steam pressure) | DER from Fig. 2.1-8 at 825 ppm |
| Total | about −1550 to −1700 | |

[S13] Fig. 2.1-10 gives a *total* defect of about −1200 pcm at start of life, at a boron level where the moderator adds little. Calibrate Doppler to the defect curve (−1200), not to the coefficient curve: the two figures do not agree exactly.

So take a **fixed excess of +1800 pcm** (ASM, a tuning choice), which is about **825 ppm** of boron (DER: 975 ppm less 1800 pcm at 11 to 14 pcm/ppm). Interpolate the moderator curve between the 500 and 1000 ppm lines: at 825 ppm it is about +0.8 pcm/°F at 122 °F, +1.6 at 300 °F, −1.8 at 450 °F and −9.5 at 557 °F.

Balance, with zero defined as hot (292 °C), zero power, all rods out, no fixed term:

| State | Fixed excess | Temperature and power effect | Rods | Net (DER, approximate) |
|---|---|---|---|---|
| Full power | +1800 | about −1550 | bank D about one third in, −250 | 0 |
| Critical preset, 292 °C | +1800 | 0 | bank D in, bank C mostly in, −1800 | 0 |
| Hot standby, 292 °C | +1800 | 0 | all in, −6000 | about −4200 pcm |
| Cold shutdown, 50 °C | +1800 | about +1050 (moderator about +300, Doppler about +750) | all in, −6000 | about −3150 pcm |

The moderator coefficient is positive below about 390 °F at this concentration, as in real plants with boron; [S16] §17.1 says startup is therefore done near working temperature. This balance leaves out xenon, as the MVP does.

## 6. Decay heat

After a long run at full power, 3000 MWt example ([S18] Table 6.3, tag PWR):

| Time after shutdown | 1 s | 1 min | 1 h | 8 h | 1 day | 1 week | 1 month |
|---|---|---|---|---|---|---|---|
| Fraction of full power | 6.2 % | 3.6 % | 1.3 % | 0.6 % | 0.4 % | 0.2 % | 0.1 % |

Fit a few exponential groups to this table, so that decay heat follows the power history. The ANS-5.1 group constants were not obtained.

## 7. Pressurizer

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Volume | 51.0 m³ (1800 ft³), about 60 % water at full power | W4 | [S10] §3.2 |
| Heaters | 1794 kW: 414 kW proportional, 1380 kW backup, 78 elements | W4 | [S10]. Sizewell B also has 78 elements [S5] |
| Spray, maximum | 840 gpm (53 L/s), two valves | W4 | [S10] |
| Proportional heaters full / off | 154.1 / 156.1 bar (2220 / 2250 psig) | W4 | [S14] §10.2 |
| Backup heaters on / off | 153.4 / 153.9 bar (2210 / 2217 psig) | W4 | same |
| Spray starts / fully open | 156.8 / 160.3 bar (2260 / 2310 psig) | W4 | same |
| Power-operated relief valves | 2 × 26 kg/s (210,000 lb/h), open at 162.0 bar (2335 psig) | W4 | [S10] Table 3.2-5, [S14] |
| Safety valves | 3 × 53 kg/s (420,000 lb/h), 172.4 bar (2485 psig) | W4 | [S10] Table 3.2-4 |

The relief arrangement is the US one. Sizewell B's own valve type and setpoints were not found and may differ.

## 8. Steam generators

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Type | Westinghouse Model F. Wolf Creek's and Sizewell B's are "essentially identical for simulation purposes" | SZB | [S3] §4 |
| Tubes, heat transfer area | 5626, about 5110 m² (55,000 ft²) each | SNP | [S7] |
| Steam pressure, full load | 70 bar (1019 psia), saturation about 286 °C | SNP | [S4] Table 3 |
| Steam pressure, no load | 76 bar (1092 psig), 291.7 °C | SNP | [S15] |
| Conductance on (average coolant − saturation), all four | about 150 MW/K | DER | 3425 MW / 23 K |
| Secondary water per steam generator | 45 t at full load, more at no load | ASM | the trend is in [S10]; no mass found |

Table 3.2-7 of [S10] (3388 tubes, 895 psig) is a different model; do not use it here.

Steam safety valves, five steps, each for the four steam lines together ([condenser and hotwell research](condenser-and-hotwell.md), section 8: Callaway safety analysis report §10.4.4 and Table 10.3-2, tag SNP). Each flow is rated at 3 % above the setting, taken on the gauge pressure.

| Step | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Setting (psig) | 1185 | 1197 | 1210 | 1222 | 1234 |
| Setting (bar) | 82.7 | 83.5 | 84.4 | 85.3 | 86.1 |
| Rated at (bar) | 85.2 | 86.0 | 86.9 | 87.8 | 88.6 |
| Flow (kg/s) | 405 | 416 | 427 | 441 | 454 |

## 9. Scram setpoints

From [S6] Table 12.2-1 (W4, read from a scan):

| Signal | Setpoint | Blocked or active |
|---|---|---|
| Source range flux | 1e5 counts/s | blocked by operator once the intermediate range reads above 1e-10 A |
| Intermediate range flux | current equal to 25 % power | blocked by operator above 10 % |
| Power range flux, low | 25 % | blocked by operator above 10 % |
| Power range flux, high | 109 % | always |
| Flux rate | ±5 % with 2 s time constant | always |
| Pressurizer pressure low | 129.6 bar (1865 psig) | off below 10 % power |
| Pressurizer pressure high | 165.5 bar (2385 psig) | always |
| Pressurizer level high | 92 % | off below 10 % power |
| Coolant flow low | below 90 % | one loop: above 39 % power; two or more: above 10 % |
| Steam generator level low-low | 11.5 % | always |

The temperature-difference trips (overtemperature and overpower ΔT) are left out of this table. The simulator has an overpower ΔT scram of its own (ADR 0007): at 109 % of ΔT at full power and full flow (**ASM**), with a warning at 103 % (**ASM**), always active. A real setpoint varies with coolant temperature; this one is fixed. The overtemperature ΔT trip is not modelled. Source range count rate at shutdown (source strength, detector efficiency): **ASM**, pick 10 to 100 counts/s.

## 10. Heat-up, pumps and residual heat removal

From the NRC plant operations chapter [S16] (W4, read from a scan):

- Cold shutdown: about 49 °C (120 °F) and 4 to 8 bar, pressurizer full of water. Its appendix gives a variant with a steam bubble already at 160 °C.
- Pumps need pressure before they can start: 23 to 30 bar (325 to 425 psig).
- Residual heat removal **stays in service while pressure is raised** to that level. Its pumps stop after the reactor coolant pumps have started, and it is isolated before 30 bar (425 psig) and 177 °C (350 °F).
- The steam bubble is drawn at about 28 bar, coolant 120 to 150 °C.
- Heaters and spray go to automatic at 155 bar. Heat-up limit: 56 K/h (100 °F/h).

Heat-up time with pump heat only (DER, rough): about 14 MW into about 2.9 GJ/K (coolant 1.3, steam generator water 0.9, metal 0.7 **ASM**) gives about 17 K/h, or **about 14 hours** from 50 to 292 °C. Decay heat would shorten it.

## Gaps

1. Steam generator secondary water mass.
2. Heat capacity of the primary metal.
3. Flow coastdown curve, rod drop time, prompt neutron generation time.
4. Neutron source strength and count rates.
5. Decay heat group constants.
6. Residual heat removal capacity.
7. Sizewell B's own scram and relief setpoints.

## Conflicts with current decisions

- **Residual heat removal and pressurising.** The plan is that it is turned off before pressurising can start. In [S16] pressure is first raised to 23 to 30 bar with it still running, and it is off before 30 bar. A rule "off before pressure goes above about 30 bar" would match.
- **Constant steam pressure (ADR 0003).** Real steam pressure falls from no load to full load: about 10 bar (150 psi) in the generic manual [S10], about 6 bar for SNUPPS (76 to 70 bar, [S15] and [S4]). Held at the no-load 76 bar, full-power coolant average is about 315 °C instead of 309 °C. Either accept that or let the pressure fall linearly with power from 76 to 70 bar.
- **Cold shutdown pumps and pressure.** Pumps cannot start at cold shutdown pressure in the real plant; the model needs a pressure condition for starting them, or has to leave it out knowingly.

## Sources

Opened and read unless the text says otherwise. S10, S13, S14, S16, S17 and S6 are NRC Technical Training Center manuals.

- **S1** EDF Energy, *EU Stress Test, Sizewell B*, rev 001: <https://www.edfenergy.com/sites/default/files/jer-srt-stt-pub-fin-007_szb_stress_test_v1.1.pdf>
- **S2** EDF, *Spent fuel* leaflet: <https://www.edfenergy.com/sites/default/files/storing_spent_fuel_leaflet.pdf>
- **S3** NUREG/IA-0113, assessment of RELAP5 steam generator modelling with Wolf Creek tests: <https://www.govinfo.gov/content/pkg/GOVPUB-Y3_N88-PURL-gpo74778/pdf/GOVPUB-Y3_N88-PURL-gpo74778.pdf>
- **S4** NUREG/CR-5557, RELAP5 analysis of SNUPPS: <https://www.osti.gov/servlets/purl/6980402>
- **S5** Nuclear Engineering International, *Sizewell B under pressure*, 2011 (trade press, not primary; its "155 MPa" is a unit error for 155 bar): <https://www.neimagazine.com/advanced-reactorsfusion/sizewell-b-under-pressure/>
- **S6** Manual chapter 12, Reactor Protection System: <https://www.nrc.gov/docs/ML0230/ML023040073.pdf>
- **S7** EPRI NP-1719, Model F steam generator thermal-hydraulics: <https://www.osti.gov/servlets/purl/6576598>
- **S8** NRC, comparison of Westinghouse PWR designs, Table 4.5-2 (bound in the same file as S16)
- **S9** MIT BEAVRS benchmark, rev 2.0.2: <https://bpb-us-e1.wpmucdn.com/sites.mit.edu/dist/9/643/files/2024/07/BEAVRS_2.0.2_spec.pdf>
- **S10** Manual §3.2, Reactor Coolant System: <https://www.nrc.gov/docs/ML1122/ML11223A213.pdf>
- **S11** NEACRP-L-335, 3-D LWR core transient benchmark: <https://www.oecd-nea.org/upload/docs/application/pdf/2020-01/neacrp-l-1991-335.pdf>
- **S12** NEA/NSC/DOC(99)8, PWR main steam line break benchmark: <https://www.oecd-nea.org/upload/docs/application/pdf/2019-12/nsc-doc99-8.pdf>
- **S13** Manual §2.1, Reactor Physics Review: <https://www.nrc.gov/docs/ML1122/ML11223A207.pdf>
- **S14** Manual §10.2, Pressurizer Pressure Control: <https://www.nrc.gov/docs/ML1122/ML11223A287.pdf>
- **S15** Account of the October 2003 Callaway shutdown, NRC ADAMS ML16011A519: <https://www.nrc.gov/docs/ML1601/ML16011A519.pdf>
- **S16** Manual chapter 17, Plant Operations: <https://www.nrc.gov/docs/ML0230/ML023040268.pdf>
- **S17** Manual §8.1, Rod Control System: <https://www.nrc.gov/docs/ML1122/ML11223A252.pdf>
- **S18** IAEA training course, Module 1, *Nuclear physics and reactor theory*: <https://gnssn.iaea.org/main/bptc/BPTC%20Module%20Documents/Module01%20Nuclear%20physics%20and%20reactor%20theory.pdf>
