# Condenser and hotwell

Research for M2.2 and open questions 4 and 5 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md), 26 December 2026.

## Verdict

- **Cooling water: 51.5 m³/s of seawater**, a Sizewell B figure. The sea there is 5 °C in February and 19 °C in August, 12 °C on average.
- **The bypass is blocked at 169 mbar (5.0 inHg absolute)**, the value of the sister plant Wolf Creek. At least one cooling water pump must also run.
- **Vacuum from cold: electric vacuum pumps, and no steam ejectors** (decided). The sister plants have three such pumps, so there is no deadlock (question 5). About 50 minutes brings the condenser below 169 mbar.
- **Hotwell: 600 m³**, with makeup from and reject to a condensate storage tank, both on level.
- **The condenser is hard to overload.** The whole bypass gives only about 35 to 50 mbar. Vacuum is lost when the cooling water stops, within minutes, or when air gets in, over hours.
- **Sizewell B has deaerators** (question 4), named in EDF's own description. That is for M2.3.
- **Point to watch:** the bypass sends more heat to the condenser than the reactor makes, up to about 510 MW more. That is the heat of the automatic feedwater, which has no source in the model until the stand-in heater of M2.3.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, PWR, DER, ASM. Pressures are absolute; 1 inHg is 33.9 mbar. US documents often give *vacuum* instead, which counts down from the atmosphere: 25 inHg of vacuum is about 167 mbar absolute.

## 1. Cooling water

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Flow | about 51.5 m³/s, once through, from the sea | SZB | [C1] §1 |
| Sea temperature, mean 1967 to 2012 | Jan 5.9, Feb 5.4, Mar 6.1, Apr 8.5, May 11.5, Jun 15.1, Jul 18.0, Aug 19.0, Sep 17.7, Oct 14.8, Nov 11.3, Dec 7.8 °C | SZB | [C2], measured at the power station |
| Mean over the year | 11.8 °C | DER | from [C2] |
| Design maximum | 26 °C, a limit for the condenser vacuum: above it power is reduced or the reactor tripped | SZB | [S1] |
| Temperature rise at full power | about 10.5 K | DER | 2230 MW into 51.5 m³/s |
| Number of pumps | not found for SZB; 3 at Wolf Creek | SNP | [T2] Table 10.4-3 |
| Flow, Wolf Creek / Callaway | 31.5 / 33.4 m³/s, with a rise of 17.5 / 16.7 K | SNP | [T2], [T1] Table 10.4-1 |
| Flow, Seabrook (four loops, seawater) | 25.2 m³/s, rise 21 K | W4 | [C3] §10.4.1 |
| Control of the flow | none, except by stopping a pump | W4 | [C3] |
| Pump trip | opens the vacuum breakers, against water hammer | W4 | [C3] §10.4.5 |

The figure of [C1] stands in a comparison with Sizewell C. It does not say whether it includes the service water.

## 2. Condenser

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Build | three shells at rising pressure, cooling water through them in series | SNP | [T1], [T2] |
| Design duty | 2306 MW | SNP | 7.8696 × 10⁹ Btu/h, both |
| Shell pressures with water of 26.7 °C | 79 / 98 / 123 mbar | SNP | [T2]: 2.34 / 2.89 / 3.64 inHg |
| Surface | 83,600 m² | SNP | [T2]: 900,000 ft² |
| Steam condensed | 1000 kg/s; the rest goes to the feedwater heaters | SNP | 7,940,886 lb/h, both |
| Conductance (UA) | 239 MW/K, or 2860 W/m²K | DER | from [T2], with the duty equal over the shells (ASM) |
| Bypass steam it takes | 40 % of "valve wide open" flow | SNP | [T1] §10.4.1.1.2 |
| Pressure with that bypass | at most 169 mbar; heat 2095 MW | W4 | [C3] |
| Sizewell B | "main condensers", in the plural; no figures found | SZB | [S1] |

### What pressure follows

The usual model: heat = ε × C × (steam temperature − sea temperature), with ε = 1 − exp(−UA / C) and C = 211 MW/K for 51.5 m³/s. UA goes with the square root of the flow, as in the steamboiler research on condenser heat transfer, which took it from the HEI method. The steam temperature gives the pressure. All values are DER, without air:

