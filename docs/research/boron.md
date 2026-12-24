# Boron injection, mixing and moderator data

Research for [issue 61](https://github.com/NarubyRiverlione/pwr-simulator/issues/61), 24 December 2026. It feeds [#11](https://github.com/NarubyRiverlione/pwr-simulator/issues/11) (borate and dilute) and #62 (recovery).

## Verdict

- **Sizewell B** data exists for one thing asked here: its **emergency boration system** (four tanks, started automatically when rods fail to insert). No Sizewell B injection rate, supply concentration, mixing time or moderator curve was found.
- **Supply:** boric acid at 7000 ppm (4 wt%) [B1], [B5].
- **For #11:** borate 30 gpm (1.9 L/s), dilute 80 gpm (5.0 L/s). At 825 ppm and hot that is about **+3.5 ppm/min (−42 pcm/min)** and **−1.2 ppm/min (+15 pcm/min)**. Using these two flows as normal rates is **assumed (A)**: 30 gpm is the least the boration path must deliver, and 80 gpm is the total flow of automatic makeup.
- **Mixing:** not published. Derived: a first-order lag of about 13 s with four pumps, 52 s with one, about 10 min on residual heat removal.
- **Moderator:** all five curves of the NRC figure (0, 500, 1000, 1500, 2000 ppm) are tabulated below. They agree with the 825 ppm values already in use.
- **12 pcm/ppm** (ADR 0010) holds up: no strong disagreement.

## How to read the values

Tags as in [reference-plant.md](reference-plant.md): **SZB** Sizewell B, **SNP** SNUPPS (Callaway, Wolf Creek), **W4** generic Westinghouse four-loop, **PWR** other PWR or general, **DER** derived here, **ASM** assumed. 1 gpm = 0.0631 L/s. Water at supply temperature is taken as 1 kg/L.

## 1. Injection rates

The plant borates and dilutes through the chemical and volume control system: the operator picks a mode, an amount and a flow rate, and the same volume leaves as letdown [B1] §4.1.3.2.

| Quantity | gpm | L/s | Tag | Source |
|---|---|---|---|---|
| Letdown, normal | 75 | 4.7 | W4, SNP | [B1] §4.1.2.4, [B7] |
| Letdown, maximum in the dilution analysis | 120 (150 also evaluated) | 7.6 | SNP | [B4] 15.4.6 |
| Automatic makeup: total flow of the blend | 80 | 5.0 | W4 | [B1] §4.1.3.2 |
| Dilute, normal | 80 | 5.0 | ASM | the operator selects it [B1] §4.1.3.2; taken equal to automatic makeup |
| Dilute, maximum with automatic rod control (letdown limits it) | 120 | 7.6 | SNP | [B4] |
| Dilute, two makeup water pumps, plant hot or cooling | 260 | 16.4 | SNP | [B4]. An accident assumption, not an operating rate |
| Dilute, cold shutdown, flow orifice | 150 | 9.5 | SNP | [B4] |
| Dilute through two charging pumps at pressure | 245 to 247 | 15.5 | SNP | [B4]. Accident assumption |
| Borate, minimum the flow path must deliver | 30 | 1.9 | SNP | [B5] 16.1 |
| Borate, normal | 10 | 0.6 | ASM | the operator selects it; no usual value found |
| Borate, maximum | **gap** | | | the boric acid transfer pump capacity was not found. 75 gpm appears in a search result for other plants only (not opened) |

[B1] also gives a 10 gpm blender limit for plants with 12 wt% acid, which carries the same boron as 30 gpm of 4 wt% (DER).

### Concentration and reactivity rates

Feed and bleed with perfect mixing (DER): `dC/dt = (q / M) × (C_supply − C)`, with `q` the mass flow and `M` the coolant mass without the pressurizer (202 t hot, 290 t cold, from reference-plant.md). After a mass `m` has gone in:

- borate: `C = 7000 − (7000 − C₀) × e^(−m/M)`
- dilute: `C = C₀ × e^(−m/M)`

At C = 825 ppm, with 12 pcm/ppm hot and 14.8 pcm/ppm at 50 °C (section 4):

| Rate | ppm/min hot | pcm/min hot | ppm/min cold | pcm/min cold |
|---|---|---|---|---|
| Borate 30 gpm | +3.47 | −42 | +2.42 | −36 |
| Borate 10 gpm | +1.16 | −14 | +0.81 | −12 |
| Dilute 80 gpm | −1.24 | +15 | −0.86 | +13 |
| Dilute 120 gpm | −1.86 | +22 | −1.29 | +19 |
| Dilute 260 gpm | −4.02 | +48 | −2.81 | +42 |

The borate rate hardly changes with C; the dilute rate is proportional to C. Hot, the balance of reference-plant.md makes the core critical with all rods in at about 475 ppm (DER: 825 − 4200/12). Getting there from 825 ppm takes about 112 t of water: 6 hours at 80 gpm.

## 2. Boric acid supply

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Boric acid tank concentration | about 7000 ppm (4 wt%) | W4 | [B1] §4.1.3.2 |
| Same, required range | 7000 to 7700 ppm | SNP | [B5] 16.1 |
| Sizewell B emergency boration tanks | 7000 ppm | SZB | [B8], [B9] |
| Refueling water storage tank (the other borated source) | at least 2350 ppm | SNP | [B5] |

Some plants use 12 wt% acid [B1]; this reference does not.

## 3. Mixing

Two different times. Do not merge them:

1. **Mixing lag**: how long after water enters the loop the concentration is the same everywhere. Set by loop flow. Seconds to minutes.
2. **Concentration change**: how fast the average moves. Set by injection rate over coolant mass (section 1). Hours.

No published mixing time was found (**gap**). Callaway's dilution analysis assumes the loop is well mixed with **one** reactor coolant pump, in all four loops, over an active volume of 8995 ft³ (255 m³); with all pumps it uses 9700 ft³ (275 m³) [B4]. Both leave out the pressurizer, so the pressurizer's own concentration need not be modelled.

Loop transit time (DER): volume 289 m³ (340 less 51 of pressurizer) over volume flow.

| Circulation | Flow | Transit, one pass | Suggested lag τ | 95 % mixed (3τ) |
|---|---|---|---|---|
| 4 pumps | 4 × 5.6 m³/s | 13 s | 13 s | 40 s |
| 3 pumps | | 17 s | 17 s | 52 s |
| 2 pumps | | 26 s | 26 s | 1.3 min |
| 1 pump | 5.6 m³/s | 52 s | 52 s | 2.6 min |
| Residual heat removal, 2 pumps | 2 × 3800 gpm (0.48 m³/s) | 10 min | 10 min | 30 min |
| Residual heat removal, 1 pump | 0.24 m³/s | 20 min | | |

- Reactor coolant pump flow: W4, [R10] in reference-plant.md. It takes each pump as a quarter of the flow, as the model does.
- Residual heat removal pump design flow 3800 gpm: SNP [B6] Table 5.4-8. Two pumps are in service during a normal cooldown [B3] §5.1.4.1.
- **τ = one transit is ASM.** A perfectly stirred tank would lag by the injection time only; a plug-flow loop would repeat the slug once per transit, smeared a little each pass. One transit time is a simple middle.
- There is also a pipe delay from the makeup valves to the loop, which the lag above leaves out. Callaway purges 100 ft³ of pipe from the refueling tank in 299 s at its cold shutdown flow [B4], so it is minutes, not seconds. Dilution through the volume control tank is slower again than straight to the charging pumps [B1] §4.1.3.2. Delay to use: **ASM**, none, or 1 to 5 minutes if the operator should feel it.

## 4. Moderator coefficient

Source: [B2] Fig. 2.1-8, digitised from the vector lines of the figure, not read by eye. The extraction error is about 0.1 pcm/°F. The figure is a training illustration without a stated core state: take **±0.5 pcm/°F (±1 pcm/K)**. Tag W4.

Each cell: **pcm/K** (pcm/°F).

| Coolant | 0 ppm | 500 ppm | 1000 ppm | 1500 ppm | 2000 ppm | 825 ppm (DER) |
|---|---|---|---|---|---|---|
| 22 °C (71 °F) | −1.7 (−1.0) | −0.9 (−0.5) | −0.3 (−0.2) | +1.3 (+0.7) | +2.5 (+1.4) | −0.5 |
| 50 °C (122 °F) | −3.2 (−1.8) | +0.5 (+0.3) | +1.6 (+0.9) | +3.9 (+2.2) | +6.5 (+3.6) | +1.2 |
| 100 °C (212 °F) | −5.9 (−3.3) | +1.1 (+0.6) | +3.9 (+2.1) | +6.8 (+3.8) | +10.5 (+5.8) | +2.9 |
| 150 °C (302 °F) | −10.0 (−5.6) | −0.4 (−0.2) | +4.4 (+2.5) | +7.8 (+4.3) | +13.0 (+7.2) | +2.7 |
| 200 °C (392 °F) | −16.9 (−9.4) | −4.4 (−2.4) | +2.6 (+1.4) | +7.0 (+3.9) | +14.4 (+8.0) | +0.1 |
| 250 °C (482 °F) | −26.8 (−14.9) | −12.1 (−6.7) | −3.0 (−1.7) | +4.3 (+2.4) | +14.5 (+8.0) | −6.2 |
| 270 °C (518 °F) | −34.7 (−19.3) | −17.0 (−9.5) | −7.0 (−3.9) | +2.4 (+1.4) | +14.0 (+7.8) | −10.5 |
| 280 °C (536 °F) | −39.7 (−22.0) | −20.2 (−11.2) | −9.5 (−5.3) | +1.2 (+0.7) | +13.6 (+7.5) | −13.3 |
| 292 °C (558 °F) | −46.9 (−26.0) | −25.2 (−14.0) | −13.3 (−7.4) | −0.5 (−0.3) | +12.9 (+7.1) | −17.4 |
| 300 °C (572 °F) | −52.7 (−29.3) | −29.7 (−16.5) | −16.3 (−9.0) | −1.9 (−1.0) | +12.3 (+6.8) | −21.0 |
| 315 °C (599 °F), **ASM** | −63 (−35) | −37 (−20) | −21 (−12) | −4 (−2) | +11 (+6) | −27 |

- The curves stop between 301 and 307 °C (573 to 585 °F). The 315 °C row is extrapolated on the slope of 280 to 300 °C.
- Between curves, interpolate linearly in ppm.
- **Highest concentration covered: 2000 ppm.** Above it, keep the 2000 ppm curve (ASM): the model should not extrapolate. An endless 7000 ppm supply lets the operator get there.
- The same manual says the coefficient is positive above about 1400 ppm [B2] §2.1.6.2. That fits the figure: at 292 °C it crosses zero near 1500 ppm.
- Another point: a Westinghouse plant book puts a first core with no burnable absorber at about 1700 ppm and +7 pcm/°F, temperature not stated [B7]. The figure gives less than that at 292 °C (about +3).

### Check against the values in use

| Temperature | reference-plant.md, read by eye | Digitised |
|---|---|---|
| 122 °F | +0.8 pcm/°F | +0.7 |
| 300 °F | +1.6 | +1.5 |
| 450 °F | −1.8 | −1.9 |
| 557 °F | −9.5 | −9.6 |

The engine's 825 ppm points (50, 149, 232, 292 °C) need no change.

### What a ppm is worth away from 292 °C

With 12 pcm/ppm at 292 °C and the curves above (DER), in pcm/ppm:

| Coolant | 0–500 ppm | 500–1000 | 1000–1500 | 1500–2000 |
|---|---|---|---|---|
| 50 °C | 17.3 | 14.8 | 14.4 | 15.2 |
| 100 °C | 16.8 | 14.6 | 14.1 | 14.9 |
| 200 °C | 14.9 | 13.7 | 13.4 | 13.9 |
| 292 °C | 12 | 12 | 12 | 12 |

Cold water is denser, so each ppm puts more boron in the core.

## 5. Emergency boration

### Sizewell B

It has a separate **Emergency Boration System (EBS)**, a diverse way to shut down besides the rods [B8], [B9], [B10].

| Point | Value | Source |
|---|---|---|
| Layout | four tanks, one across each reactor coolant pump, fast isolation valves on inlet and outlet | [B8] |
| Tank | 3 m³ each at 7000 ppm | [B9] |
| Start | automatic: two or more control rods have not entered the core, 5 s after a trip signal | [B8] |
| Drive | the reactor coolant pump head pushes the acid into the loop; pump inertia is enough while the pumps run down | [B8] |
| Pressure | stands at containment temperature and ambient pressure; works at full reactor pressure (158 bar) | [B8] |
| Purpose | shut down, and able to hold down for longer | [B10] §1.3.1 |
| Boron added, all four tanks | about +360 ppm, −4300 pcm hot, from 825 ppm | DER |

How it differs:

- **From safety injection:** safety injection is the emergency core cooling system, with high and low head pumps and accumulators, against loss of coolant [B10] §1.3.2. The EBS has no pump of its own and acts only on failed shutdown.
- **From normal boration:** normal boration uses the chemical and volume control system for slow trim; the EBS is a one-shot discharge of four tanks.
- Sizewell B also has an **emergency charging system** that injects borated water to the pump seals and makes up coolant, independent of all AC power [B10] p. 31. It is not the EBS.

**Gaps for Sizewell B:** whether the operator can start the EBS by hand, how long the tanks take to empty, how it is reset and refilled, and the details of its normal boration and safety injection.

### US plants, for comparison only

No separate system. The operator opens an emergency boration valve and starts a boric acid transfer pump, which feeds the charging pumps; the charging pump flow sets the delivery [B1] §4.1.3.2, [B5]. It is used when shutdown margin is in doubt: failure to scram, more than one stuck rod, low boron in shutdown [B1].

For the model, a scram that always puts every rod in never meets the Sizewell B start condition.

## 6. Tanks and evaporator, for #62

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Boric acid tanks | 2, each 24,228 gal (92 m³) | W4 | [B1] |
| Contents required while operating | at least 17,658 gal (67 m³) at 7000 ppm | SNP | [B5] |
| Primary water storage tank | 203,000 gal (768 m³) | W4 | [B1] |
| Recycle holdup tanks | 2; source volume 44,800 gal each, stated to be 80 % of usable, so about 56,000 gal (212 m³) | SNP | [B7a] Table 11.1-6 |
| Evaporator concentrate | about 4 wt% boric acid, back to the acid tanks | W4 | [B1] §4.1.2.6 |
| Evaporator distillate | to the primary water tank | W4 | same |
| Evaporator average duty | about 10 gpm per unit, under 2 gpm with thermal regeneration | W4 | [B7] ch. 4.2 |
| Evaporator rated capacity | **gap** | | |

## Gaps

1. Every Sizewell B value except the EBS and the emergency charging system.
2. Boric acid transfer pump capacity, so the maximum borate rate.
3. A usual borate flow rate.
4. Mixing time and pipe delay.
5. Moderator curves above 2000 ppm and above about 300 °C.
6. Core state (burnup, rods) behind Fig. 2.1-8.
7. Evaporator rated capacity.

## Conflicts with current decisions

None strong.

- **12 pcm/ppm (ADR 0010):** agrees. BEAVRS gives 11 to 14. Callaway's full-power analysis, 1.6 pcm/s at 247 gpm and 1800 ppm in 9700 ft³ [B4], works out at about 11 (DER).
- **Cold worth:** the moderator term makes a ppm worth about 15 pcm at 50 °C. This follows from ADR 0010 and is not a conflict.
- **825 ppm is low for a fresh core.** Callaway's analysis takes up to 1800 ppm critical at power and 1390 ppm critical cold with all rods but one in [B4]. The model's core behaves like one well into its cycle. This affects no decision, but plant numbers for concentrations will look different.

## Sources

Opened and read unless noted. nrc.gov refused automated requests after the first file, so [B2] to [B6] and [B7a] are the copies of the NRC files held by the Internet Archive (`web.archive.org/web/2025id_/<address>`). The archive's copies of the Callaway FSAR files are cut off at 1 MiB; the text used was recovered from the part held.

- **B1** NRC Westinghouse manual §4.1, Chemical and Volume Control System: <https://www.nrc.gov/docs/ML1122/ML11223A214.pdf>
- **B2** Manual §2.1, Reactor Physics Review: <https://www.nrc.gov/docs/ML1122/ML11223A207.pdf>
- **B3** Manual §5.1, Residual Heat Removal: <https://www.nrc.gov/docs/ML1122/ML11223A219.pdf>
- **B4** Callaway FSAR chapter 15, §15.4.6 (Rev. OL-22): <https://www.nrc.gov/docs/ML2119/ML21193A202.pdf>
- **B5** Callaway FSAR chapter 16, §16.1 Boration Systems: <https://www.nrc.gov/docs/ML2119/ML21193A203.pdf>
- **B6** Callaway FSAR chapter 5, §5.4.7: <https://www.nrc.gov/docs/ML2119/ML21193A189.pdf>
- **B7** Westinghouse, *The Westinghouse Pressurized Water Reactor Nuclear Power Plant*, 1984: <https://www.xylenepower.com/the_westinghouse_pressurized_water_react.pdf>
- **B7a** Callaway FSAR chapter 11: <https://www.nrc.gov/docs/ML2119/ML21193A194.pdf>
- **B8** N E Buttery, *Physics and nuclear power*, J. Phys.: Conf. Ser. 105 012007, 2008: <https://iopscience.iop.org/article/10.1088/1742-6596/105/1/012007/pdf>
- **B9** IAEA-TECDOC-1281, *Natural circulation data and methods*: <https://www-pub.iaea.org/MTCD/publications/PDF/te_1281_prn.pdf>
- **B10** EDF Energy, *EU Stress Test, Sizewell B* (S1 in reference-plant.md): <https://www.edfenergy.com/sites/default/files/jer-srt-stt-pub-fin-007_szb_stress_test_v1.1.pdf>

Not obtained: a Sizewell B safety report, and the chemical and volume control chapters of the Callaway and Wolf Creek FSARs (the archived Wolf Creek chapter 9 stops in its contents pages).