| Bypass steam | Heat | Sea 12 °C | Sea 19 °C |
|---|---|---|---|
| 152 kg/s (10 % power) | 0.41 GW | 17 mbar | 26 mbar |
| 497 kg/s (30 % power) | 1.3 GW | 25 mbar | 38 mbar |
| 760 kg/s (fully open) | 2.0 GW | 34 mbar | 50 mbar |

With fewer pumps, sea 12 °C / 19 °C in mbar:

| Part of the cooling water flow | 152 kg/s | 497 kg/s | 760 kg/s |
|---|---|---|---|
| three quarters | 18 / 27 | 29 / 43 | 41 / 60 |
| half | 19 / 29 | 37 / 54 | 58 / 83 |
| one quarter | 24 / 37 | 71 / 101 | 141 / 193 |

So one pump of four is enough up to about 30 % power, and only a fully open bypass on a summer sea passes the block at 169 mbar. **The condenser alone gives the operator little to do.** The tasks are to pull and hold the vacuum, and to react when the cooling water is lost.

A pressure below the vapour pressure of the sea water is not possible: 14 mbar at 12 °C, 22 mbar at 19 °C.

## 3. Vacuum

### Limits

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Alarm, condenser pressure high | about 169 mbar (5 inHg) | SNP | Wolf Creek [T2] §10.4.1.5 |
| **Bypass valves of a shell cannot open** | **169 mbar (5.0 inHg)** | SNP | Wolf Creek [T2] §10.4.4.2.3 |
| Highest for continuous turbine operation | 186 mbar (5.5 inHg) | SNP | [T2] |
| Turbine trip, for epic 3 | 254 mbar (7.5 inHg) | SNP | [T2] §10.4.1.5 |
| Feedwater pump turbines trip, for M2.3 | vacuum of 20 inHg, about 336 mbar | W4 | [C4] §7.2.3.2 |
| Condenser available | enough vacuum **and** at least one cooling water pump running | W4 | [T3] §11.2.2.4 |
| Overpressure | rupture discs; design pressure 15 psig, about 2 bar | SNP | [T1], [T2] |

The manual [T3] names the interlock without a number. A web search extract of another chapter gives a vacuum above 22 inHg, about 270 mbar. That page was not opened, so the Wolf Creek figure is preferred. No pressure at which the bypass is released again was found.

Wolf Creek's alarm and block are at the same pressure, so its alarm does not warn in advance.

### Air removal

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Equipment | three mechanical vacuum pumps (water ring, 150 hp), for start-up and for running | SNP | [T1], [T2] §10.4.2 |
| Capacity each, pulling down | 72 scfm at 169 mbar, about 0.04 kg/s of air | SNP | Table 10.4-2 of both |
| Capacity each, holding | 35 scfm at 34 mbar, about 0.02 kg/s | SNP | same |
| Start-up | all three run | SNP, W4 | [T1], [T2], [C3] |
| Running | as many as needed; the others stand by and start by themselves on low vacuum | SNP | [T2] |
| Pull-down | to about 68 mbar (2 inHg) in about 76 minutes, all three, without leaks | W4 | [C3] §10.4.2.2 |
| Standby pump starts | at a vacuum of about 26 inHg, 133 mbar | W4 | [C3] |
| Loss of all air removal | "a gradual reduction in condenser vacuum" | SNP | [T1] |
| The other way | three steam ejectors for start-up, two for running, on main steam | W4 | [C4] §7.2.3.1 |

**This answers question 5 of ADR 0012:** with electric pumps the vacuum needs no steam.

From the 76 minutes (DER, with a constant volume flow): the pressure of the air falls by a factor of e every 28 minutes with three pumps. From the atmosphere to 169 mbar then takes 50 minutes with three pumps and 2.5 hours with one. A heat-up takes about 14.5 hours, so this fits in it easily.

The volume of the steam space was not found. It is not needed: the pull-down time above sets the ratio of pump to volume. For the leaks, 7000 m³ (ASM) fits in the outside dimensions at Wolf Creek, about 8600 m³ in all.

### How fast vacuum is lost

| Cause | Time to 169 mbar | Tag |
|---|---|---|
| All cooling water stops, bypass at 152 kg/s | about 3.5 minutes | DER |
| Same, 497 kg/s | about 1 minute | DER |
| Same, 760 kg/s | about 30 seconds | DER |
| Air removal stops, leak of 0.02 kg/s | half a day or more | DER, 7000 m³ (ASM) |

The first three count only the heat that the water standing in the tubes can take, about 2 GJ/K (tube bore ASM). They leave out the run-down of the pumps, which adds time, and the vacuum breakers, which take it away. Without that water the pressure would jump within seconds.

**The bypass closes on the pump signal at once**, not at 169 mbar, when the last cooling water pump stops.

## 4. Hotwell and condensate storage

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Hotwell storage | 602 m³ (159,000 gal) | SNP | Table 10.4-1 of [T1] and [T2] |
| Same, Seabrook | 250 m³ (66,000 gal) at normal level, more than 3 minutes at full load | W4 | [C3] |
| In time | 602 m³ is 13 minutes of a fully open bypass | DER | |
| Makeup | low level opens the valve from the condensate storage tank, by gravity | SNP, W4 | [T1], [C4] §7.2.3.5 |
| Reject | high level opens a valve after the condensate pumps, back to that tank | SNP, W4 | same |
| Normal level | 24 in | W4 | [C4] |
| Makeup starts / fully open | 21 / 8 in | W4 | [C4] |
| Reject starts / fully open | 28 / 40 in | W4 | [C4] |
| Alarms | high, low and low-low; no values | SNP | [T1], [T2] §10.4.1.5 |
| Makeup and reject flow | not found | | |
| Condensate storage tank | 1700 m³ (450,000 gal), of which 905 m³ (239,000 gal) is kept for the auxiliary feedwater | W4 | [C4] |
| Same, Sizewell B | two tanks, together enough for 24 hours of hot shutdown and a cooldown | SZB | [S1] |
| Condensate temperature | at saturation: the condensers reheat and deaerate it | SNP | [T1], [T2] |

In parts of the normal level, makeup starts at 88 % and is fully open at 33 %; reject starts at 117 % and is fully open at 167 %. That lets the model use a level in percent without the shape of the hotwell.

**Reject needs a condensate pump**, as it leaves after the pumps. Those come with M2.3, so in M2.2 it has to work without one.

### What moves the level (DER)

- **Load.** The steam generators hold 220 t of water at no load and 180 t at full load (both A). From hot standby to 30 % power about 12 t moves to the hotwell, 2 % of its volume. The level hardly shows it.
- **Steam to the atmosphere.** The steam relief valves pass 300 kg/s at most. That empties the hotwell from its normal level in about 17 minutes without makeup (602 m³ taken as the full volume, ASM), and the storage tank in about 95 minutes.
- **Decay heat to the atmosphere.** At 1 % of full power about 13 kg/s leaves: the storage tank then lasts about 36 hours.

The water balance over the loop is then: steam generators + hotwell + storage tank + steam lost to the atmosphere = constant. This is the "done when" of M2.2.

## 5. Heat balance

The condensate leaves the hotwell at the temperature of the condenser, 15 to 26 °C with all cooling water pumps on, but the automatic feedwater arrives at the temperature that belongs to the load ([ADR 0013](../adr/0013-free-steam-pressure-bypass-and-steam-valves.md)). Something has to heat it (DER, with the pressures of section 2 at a sea of 12 °C):

| Steam flow | Condensate | Feedwater | Heat needed for the feedwater |
|---|---|---|---|
| 152 kg/s | 15 °C | 122 °C | 69 MW |
| 497 kg/s | 21 °C | 164 °C | 303 MW |
| 760 kg/s | 26 °C | 182 °C | 507 MW |

ADR 0012 already plans a stand-in heater, "counted openly in the energy balance", for M2.3. As soon as the feedwater draws from the hotwell this heat has to be counted, so in M2.2.

## 6. Steam relief valves by hand

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Purpose | cooldown when the bypass or condenser is not available | SNP | [T1] §10.3.2.2 |
| Rate they can hold | 50 °F/h, 28 K/h, "at all pressures" | SNP | [T1] |
| Capacity together | 15 % of rated steam flow at no-load pressure | SNP | [T1] |
| Setpoint and flow | 1125 psig; 74.9 kg/s each at 76.3 bar, 6.8 kg/s at 6.9 bar | SNP | [T1] Table 10.3-2 |
| By hand | from the control room | SNP | [T1] |
| Sizewell B | after a trip, decay heat can go through these valves for at least 24 hours | SZB | [S1] |

On loss of vacuum all bypass valves shut, and the steam goes "through the power-operated relief valves or the safety valves" [C3] §10.4.4. This is the second "done when" of M2.2.

## 7. Compared with steamboiler

Its condenser was compared on 26 December 2026, in its code and notes. Ideas may be reused, not code or constants (ADR 0012).

| | Steamboiler | Here |
|---|---|---|
| Condenser pressure | steam pressure from the heat balance, plus air pressure | the same |
| Conductance per MW of design heat | 0.103 MW/K | 0.104 MW/K (DER, Wolf Creek) |
| Pull-down to 327 mbar | about 28 minutes | about 32 minutes (DER, Seabrook) |
| Air removal | an electric water ring pump pulls the vacuum, a steam ejector holds it | electric water ring pumps do both |
| Low vacuum | turbine trip at 327 mbar; no block on the bypass found | bypass blocked at 169 mbar, turbine trip at 254 mbar |
| Cooling water lost | the pressure follows in the same step | the bypass shuts on the pump signal |
| Cooling water flow | set freely | only by stopping a pump |

The conductance and the pull-down time come from other sources there, so the agreement supports both.

**Ideas to reuse:**

- The pressure is the sum of steam and air, and the steam part is never below the vapour pressure of the warmer of sea and hotwell water.
- A vacuum pump removes a volume of air, so the pull-down slows by itself.
- A water ring pump cannot pull below the vapour pressure of its seal water. Its heating and trip are left out at first.
- The hotwell holds a mass of water, and rejects by force when nearly full.

**To do differently:** the block on the bypass. The large air leak of unsealed turbine glands waits for the turbine of epic 3; until then the glands count as sealed.

## 8. Found along the way

**For M2.1.** The pages of [T1] and [T2] could be read in full this time. That closes gap 2 of [steam-and-bypass.md](steam-and-bypass.md) and confirms these values on the page ([T1] §10.4.4 and Table 10.3-2):

- the bypass takes 40 % of "valve wide open" flow through 12 valves in 4 groups
- the steam relief valves open at 1125 psig
- the safety valves are set at 1185, 1197, 1210, **1222 and 1234 psig**. The last two were assumed, and right.
- the five steps pass 405, 416, 427, 441 and 454 kg/s for the four steam lines, together 2144 kg/s at 3 % above the setting. The engine has five equal steps of full-load flow, 1908 kg/s in all at 82.7 bar: about a tenth less. [#110](https://github.com/NarubyRiverlione/pwr-simulator/issues/110) replaced them with these five flows.

**For M2.3.**

- "The main feedwater system takes condensate from the deaerators" at Sizewell B [S1]. The sister plants have none and deaerate in the condenser [T1]. So a deaerator is true to Sizewell B, but its size and pressure have to come from elsewhere.
- The auxiliary feedwater feeds the steam generators during the early start-up, from the storage tank [C4] §7.2.4. That matters for question 6 of ADR 0012.

## Gaps

1. Sizewell B's condenser: surface, shells, design pressure, number of cooling water pumps, hotwell size.
2. The pressure at which the bypass is released again.
3. Makeup and reject flows, and the values of the level alarms.
4. The steam space volume, and the normal air leakage.
5. Run-down time of the cooling water pumps.

## Conflicts with current decisions

- **ADR 0012, M2.2 "losing vacuum closes the bypass":** right, but the stop of the last cooling water pump closes it too, and sooner.
- **ADR 0012, stand-in heater in M2.3:** its heat has to be counted from M2.2 on, as said in section 5.
- **ADR 0012, question 4:** "the reference plant notes do not mention" a deaerator. EDF's description does.
- **ADR 0013, bypass closed by one cause:** the bypass now has two reasons to be shut off, cold coolant and no condenser. The override works only on the first. The status LCD has to say which.
- **Presets:** hot standby, 1 % and 10 % power need a condenser with vacuum. Cold shutdown needs a choice (3 below).

## Choices for the owner

Settled on 26 December 2026 in [ADR 0014](../adr/0014-condenser-vacuum-and-hotwell.md), all as recommended. The delay after a loss of cooling water is left out, as the bypass shuts on the pump signal first.

1. **Sea temperature: fixed or adjustable?** Recommended: fixed at 12 °C (SZB, the mean over the year). A choice of season can come later and changes little below 40 % load.
2. **Cooling water pumps: how many?** Recommended: four of a quarter each (A), started and stopped by hand like the reactor coolant pumps. Four gives the operator something to lose one by one.
3. **Condenser at cold shutdown: under vacuum or full of air?** Recommended: full of air, with the pumps stopped. Pulling the vacuum then becomes a step of the start-up, and the heat-up card gets a line for it.
4. **Air removal: electric pumps, steam ejectors, or a pump first and then ejectors?** **Decided by the owner on 26 December 2026: electric pumps only**, as at the sister plants. Operated as three pumps, or one control? Recommended: three with a switch each, and an automatic start of the standby pump.
5. **One condenser pressure or three shells?** Recommended: one, with UA 239 MW/K. The three shells only serve the efficiency of the turbine.
6. **Bypass block at 169 mbar: release at the same value?** Recommended: release at 150 mbar (A), so that it does not chatter, and an alarm at 135 mbar (A) that does warn in advance.
7. **Air: a real mass that leaks in?** Recommended: yes, one mass of air with a small fixed leak (A). Without it the vacuum pumps have no purpose once the vacuum is there.
8. **A vacuum breaker for the operator?** Recommended: no. Stopping the cooling water gives the same result, and faster.
9. **Hotwell level: automatic makeup and reject from the start?** Recommended: yes, with manual beside it, as ADR 0012 asks for every new system. The level is in percent, with the W4 points of section 4.
10. **Condensate storage tank: limited or endless?** Recommended: limited, 1700 m³ (W4), with its level on the board. It is what makes a long cooldown to the atmosphere cost something.
11. **Heat of the feedwater:** recommended: show it from M2.2 on as "Feedwater heating", the first form of the stand-in heater, so that the energy balance closes.
12. **Safety valve capacity (M2.1):** use the five sourced values instead of five equal steps? Recommended: yes, as a small separate ticket. Recorded runs in which a safety valve opens may change.

## How the sources were read

On 26 December 2026 copies of [T1], [T2], [T3], [C3] and [C4] came from the Internet Archive, as NRC's website refuses automated downloads. The PDFs were turned into text and searched; the sections named here were read in that text, not on the drawn page. The figures of the NRC manual (logic and level control) were not seen. [C2] was read from its table on the website. [S1] was searched and the passages on the secondary side and on sea temperature read.

NRC manual §7.1 (main steam) and chapter 12 were not available from the archive. The steamboiler research notes were used for the condenser model and the comparison in section 7, not for values.

## Sources

- **C1** EDF, *Sizewell C Environmental Statement*, volume 2, appendix 22H: <https://infrastructure.planninginspectorate.gov.uk/wp-content/ipc/uploads/projects/EN010012/EN010012-001943-SZC_Bk6_ES_V2_Ch22_Marine_Ecology_Appx22H_Modelling_Effect_of_SZC_Entrainment_on_Phytoplankton_SZB.pdf>
- **C2** Cefas, sea temperature record, station 10, Sizewell power station: <https://www.cefas.co.uk/data-and-publications/sea-temperature-and-salinity-trends/results/station-10-sizewell-ps/>
- **C3** Seabrook updated final safety analysis report, chapter 10: <https://www.nrc.gov/docs/ML1910/ML19101A183.pdf>
- **C4** NRC Westinghouse Technology Systems Manual §7.2, Condensate and Feedwater System: <https://www.nrc.gov/docs/ML1122/ML11223A246.pdf>
- **T1** (Callaway chapter 10), **T2** (Wolf Creek chapter 10) and **T3** (manual §11.2) as in [steam-and-bypass.md](steam-and-bypass.md#sources)
- **S1** as in [reference-plant.md](reference-plant.md#sources)
